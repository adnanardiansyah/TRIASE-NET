/**
 * Membuat atau merotasi peran LOGIN untuk setiap peran hak NOLOGIN.
 *
 * Jalankan setelah migrasi sampai 0023:
 *
 *   npm run db:roles
 *
 * Environment yang diperlukan:
 *   DATABASE_ADMIN_URL
 *   TRIASE_APP_PASSWORD
 *   TRIASE_DDL_PASSWORD
 *   TRIASE_VERIFY_PASSWORD
 *   TRIASE_RETENTION_PASSWORD
 *
 * Perhatian:
 *   - DATABASE_ADMIN_URL harus menunjuk database target yang benar.
 *   - Koneksi harus memiliki hak CREATEROLE.
 *   - Jangan menggunakan DATABASE_URL sebagai koneksi admin.
 *
 * Urutan bootstrap database baru:
 *   1. Migrasi sampai 0023 menggunakan koneksi admin.
 *   2. Jalankan script ini untuk membuat role LOGIN.
 *   3. Lanjutkan migrasi berikutnya menggunakan koneksi migrasi.
 *
 * Keanggotaan triase_fixture diberikan oleh migrasi 0031.
 * Script ini sengaja tidak mencabut keanggotaan tersebut.
 */

import { Client } from "pg";

import { loadEnvFiles, requireEnv } from "./lib/env.js";

loadEnvFiles();

const FORBIDDEN_DATABASES = new Set([
  "postgres",
  "template0",
  "template1",
]);

/**
 * Satu role LOGIN dan role hak yang diwarisinya.
 */
const PAIRS = [
  {
    login: "triase_app_login",
    groups: ["triase_app"],
    urlVar: "DATABASE_URL",
    purpose: "proses aplikasi runtime (Next.js)",
    envVar: "TRIASE_APP_PASSWORD",
  },
  {
    login: "triase_ddl_login",
    groups: ["triase_migrator"],
    urlVar: "DATABASE_MIGRATION_URL",
    purpose: "proses migrasi (npm run db:migrate)",
    envVar: "TRIASE_DDL_PASSWORD",
  },
  {
    login: "triase_verify_login",
    groups: ["triase_app", "triase_auditor"],
    urlVar: "DATABASE_VERIFY_URL",
    purpose: "skrip verifikasi keamanan (npm run db:verify)",
    envVar: "TRIASE_VERIFY_PASSWORD",
  },
  {
    login: "triase_retention_login",
    groups: ["triase_maintenance"],
    urlVar: "DATABASE_RETENTION_URL",
    purpose: "job retensi terjadwal",
    envVar: "TRIASE_RETENTION_PASSWORD",
  },
] as const;

/**
 * Role yang boleh dikelola oleh script ini.
 *
 * triase_fixture sengaja tidak dimasukkan.
 * Role tersebut dikelola oleh migrasi 0031.
 */
const MANAGED_GROUPS = [
  "triase_app",
  "triase_auditor",
  "triase_maintenance",
  "triase_migrator",
] as const;

function quoteIdent(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function quoteLiteral(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function assertValidRoleName(
  name: string,
  label: string,
): void {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) {
    throw new Error(
      `${label} tidak valid: ${name}`,
    );
  }
}

async function main(): Promise<void> {
  // Mendukung pemrosesan satu role menggunakan --only.
  const onlyIndex = process.argv.indexOf("--only");

  let only: string | undefined;

  if (onlyIndex >= 0) {
    only = process.argv[onlyIndex + 1];

    if (!only || only.startsWith("--")) {
      throw new Error(
        "--only membutuhkan nama role LOGIN.",
      );
    }

    if (!PAIRS.some((pair) => pair.login === only)) {
      throw new Error(
        `Nilai --only harus salah satu dari:\n` +
          PAIRS.map((pair) => `  - ${pair.login}`).join("\n"),
      );
    }
  }

  const selected = only
    ? PAIRS.filter((pair) => pair.login === only)
    : PAIRS;

  // Validasi semua password sebelum terhubung ke database.
  for (const pair of selected) {
    const password = process.env[pair.envVar];

    if (!password || password.length < 16) {
      throw new Error(
        `${pair.envVar} wajib diisi dengan password pilihan Anda ` +
          "(minimal 16 karakter).",
      );
    }
  }

  const connectionString = requireEnv(
    "DATABASE_ADMIN_URL",
    "koneksi admin (CREATEROLE) untuk membuat dan merotasi role LOGIN",
  );

  const client = new Client({
    connectionString,
  });

  await client.connect();

  let transactionStarted = false;

  try {
    // Periksa database dan hak admin terlebih dahulu.
    const dbInfo = await client.query<{
      current_database: string;
      current_user: string;
      has_admin: boolean;
    }>(
      `
        SELECT
          current_database() AS current_database,
          current_user AS current_user,
          (
            SELECT rolsuper OR rolcreaterole
            FROM pg_roles
            WHERE rolname = current_user
          ) AS has_admin
      `,
    );

    const currentDatabase =
      dbInfo.rows[0]?.current_database ?? "";

    const currentUser =
      dbInfo.rows[0]?.current_user ?? "?";

    if (FORBIDDEN_DATABASES.has(currentDatabase)) {
      throw new Error(
        `Menolak menjalankan di database "${currentDatabase}". ` +
          "Script ini hanya boleh dijalankan pada database aplikasi.",
      );
    }

    if (dbInfo.rows[0]?.has_admin !== true) {
      throw new Error(
        `Pengguna "${currentUser}" tidak memiliki SUPERUSER atau CREATEROLE.\n` +
          "DATABASE_ADMIN_URL harus menunjuk kredensial admin, " +
          "bukan triase_ddl_login.",
      );
    }

    // Pastikan semua role hak sudah dibuat oleh migrasi sebelumnya.
    for (const pair of selected) {
      for (const group of pair.groups) {
        assertValidRoleName(group, "Nama role hak");

        const groupCheck = await client.query(
          `
            SELECT 1
            FROM pg_roles
            WHERE rolname = $1
              AND NOT rolcanlogin
          `,
          [group],
        );

        if (groupCheck.rowCount === 0) {
          throw new Error(
            `Role hak "${group}" belum ada atau masih bisa LOGIN.\n` +
              "Pastikan migrasi database sudah berjalan sampai 0023.",
          );
        }
      }
    }

    // Pastikan role yang akan dicabut memang tersedia.
    for (const group of MANAGED_GROUPS) {
      assertValidRoleName(group, "Nama role hak");

      const groupCheck = await client.query(
        "SELECT 1 FROM pg_roles WHERE rolname = $1",
        [group],
      );

      if (groupCheck.rowCount === 0) {
        throw new Error(
          `Role "${group}" belum tersedia. ` +
            "Periksa hasil migrasi sampai 0023.",
        );
      }
    }

    // Mulai transaksi agar provisioning tidak setengah jalan.
    await client.query("BEGIN");
    transactionStarted = true;

    // Gunakan SCRAM untuk password role yang dibuat atau dirotasi.
    await client.query(
      "SET LOCAL password_encryption = 'scram-sha-256'",
    );

    const created: string[] = [];
    const rotated: string[] = [];

    for (const pair of selected) {
      assertValidRoleName(
        pair.login,
        "Nama role LOGIN",
      );

      const password = process.env[pair.envVar];

      if (!password || password.length < 16) {
        throw new Error(
          `${pair.envVar} belum disetel atau terlalu pendek.`,
        );
      }

      const exists = await client.query(
        "SELECT 1 FROM pg_roles WHERE rolname = $1",
        [pair.login],
      );

      if (exists.rowCount === 0) {
        await client.query(
          `CREATE ROLE ${quoteIdent(pair.login)} ` +
            "LOGIN " +
            "NOSUPERUSER " +
            "NOCREATEDB " +
            "NOCREATEROLE " +
            "NOBYPASSRLS " +
            "NOREPLICATION " +
            "INHERIT " +
            `PASSWORD ${quoteLiteral(password)}`,
        );

        created.push(pair.login);
      } else {
        await client.query(
          `ALTER ROLE ${quoteIdent(pair.login)} ` +
            "LOGIN " +
            "NOSUPERUSER " +
            "NOCREATEDB " +
            "NOCREATEROLE " +
            "NOBYPASSRLS " +
            "NOREPLICATION " +
            "INHERIT " +
            `PASSWORD ${quoteLiteral(password)}`,
        );

        rotated.push(pair.login);
      }

      // Cabut keanggotaan role yang dikelola script ini.
      //
      // Jangan tambahkan triase_fixture di sini.
      // Keanggotaan triase_fixture diberikan oleh migrasi 0031.
      for (const group of MANAGED_GROUPS) {
        await client.query(
          `REVOKE ${quoteIdent(group)} FROM ${quoteIdent(pair.login)}`,
        );
      }

      // Berikan kembali keanggotaan yang sesuai.
      for (const group of pair.groups) {
        await client.query(
          `GRANT ${quoteIdent(group)} TO ${quoteIdent(pair.login)}`,
        );
      }

      process.stdout.write(
        `  [ok] ${pair.login} -> ${pair.groups.join(", ")} ` +
          `(${pair.purpose})\n`,
      );
    }

    // Semua operasi berhasil, simpan perubahan.
    await client.query("COMMIT");
    transactionStarted = false;

    process.stdout.write(
      `\nSelesai.\n` +
        `  Role baru dibuat       : ${created.length}\n` +
        `  Password dirotasi      : ${rotated.length}\n` +
        `  Database               : ${currentDatabase}\n\n` +
        "Variabel koneksi yang perlu dikonfigurasi:\n" +
        selected
          .map(
            (pair) =>
              `  ${pair.urlVar} -> ${pair.login} (${pair.purpose})`,
          )
          .join("\n") +
        "\n",
    );
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        process.stderr.write(
          `[db:roles] rollback gagal: ${
            rollbackError instanceof Error
              ? rollbackError.message
              : String(rollbackError)
          }\n`,
        );
      }
    }

    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(
    `[db:roles] gagal: ${
      error instanceof Error
        ? error.message
        : String(error)
    }\n`,
  );

  process.exitCode = 1;
});