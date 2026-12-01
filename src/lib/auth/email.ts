
import "server-only";

import nodemailer from "nodemailer";
import { lookup } from "node:dns/promises";

import { ApiError } from "@/lib/api/errors";
import {
  mailFailure,
  mailProgress,
  smtpPhase,
} from "./mail-diagnostics";

export type AccountMailPurpose = "verify" | "invite" | "reset";

type MailConfiguration = {
  host: string;
  from: string;
  origin: string;
  port: number;
  secure: boolean;
  user?: string;
  password?: string;
};

export function mailConfiguration(): MailConfiguration {
  const host = process.env.SMTP_HOST?.trim();
  const from = process.env.MAIL_FROM?.trim();
  const origin = process.env.NEXT_PUBLIC_APP_URL?.trim();

  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD?.trim();

  if (!host || !from || !origin) {
    throw new ApiError(
      503,
      "Pengiriman email belum dikonfigurasi. Hubungi pengelola aplikasi.",
      "MAIL_NOT_CONFIGURED"
    );
  }

  // Validasi alamat aplikasi
  let url: URL;

  try {
    url = new URL(origin);
  } catch {
    throw new ApiError(
      503,
      "Konfigurasi alamat aplikasi tidak valid."
    );
  }

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/" ||
    /[\r\n]/.test(host + from)
  ) {
    throw new ApiError(
      503,
      "Konfigurasi email tidak valid."
    );
  }

  if (
    url.protocol !== "https:" &&
    !["localhost", "127.0.0.1"].includes(url.hostname)
  ) {
    throw new ApiError(
      503,
      "Alamat aplikasi harus menggunakan HTTPS."
    );
  }

  // Validasi SMTP port
  const port = Number(process.env.SMTP_PORT ?? 587);

  if (
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new ApiError(
      503,
      "Konfigurasi SMTP tidak valid."
    );
  }

  // Resend SMTP mendukung port 465 dan 587.
  if (
    host.toLowerCase() === "smtp.resend.com" &&
    ![465, 587].includes(port)
  ) {
    throw new ApiError(
      503,
      "Port SMTP Resend harus menggunakan 465 atau 587."
    );
  }

  // Pastikan autentikasi lengkap
  if (!!user !== !!password) {
    throw new ApiError(
      503,
      "Konfigurasi autentikasi SMTP tidak lengkap."
    );
  }

  // Resend mewajibkan autentikasi SMTP
  if (
    host.toLowerCase() === "smtp.resend.com" &&
    (user !== "resend" || !password)
  ) {
    throw new ApiError(
      503,
      "Konfigurasi autentikasi SMTP Resend tidak valid."
    );
  }

  return {
    host,
    from,
    origin: url.origin,
    port,
    secure: port === 465,
    user,
    password,
  };
}

export async function sendAccountEmail(
  email: string,
  rawToken: string,
  purpose: AccountMailPurpose
): Promise<void> {
  let config: MailConfiguration;

  // Validasi konfigurasi
  try {
    config = mailConfiguration();
  } catch {
    mailFailure("SMTP_CONFIG_FAILED");

    throw new ApiError(
      503,
      "Pengiriman email belum dikonfigurasi.",
      "MAIL_NOT_CONFIGURED"
    );
  }

  // DNS resolution
  let dnsDeadline: ReturnType<typeof setTimeout> | undefined;
  let address: string;

  try {
    const result = await Promise.race([
      lookup(config.host),
      new Promise<never>((_resolve, reject) => {
        dnsDeadline = setTimeout(() => {
          reject(
            Object.assign(new Error("DNS deadline"), {
              code: "ETIMEDOUT",
            })
          );
        }, 5000);
      }),
    ]);

    address = result.address;
  } catch (error) {
    mailFailure("SMTP_DNS_FAILED", error);

    throw new ApiError(
      503,
      "Alamat server email belum dapat dihubungi. Coba kembali nanti.",
      "MAIL_DELIVERY_FAILED"
    );
  } finally {
    if (dnsDeadline) {
      clearTimeout(dnsDeadline);
    }
  }

  // Membuat transport SMTP
  let transport: ReturnType<typeof nodemailer.createTransport>;

  try {
    transport = nodemailer.createTransport({
      host: address,
      port: config.port,

      // Port 465 menggunakan TLS langsung.
      // Port 587 menggunakan STARTTLS.
      secure: config.secure,
      requireTLS: !config.secure,

      tls: {
        rejectUnauthorized: true,
        servername: config.host,
      },

      auth: config.user
        ? {
            user: config.user,
            pass: config.password,
          }
        : undefined,

      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,

      disableFileAccess: true,
      disableUrlAccess: true,

      logger: false,
      debug: false,
    });
  } catch (error) {
    mailFailure("SMTP_CONFIG_FAILED", error);

    throw new ApiError(
      503,
      "Konfigurasi SMTP tidak valid.",
      "MAIL_NOT_CONFIGURED"
    );
  }

  // Membuat link verifikasi
  const path =
    purpose === "reset"
      ? "reset-password"
      : "verifikasi";

  const link =
    `${config.origin}/${path}` +
    `#token=${encodeURIComponent(rawToken)}` +
    `&kind=${encodeURIComponent(purpose)}`;

  let deadline: ReturnType<typeof setTimeout> | undefined;

  try {
    const result = await Promise.race([
      transport.sendMail({
        from: config.from,
        to: email,

        subject:
          purpose === "invite"
            ? "Aktifkan akun petugas TRIASE-Net"
            : purpose === "reset"
              ? "Pemulihan password TRIASE-Net"
              : "Verifikasi email TRIASE-Net",

        text:
          `Buka tautan berikut untuk ${
            purpose === "invite"
              ? "membuat password dan mengaktifkan akun petugas"
              : purpose === "reset"
                ? "mengganti password Anda"
                : "memverifikasi email"
          }:\n\n` +
          `${link}\n\n` +
          "Tautan berlaku 30 menit dan hanya dapat dipakai sekali. " +
          "Jika Anda tidak meminta ini, abaikan email ini.",
      }),

      new Promise<never>((_resolve, reject) => {
        deadline = setTimeout(() => {
          reject(
            Object.assign(new Error("SMTP deadline"), {
              code: "ETIMEDOUT",
            })
          );
        }, 20000);
      }),
    ]);

    if (!result.accepted.length) {
      throw Object.assign(
        new Error("Mail rejected"),
        { code: "EENVELOPE" }
      );
    }

    mailProgress("smtp_accepted");
  } catch (error) {
    mailFailure(smtpPhase(error), error);

    throw new ApiError(
      503,
      "Email belum berhasil dikirim. Coba kembali setelah layanan email tersedia.",
      "MAIL_DELIVERY_FAILED"
    );
  } finally {
    if (deadline) {
      clearTimeout(deadline);
    }

    transport.close();
  }
}
