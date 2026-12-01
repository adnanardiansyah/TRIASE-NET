// Checks the configured staging runtime. Synthetic authentication changes always roll back.
import assert from "node:assert/strict";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { Client } from "pg";
import { hash } from "@node-rs/argon2";
const env = parseEnv(await readFile(".env.neon.local", "utf8"));
const url = new URL(env.DATABASE_URL);
assert.ok(url.hostname.endsWith(".neon.tech") && url.username === "triase_app_login");
for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) url.searchParams.delete(key);
const db = new Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: true }, connectionTimeoutMillis: 10000, statement_timeout: 10000 });
const token = () => createHash("sha256").update(randomBytes(32)).digest("hex");
const mail = () => ({ mail_id: randomUUID(), mail_sealed: "synthetic-payload-never-delivered" });
const email = `qa-${randomUUID()}@example.invalid`;
const password = await hash(randomBytes(32).toString("hex"));
let transaction = false;
try {
  await db.connect();
  const safe = (await db.query(`SELECT NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb
    AND pg_has_role(current_user,'triase_app','MEMBER') AND NOT pg_has_role(current_user,'neon_superuser','MEMBER')
    AND NOT pg_has_role(current_user,'triase_migrator','MEMBER') AS safe FROM pg_roles WHERE rolname=current_user`)).rows[0]?.safe;
  assert.equal(safe, true);
  for (const table of ["account_credentials", "account_password_tokens", "account_recovery_codes", "auth_mail_outbox", "schema_migrations", "deployment_bootstrap_receipts"]) {
    await assert.rejects(db.query(`SELECT * FROM public.${table}`), { code: "42501" });
  }
  await assert.rejects(db.query("SELECT key_material FROM public.kek_versions"), { code: "42501" });
  await db.query("BEGIN"); transaction = true;
  const auth = async (action, payload) => (await db.query("SELECT public.fn_account_auth($1,$2::jsonb) AS result", [action, JSON.stringify(payload)])).rows[0].result;
  const verification = token();
  assert.equal(await auth("register", { email, hash: password, token_hash: verification, ...mail() }), true);
  assert.equal(await auth("lookup", { email }), null);
  assert.equal(await auth("verify", { token_hash: verification }), true);
  assert.equal(await auth("verify", { token_hash: verification }), false);
  const account = await auth("lookup", { email }); assert.equal(account.role, "MAHASISWA");
  assert.equal((await auth("student_login", { id: account.id, version: account.version })).id, account.id);
  assert.equal(await auth("validate", { email, role: "ADMIN", version: account.version }), null);
  const reset = token();
  assert.equal(await auth("reset_request", { email, token_hash: reset, ...mail() }), true);
  assert.equal(await auth("reset_finish", { token_hash: reset, hash: password }), true);
  assert.equal(await auth("reset_finish", { token_hash: reset, hash: password }), false);
  assert.equal(await auth("validate", { email, role: "MAHASISWA", version: account.version }), null);
  const limitKey = token();
  for (let i = 0; i < 4; i++) {
    const result = (await db.query("SELECT public.fn_auth_rate_limit($1,3,60000) AS result", [limitKey])).rows[0].result;
    assert.equal(result.allowed, i < 3);
  }
  await db.query("ROLLBACK"); transaction = false;
  assert.equal(await auth("lookup", { email }), null);
  process.stdout.write("PASS: Neon pooled TLS, restricted role, denied secret tables/DDL metadata, registration/verification/login/reset, session revocation, centralized rate limit. Synthetic changes rolled back; no email sent.\n");
} catch (error) {
  console.error("Staging verification failed; code:", /^[A-Z0-9_]+$/i.test(error.code ?? "") ? error.code : "CHECK_FAILED");
  process.exitCode = 1;
} finally {
  if (transaction) await db.query("ROLLBACK");
  await db.end();
}
