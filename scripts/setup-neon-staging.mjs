// Fresh staging only. Schema-only snapshot: never copies users, tickets, keys, or mail jobs.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { Client } from "pg";

const targetFile = ".env.neon.local";
const groups = ["triase_app", "triase_migrator", "triase_auditor", "triase_maintenance", "triase_fixture"];
const login = "triase_app_login";
const quote = value => `"${value.replace(/"/g, '""')}"`;
const sha = value => createHash("sha256").update(value).digest("hex");
function tlsConfig(value) {
  const url = new URL(value);
  assert.ok(url.hostname.endsWith(".neon.tech"), "Target must be Neon");
  for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) url.searchParams.delete(key);
  return { connectionString: url.toString(), ssl: { rejectUnauthorized: true }, connectionTimeoutMillis: 10000, statement_timeout: 60000 };
}
async function main() {
  const original = await readFile(targetFile, "utf8");
  const targetEnv = parseEnv(original);
  const localEnv = parseEnv(await readFile(".env", "utf8"));
  const source = new URL(localEnv.DATABASE_ADMIN_URL);
  const target = new URL(targetEnv.DATABASE_ADMIN_URL);
  assert.ok(["localhost", "127.0.0.1"].includes(source.hostname), "Source must be local");
  assert.ok(target.hostname.endsWith(".neon.tech") && !target.hostname.includes("-pooler"), "Use direct Neon admin endpoint");
  assert.ok(!["postgres", "template0", "template1"].includes(target.pathname.slice(1)), "Application database required");
  const sourceClient = new Client({ connectionString: source.toString() });
  await sourceClient.connect();
  let migrations;
  try {
    migrations = (await sourceClient.query("SELECT version,checksum FROM public.schema_migrations ORDER BY version")).rows;
    const files = (await readdir("database/migrations")).filter(file => file.endsWith(".sql")).sort();
    assert.equal(migrations.length, files.length, "Source schema must be fully migrated");
    for (const file of files) {
      const row = migrations.find(item => item.version === file.replace(/\.sql$/, ""));
      assert.equal(row?.checksum, sha(await readFile(`database/migrations/${file}`, "utf8")), "Source migration checksum mismatch");
    }
  } finally { await sourceClient.end(); }
  const dump = spawnSync(process.env.PG_DUMP_PATH ?? (process.platform === "win32" ? "D:\\PostreSQL\\bin\\pg_dump.exe" : "pg_dump"), ["--schema-only", "--no-owner"], {
    encoding: "utf8", maxBuffer: 30 * 1024 * 1024,
    env: { ...process.env, PGHOST: source.hostname, PGPORT: source.port || "5432", PGUSER: decodeURIComponent(source.username), PGPASSWORD: decodeURIComponent(source.password), PGDATABASE: source.pathname.slice(1) },
  });
  assert.equal(dump.status, 0, "Schema export failed; details suppressed");
  const schema = dump.stdout.split(/\r?\n/).filter(line => !line.startsWith("\\")).join("\n");
  assert.ok(!/^(?:DROP|TRUNCATE|DELETE|INSERT INTO|COPY) /m.test(schema), "Unexpected data/destructive statement in schema export");
  assert.ok(!/^ALTER DEFAULT PRIVILEGES FOR ROLE /m.test(schema), "Review source-specific default privilege owners first");
  await mkdir("artifacts/neon-staging", { recursive: true });
  await writeFile("artifacts/neon-staging/schema.sql", schema, "utf8");
  await writeFile("artifacts/neon-staging/schema-manifest.json", JSON.stringify({ method: "schema-only", schemaSha256: sha(schema), migrations }, null, 2) + "\n", "utf8");
  process.stdout.write(`Schema prepared: ${migrations.length} migration checksums verified; no table data exported.\n`);
  if (!process.argv.includes("--apply-empty-staging")) return;

  const password = targetEnv.NEON_RUNTIME_PASSWORD || randomBytes(32).toString("base64url");
  assert.match(password, /^[A-Za-z0-9_-]{32,128}$/);
  const direct = new URL(target); direct.username = login; direct.password = password;
  const pooled = new URL(direct);
  const parts = pooled.hostname.split("."); parts[0] += "-pooler"; pooled.hostname = parts.join(".");
  const additions = { NEON_RUNTIME_PASSWORD: password, DATABASE_URL: pooled.toString(), DATABASE_URL_UNPOOLED: direct.toString(), DATABASE_SSL: "true", DATABASE_POOL_MAX: "3" };
  // Persist generated credentials before committing database changes; never print them.
  let updated = original;
  for (const [key, value] of Object.entries(additions)) {
    if (key in targetEnv) assert.equal(targetEnv[key], value, "Existing staging configuration differs; explicit review required");
    else updated += `\n${key}=${value}\n`;
  }
  await writeFile(targetFile, updated, "utf8");
  const client = new Client(tlsConfig(target)); await client.connect();
  let stage = "empty-target checks";
  let transaction = false;
  try {
    await client.query("BEGIN"); transaction = true;
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('triase-empty-staging-bootstrap',0))");
    const existing = (await client.query("SELECT (SELECT count(*) FROM pg_tables WHERE schemaname IN ('public','extensions'))::integer AS tables,(SELECT count(*) FROM pg_roles WHERE rolname=ANY($1::text[]))::integer AS roles", [[...groups, login]])).rows[0];
    assert.equal(existing.tables, 0, "Target is not empty; refusing bootstrap");
    assert.equal(existing.roles, 0, "Application roles already exist; refusing bootstrap");
    const owner = (await client.query("SELECT current_user AS name")).rows[0].name;
    stage = "restricted role creation";
    for (const group of groups) await client.query(`CREATE ROLE ${quote(group)} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION`);
    await client.query("SET LOCAL password_encryption='scram-sha-256'");
    // Password is CSPRNG base64url, regex-validated above; PostgreSQL role DDL has no bind parameters.
    await client.query(`CREATE ROLE ${quote(login)} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION INHERIT PASSWORD '${password}'`);
    await client.query(`GRANT triase_app TO ${quote(login)}`);
    await client.query(`GRANT ${quote(login)} TO ${quote(owner)} WITH INHERIT FALSE, SET TRUE`);
    stage = "schema installation";
    await client.query(schema);
    await client.query("REVOKE CREATE ON SCHEMA public FROM PUBLIC,triase_app,triase_app_login");
    stage = "snapshot baseline metadata";
    for (const row of migrations) await client.query("INSERT INTO public.schema_migrations(version,checksum,execution_ms) VALUES($1,$2,0)", [row.version, row.checksum]);
    await client.query("CREATE TABLE public.deployment_bootstrap_receipts(id text PRIMARY KEY,method text NOT NULL,schema_sha256 text NOT NULL,installed_at timestamptz NOT NULL DEFAULT now())");
    await client.query("REVOKE ALL ON public.deployment_bootstrap_receipts FROM PUBLIC,triase_app");
    await client.query("INSERT INTO public.deployment_bootstrap_receipts(id,method,schema_sha256) VALUES('neon-staging-initial','schema-only; baseline migration checksums imported; no account data', $1)", [sha(schema)]);
    // Non-secret key-version registry metadata; encryption key material is never stored here.
    await client.query("INSERT INTO public.kek_versions(version,label,key_reference) VALUES(1,'Staging initial','env://staging/KEK_MASTER_BASE64')");
    stage = "runtime privilege verification";
    await client.query(`SET LOCAL ROLE ${quote(login)}`);
    const rights = (await client.query(`SELECT NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb
      AND pg_has_role(current_user,'triase_app','MEMBER') AND NOT pg_has_role(current_user,'triase_migrator','MEMBER')
      AND NOT pg_has_role(current_user,'neon_superuser','MEMBER')
      AND NOT pg_has_role(current_user,(SELECT relowner FROM pg_class WHERE oid='public.aduan'::regclass),'USAGE')
      AND NOT has_schema_privilege(current_user,'public','CREATE')
      AND NOT has_table_privilege(current_user,'public.account_credentials','SELECT')
      AND NOT has_table_privilege(current_user,'public.schema_migrations','SELECT')
      AND NOT has_column_privilege(current_user,'public.kek_versions','key_material','SELECT') AS safe
      FROM pg_roles WHERE rolname=current_user`)).rows[0];
    assert.equal(rights.safe, true, "Runtime privilege checks failed");
    const result = await client.query("SELECT public.fn_account_auth('lookup','{\"email\":\"nonexistent@example.invalid\"}') AS result");
    assert.equal(result.rows[0].result, null);
    await client.query("RESET ROLE");
    assert.equal(Number((await client.query("SELECT count(*) AS n FROM public.users")).rows[0].n), 0);
    assert.equal(Number((await client.query("SELECT count(*) AS n FROM public.aduan")).rows[0].n), 0);
    await client.query("COMMIT"); transaction = false;
    process.stdout.write("PASS: Neon schema committed; runtime least privilege verified; users=0, complaints=0. Credentials saved locally only.\n");
  } catch (error) {
    if (transaction) await client.query("ROLLBACK");
    console.error("Staging setup rolled back; stage:", stage, "code:", /^[A-Z0-9_]+$/i.test(error.code ?? "") ? error.code : "CHECK_FAILED");
    process.exitCode = 1;
    return;
  } finally { await client.end(); }
  stage = "runtime direct TLS connection";
  for (const [label, url] of [["direct", direct], ["pooled", pooled]]) {
    const runtime = new Client(tlsConfig(url));
    try {
      await runtime.connect();
      const safe = (await runtime.query("SELECT NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND pg_has_role(current_user,'triase_app','MEMBER') AS safe FROM pg_roles WHERE rolname=current_user")).rows[0]?.safe;
      assert.equal(safe, true);
      process.stdout.write(`PASS: ${label} runtime connection with verified TLS.\n`);
    } finally { await runtime.end(); }
  }
}
main().catch(() => { console.error("Staging setup failed; credentials and server details suppressed. Review target and configuration."); process.exitCode = 1; });
