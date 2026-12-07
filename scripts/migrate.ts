/**
 * Runner migrasi SQL untuk TRIASE-Net.
 *
 * Sifat penting:
 *   - Setiap berkas dijalankan dalam satu transaksi.
 *   - schema_migrations mencatat checksum setiap migrasi.
 *   - Migrasi yang sudah diterapkan tidak boleh diubah.
 *   - Opsi --to menghentikan proses tepat pada versi target.
 *
 * Penggunaan:
 *   npm run db:migrate
 *   npm run db:migrate -- --admin --to 0023
 */

import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { Kysely, PostgresDialect, sql } from "kysely";
import { Pool } from "pg";

import { loadEnvFiles } from "./lib/env.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = resolve(HERE, "..", "database", "migrations");

loadEnvFiles();

interface AppliedRow {
  version: string;
  checksum: string;
}

async function connect(): Promise<Kysely<unknown>> {
  const asAdmin = process.argv.includes("--admin");

  const usingFallback =
    !asAdmin && process.env.DATABASE_MIGRATION_URL === undefined;

  const connectionString = asAdmin
    ? process.env.DATABASE_ADMIN_URL
    : process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;

  if (!connectionString) {
    if (asAdmin) {
      throw new Error(
        "DATABASE_ADMIN_URL wajib diisi untuk migrasi --admin.",
      );
    }

    throw new Error(
      "DATABASE_MIGRATION_URL belum disetel.\n" +
        '  $env:DATABASE_MIGRATION_URL = "postgresql://triase_ddl_login:PASS@localhost:5432/triase_net"\n' +
        "  atau isi .env.local lalu jalankan ulang.\n" +
        "  Jalankan npm run db:roles lebih dahulu untuk membuat triase_ddl_login.",
    );
  }

  if (usingFallback) {
    console.warn(
      "[db] DATABASE_MIGRATION_URL belum disetel; memakai DATABASE_URL.\n" +
        "     Proses runtime seharusnya tidak punya hak DDL.\n" +
        "     Setel DATABASE_MIGRATION_URL untuk memisahkan hak akses.",
    );
  }

  const pool = new Pool({
    connectionString,
    max: 2,
  });

  pool.on("error", (error) => {
    console.error("[db] error pada pool:", error.message);
  });

  return new Kysely<unknown>({
    dialect: new PostgresDialect({ pool }),
  });
}

async function ensureBookkeeping(
  db: Kysely<unknown>,
): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS public.schema_migrations (
      version      text PRIMARY KEY,
      checksum     text        NOT NULL,
      applied_at   timestamptz NOT NULL DEFAULT now(),
      applied_by   text        NOT NULL DEFAULT current_user,
      execution_ms integer     NOT NULL DEFAULT 0
    )
  `.execute(db);
}

async function listMigrationFiles(): Promise<string[]> {
  const entries = await readdir(MIGRATIONS_DIR);

  return entries
    .filter((name) => name.endsWith(".sql"))
    .sort();
}

function checksumOf(content: string): string {
  return createHash("sha256")
    .update(content, "utf8")
    .digest("hex");
}

/**
 * Membaca batas atas versi dari argumen CLI.
 *
 * Contoh:
 *   npm run db:migrate -- --to 0023
 */
function parseTargetVersion(
  argv: string[],
): string | null {
  const index = argv.indexOf("--to");

  if (index === -1) {
    return null;
  }

  const value = argv[index + 1]?.trim();

  if (!value || value.startsWith("--")) {
    throw new Error(
      "--to membutuhkan nomor versi, contoh: --to 0023",
    );
  }

  if (!/^\d{4}$/.test(value)) {
    throw new Error(
      `Nomor versi "${value}" tidak valid. Gunakan format empat digit, contoh 0023.`,
    );
  }

  return value;
}

function matchesTarget(
  version: string,
  targetVersion: string,
): boolean {
  return (
    version === targetVersion ||
    version.startsWith(`${targetVersion}_`)
  );
}

async function run(): Promise<void> {
  const targetVersion = parseTargetVersion(
    process.argv.slice(2),
  );

  const db = await connect();

  try {
    const files = await listMigrationFiles();

    console.log(`[db] direktori migrasi : ${MIGRATIONS_DIR}`);
    console.log(`[db] berkas ditemukan  : ${files.length}`);

    // Pastikan versi target memang tersedia sebelum menjalankan SQL.
    if (targetVersion !== null) {
      const targetExists = files.some((file) => {
        const version = file.replace(/\.sql$/, "");
        return matchesTarget(version, targetVersion);
      });

      if (!targetExists) {
        throw new Error(
          `Versi ${targetVersion} tidak ditemukan di ${MIGRATIONS_DIR}.\n` +
            `Berkas yang tersedia:\n` +
            files
              .map((file) => `  - ${file.replace(/\.sql$/, "")}`)
              .join("\n"),
        );
      }

      console.log(`[db] berhenti sampai    : ${targetVersion}`);
    }

    await ensureBookkeeping(db);

    const applied = await sql<AppliedRow>`
      SELECT version, checksum
      FROM public.schema_migrations
      ORDER BY version
    `.execute(db);

    const appliedMap = new Map(
      applied.rows.map((row) => [
        row.version,
        row.checksum,
      ]),
    );

    console.log(`[db] sudah diterapkan   : ${appliedMap.size}`);
    console.log("");

    let executed = 0;
    let reachedTarget = targetVersion === null;

    for (const file of files) {
      const version = file.replace(/\.sql$/, "");

      const content = await readFile(
        join(MIGRATIONS_DIR, file),
        "utf8",
      );

      const checksum = checksumOf(content);
      const previous = appliedMap.get(version);

      // Migrasi sudah pernah diterapkan.
      if (previous !== undefined) {
        if (previous !== checksum) {
          throw new Error(
            `Drift terdeteksi pada ${version}.\n` +
              `  checksum tersimpan : ${previous}\n` +
              `  checksum sekarang  : ${checksum}\n` +
              "Berkas migrasi yang sudah diterapkan tidak boleh diubah. " +
              "Buat migrasi baru sebagai gantinya.",
          );
        }

        console.log(`  [skip] ${file}`);

        // PENTING:
        // Jika target sudah pernah diterapkan, tetap berhenti di sini.
        // Jangan melanjutkan ke migrasi setelah target.
        if (
          targetVersion !== null &&
          matchesTarget(version, targetVersion)
        ) {
          reachedTarget = true;
          break;
        }

        continue;
      }

      const startedAt = Date.now();

      try {
        await db.transaction().execute(async (trx) => {
          await sql.raw(content).execute(trx);

          await sql`
            INSERT INTO public.schema_migrations (
              version,
              checksum,
              execution_ms
            )
            VALUES (
              ${version},
              ${checksum},
              ${Date.now() - startedAt}
            )
          `.execute(trx);
        });
      } catch (error) {
        console.error(`  [FAIL] ${file}`);

        const message =
          error instanceof Error
            ? error.message
            : String(error);

        console.error(`         ${message}`);

        throw new Error(
          `Migrasi ${version} gagal dan telah dibatalkan (rollback). ` +
            "Basis data tetap konsisten.",
        );
      }

      executed += 1;

      console.log(
        `  [ok]   ${file}  (${Date.now() - startedAt} ms)`,
      );

      // Hentikan proses setelah target berhasil diterapkan.
      if (
        targetVersion !== null &&
        matchesTarget(version, targetVersion)
      ) {
        reachedTarget = true;
        break;
      }
    }

    console.log("");

    if (targetVersion !== null) {
      if (!reachedTarget) {
        throw new Error(
          `Versi ${targetVersion} tidak berhasil dicapai.`,
        );
      }

      console.log(
        `[db] berhenti di ${targetVersion}. ` +
          'Jalankan "npm run db:roles", lalu ulangi migrasi tanpa --to.',
      );
    } else {
      console.log(
        executed === 0
          ? "[db] skema sudah paling mutakhir."
          : `[db] selesai. ${executed} migrasi baru diterapkan.`,
      );
    }
  } finally {
    await db.destroy();
  }
}

run().catch((error: unknown) => {
  console.error("");
  console.error(
    error instanceof Error
      ? error.message
      : String(error),
  );

  process.exitCode = 1;
});