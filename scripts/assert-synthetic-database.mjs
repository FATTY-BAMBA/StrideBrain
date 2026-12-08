import { Client } from "pg";
import { pathToFileURL } from "node:url";

/** Test-site opt-in changes only pg's TLS parsing, never the target database. */
export function syntheticDatabaseUrl(env = process.env) {
  if (env.STRIDEBRAIN_SYNTHETIC_LIBPQ_COMPAT !== "true") return env.DATABASE_URL;
  const url = new URL(env.DATABASE_URL);
  url.searchParams.set("uselibpqcompat", "true");
  return url.toString();
}

/** Operator-only preflight. Fail closed; never include connection details in errors. */
export async function assertSyntheticDatabase(env = process.env) {
  if ((env.STRIDEBRAIN_DATA_MODE ?? "DEMO_SYNTHETIC") !== "DEMO_SYNTHETIC")
    throw new Error("SYNTHETIC_DATABASE_REQUIRED");
  const db = new Client({ connectionString: syntheticDatabaseUrl(env) });
  try {
    await db.connect();
    // A restricted runtime login cannot prove the absence of private firms.
    const role = await db.query(
      "SELECT rolsuper OR rolbypassrls AS allowed FROM pg_roles WHERE rolname=current_user",
    );
    if (!role.rows[0]?.allowed) throw new Error("REFUSED");
    // The bootstrap marker is a database object, never a caller-overridable session setting.
    const marker = await db.query(
      "SELECT to_regnamespace('stridebrain_production') IS NOT NULL AS private",
    );
    if (marker.rows[0]?.private) throw new Error("REFUSED");
    const exists = await db.query(
      `SELECT to_regclass('public."Organization"') IS NOT NULL AS present`,
    );
    if (exists.rows[0].present) {
      const result = await db.query(
        `SELECT EXISTS (SELECT 1 FROM public."Organization" WHERE "dataClassification"='TENANT_PRIVATE') AS private`,
      );
      if (result.rows[0].private) throw new Error("REFUSED");
    }
  } catch {
    throw new Error("SYNTHETIC_DATABASE_REQUIRED");
  } finally {
    await db.end();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await assertSyntheticDatabase();
  } catch {
    console.error("SYNTHETIC_DATABASE_REQUIRED");
    process.exitCode = 1;
  }
}
