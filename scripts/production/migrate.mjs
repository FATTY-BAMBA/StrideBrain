import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { Client } from "pg";
import { databaseConnection } from "../../src/lib/env/database-tls.ts";

let folder;
let db;
try {
  if (
    process.env.NEXT_PUBLIC_STRIDEBRAIN_ENV !== "production" ||
    process.env.STRIDEBRAIN_DATA_MODE !== "TENANT_PRIVATE"
  )
    throw new Error();
  if (process.env.GITHUB_ACTIONS === "true" && process.env.GITHUB_REF !== "refs/heads/main")
    throw new Error();
  const source = process.env.DATABASE_URL;
  if (!source) throw new Error();
  db = new Client(databaseConnection(source));
  await db.connect();
  const result = await db.query(
    "SELECT current_user='stridebrain_operator' AND NOT rolsuper AND rolbypassrls AND rolcreaterole AS allowed FROM pg_roles WHERE rolname=current_user",
  );
  if (!result.rows[0]?.allowed) throw new Error();
  await db.end();
  db = undefined;
  folder = mkdtempSync(join(tmpdir(), "sb-migration-"));
  const certificate = join(folder, "ca.pem");
  writeFileSync(certificate, process.env.STRIDEBRAIN_DATABASE_CA, { mode: 0o600 });
  const url = new URL(source);
  for (const key of [...url.searchParams.keys()])
    if (key.toLowerCase().startsWith("ssl") || key === "uselibpqcompat")
      url.searchParams.delete(key);
  url.searchParams.set("sslmode", "require");
  url.searchParams.set("sslaccept", "strict");
  url.searchParams.set("sslcert", certificate);
  const resultDeploy = spawnSync("npm", ["run", "db:migrate"], {
    env: { ...process.env, DATABASE_URL: url.toString() },
    encoding: "utf8",
    timeout: 600000,
  });
  // CLI output can contain connection details. Only the outcome is logged.
  if (resultDeploy.status !== 0) throw new Error();
  console.info("PRODUCTION_MIGRATIONS_APPLIED");
} catch {
  console.error("PRODUCTION_MIGRATION_FAILED");
  process.exitCode = 1;
} finally {
  await db?.end();
  if (folder) rmSync(folder, { recursive: true, force: true });
}
