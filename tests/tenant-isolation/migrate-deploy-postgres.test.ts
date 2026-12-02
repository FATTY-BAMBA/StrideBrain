import { Client } from "pg";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";
import { resetWorkerDatabase, workerRun, workerDatabaseName } from "../database/worker";
const test = process.env.DATABASE_URL ? it : it.skip;
test("migrate deploy as a non-superuser migration owner; API roles have no table or function access", async () => {
  const run = workerRun();
  if (!run) throw new Error("MANAGED_TEST_DATABASE_REQUIRED");
  await resetWorkerDatabase(true);
  const name = workerDatabaseName(run),
    adminUrl = process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL!;
  if (new URL(adminUrl).pathname !== `/${name}`) throw new Error("WORKER_DATABASE_REQUIRED");
  const admin = new Client({ connectionString: adminUrl });
  await admin.connect();
  const role = `sb087_migration_${randomBytes(8).toString("hex")}`,
    password = randomBytes(32).toString("hex");
  const created: string[] = [];
  let migration: Client | undefined;
  try {
    await admin.query("SELECT pg_advisory_lock(870087)");
    await admin.query(
      `CREATE ROLE "${role}" LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB CREATEROLE NOREPLICATION BYPASSRLS`,
    );
    await admin.query(`GRANT stridebrain_app,stridebrain_identity TO "${role}" WITH ADMIN OPTION`);
    await admin.query(
      `ALTER DATABASE "${name}" OWNER TO "${role}"; ALTER SCHEMA public OWNER TO "${role}"`,
    );
    for (const api of ["anon", "authenticated"]) {
      if (!(await admin.query("SELECT 1 FROM pg_roles WHERE rolname=$1", [api])).rowCount) {
        await admin.query(`CREATE ROLE ${api} NOLOGIN`);
        created.push(api);
      }
      await admin.query(`GRANT ${api} TO "${role}" WITH ADMIN OPTION`);
      await admin.query(
        `ALTER DEFAULT PRIVILEGES FOR ROLE "${role}" IN SCHEMA public GRANT ALL ON TABLES TO ${api}; ALTER DEFAULT PRIVILEGES FOR ROLE "${role}" IN SCHEMA public GRANT ALL ON SEQUENCES TO ${api}; ALTER DEFAULT PRIVILEGES FOR ROLE "${role}" IN SCHEMA public GRANT ALL ON FUNCTIONS TO ${api}`,
      );
    }
    const url = new URL(adminUrl);
    url.username = role;
    url.password = password;
    migration = new Client({ connectionString: url.toString() });
    await migration.connect();
    expect(
      (
        await migration.query(
          "SELECT rolsuper,rolbypassrls,rolcreaterole FROM pg_roles WHERE rolname=current_user",
        )
      ).rows[0],
    ).toEqual({ rolsuper: false, rolbypassrls: true, rolcreaterole: true });
    const outcome = spawnSync(
      "npx",
      ["--offline", "--yes", "prisma@7.10.1", "migrate", "deploy", "--config", "prisma.config.ts"],
      {
        env: {
          NODE_ENV: "test",
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          DATABASE_URL: url.toString(),
        },
        encoding: "utf8",
        timeout: 60000,
      },
    );
    // Never print CLI output: it may contain connection metadata.
    expect(outcome.status, "non-superuser prisma migrate deploy status").toBe(0);
    expect(
      (
        await migration.query(
          `SELECT count(*)::int n FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND relkind='r' AND (NOT relrowsecurity OR NOT relforcerowsecurity)`,
        )
      ).rows[0].n,
    ).toBe(0);
    await migration.query("CREATE TABLE public.api_default_probe(id int)");
    await migration.query(
      "CREATE FUNCTION public.api_default_probe_fn() RETURNS int LANGUAGE sql AS $$ SELECT 1 $$",
    );
    for (const api of ["anon", "authenticated"]) {
      const grants = await migration.query(
        `SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND relkind IN ('r','v','S') AND has_table_privilege($1,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')`,
        [api],
      );
      expect(grants.rows, `${api} table privileges`).toEqual([]);
      const funcs = await migration.query(
        `SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND has_function_privilege($1,p.oid,'EXECUTE')`,
        [api],
      );
      expect(funcs.rows, `${api} function privileges`).toEqual([]);
      await migration.query("BEGIN");
      await migration.query(`SET LOCAL ROLE ${api}`);
      await expect(migration.query('SELECT * FROM public."Organization"')).rejects.toMatchObject({
        code: "42501",
      });
      await migration.query("ROLLBACK");
    }
  } finally {
    await migration?.end();
    const original = (await admin.query("SELECT current_user name")).rows[0].name;
    await admin.query(
      `REASSIGN OWNED BY "${role}" TO "${original}"; DROP OWNED BY "${role}"; DROP ROLE "${role}"`,
    );
    for (const api of created) await admin.query(`DROP ROLE ${api}`);
    await admin.query("SELECT pg_advisory_unlock(870087)");
    await admin.end();
  }
}, 90000);
