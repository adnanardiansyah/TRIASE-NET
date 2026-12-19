import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt = "TRIASE-Net — Layanan Aduan Mahasiswa yang Aman";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const logo = await readFile(join(process.cwd(), "public/images/logo-icon.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #022c22 0%, #064e3b 55%, #047857 100%)",
          color: "#ecfdf5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: 18,
              background: "rgba(255, 255, 255, 0.12)",
              border: "1px solid rgba(167, 243, 208, 0.28)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 10,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoSrc} alt="" width={48} height={48} />
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-0.02em", color: "#ffffff" }}>
              TRIASE-Net
            </span>
            <span style={{ fontSize: 16, color: "#a7f3d0", letterSpacing: "0.08em" }}>
              LAYANAN ADUAN MAHASISWA
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 960 }}>
          <div style={{ fontSize: 56, fontWeight: 700, lineHeight: 1.12, letterSpacing: "-0.03em", color: "#ffffff" }}>
            Ruang aman untuk menyampaikan aduan kampus.
          </div>
          <div style={{ fontSize: 24, lineHeight: 1.45, color: "#d1fae5" }}>
            Identitas berpseudonim, enkripsi adaptif, dan akses petugas terverifikasi untuk setiap tiket.
          </div>
        </div>

        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {["Enkripsi Adaptif", "Zero Trust Network Access", "Audit Tanpa Sunting"].map((label) => (
            <div
              key={label}
              style={{
                padding: "10px 20px",
                borderRadius: 999,
                background: "rgba(255, 255, 255, 0.1)",
                border: "1px solid rgba(167, 243, 208, 0.3)",
                fontSize: 18,
                color: "#ecfdf5",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
