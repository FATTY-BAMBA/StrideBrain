import { Client } from "pg";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { expect, it } from "vitest";
import { resetWorkerDatabase, disconnectWorkerPrisma } from "../database/worker";
import { getFirmPrismaClient } from "@/lib/server/prisma";
import { getIdentityPrismaClient } from "@/lib/server/identity-prisma";
import { jobContext } from "../projects/job-fixture";
const test = process.env.DATABASE_URL ? it : it.skip;
test("bootstrap twice; restricted logins inherit only their group and factories refuse operator", async () => {
  await resetWorkerDatabase(true);
  const ownerUrl = process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL!;
  const admin = new Client({ connectionString: ownerUrl });
  await admin.connect();
  const names = ["stridebrain_operator", "stridebrain_app_login", "stridebrain_identity_login"];
  const created: string[] = [];
  const bootstrapRole = `sb100_bootstrap_${randomBytes(6).toString("hex")}`;
  let bootstrap: Client | undefined;
  const clients: Client[] = [];
  const oldApp = process.env.DATABASE_URL,
    oldIdentity = process.env.STRIDEBRAIN_IDENTITY_DATABASE_URL;
  try {
    await admin.query("SELECT pg_advisory_lock(100100)");
    expect(
      (await admin.query("SELECT rolname FROM pg_roles WHERE rolname=ANY($1)", [names])).rows,
    ).toEqual([]);
    const sql = readFileSync("scripts/production/setup-roles.sql", "utf8");
    const bootstrapPassword = randomBytes(32).toString("hex");
    await admin.query(
      `CREATE ROLE ${bootstrapRole} LOGIN PASSWORD '${bootstrapPassword}' NOSUPERUSER NOCREATEDB CREATEROLE NOREPLICATION BYPASSRLS`,
    );
    await admin.query(
      `GRANT stridebrain_app,stridebrain_identity TO ${bootstrapRole} WITH ADMIN OPTION`,
    );
    const databaseName = new URL(ownerUrl).pathname.slice(1);
    await admin.query(
      `ALTER DATABASE "${databaseName}" OWNER TO ${bootstrapRole}; ALTER SCHEMA public OWNER TO ${bootstrapRole}`,
    );
    const bootstrapUrl = new URL(ownerUrl);
    bootstrapUrl.username = bootstrapRole;
    bootstrapUrl.password = bootstrapPassword;
    bootstrap = new Client({ connectionString: bootstrapUrl.toString() });
    await bootstrap.connect();
    await bootstrap.query(sql);
    created.push(...names);
    const snapshot = async () =>
      (
        await admin.query(
          "SELECT rolname,rolcanlogin,rolsuper,rolbypassrls,rolcreaterole,rolcreatedb,rolreplication,rolinherit FROM pg_roles WHERE rolname=ANY($1) ORDER BY rolname",
          [names],
        )
      ).rows;
    const first = await snapshot();
    await bootstrap.query(sql);
    expect(await snapshot()).toEqual(first);
    expect(
      (
        await admin.query("SELECT rolpassword FROM pg_authid WHERE rolname=ANY($1)", [names])
      ).rows.every((r) => r.rolpassword === null),
    ).toBe(true);
    const urls: Record<string, string> = {};
    for (const name of names) {
      const password = randomBytes(32).toString("hex");
      await admin.query(`ALTER ROLE ${name} PASSWORD '${password}'`);
      const url = new URL(ownerUrl);
      url.username = name;
      url.password = password;
      urls[name] = url.toString();
    }
    const seed = spawnSync(process.execPath, ["scripts/assert-synthetic-database.mjs"], {
      env: {
        ...process.env,
        DATABASE_URL: urls.stridebrain_operator!,
        STRIDEBRAIN_DATA_MODE: "DEMO_SYNTHETIC",
      },
      encoding: "utf8",
    });
    expect(seed.status).toBe(1);
    expect(seed.stderr.trim()).toBe("SYNTHETIC_DATABASE_REQUIRED");
    const outcome = spawnSync(
      "npx",
      ["--offline", "--yes", "prisma@7.10.1", "migrate", "deploy", "--config", "prisma.config.ts"],
      {
        env: { ...process.env, DATABASE_URL: urls.stridebrain_operator! },
        encoding: "utf8",
        timeout: 90000,
      },
    );
    expect(outcome.status, "bootstrap operator migration exit status").toBe(0);
    for (const kind of ["app", "identity"]) {
      const login = `stridebrain_${kind}_login`;
      const db = new Client({ connectionString: urls[login]! });
      await db.connect();
      clients.push(db);
      const membership = await db.query(
        "SELECT r.rolname FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.roleid WHERE m.member=(SELECT oid FROM pg_roles WHERE rolname=current_user)",
      );
      expect(membership.rows.map((r) => r.rolname)).toEqual([`stridebrain_${kind}`]);
      if (kind === "app") {
        await expect(db.query('SELECT * FROM "AuthUser"')).rejects.toMatchObject({ code: "42501" });
        await expect(
          db.query('ALTER TABLE "Project" ADD COLUMN forbidden int'),
        ).rejects.toMatchObject({ code: "42501" });
        await expect(db.query('DROP TABLE "Project"')).rejects.toMatchObject({ code: "42501" });
        await expect(db.query("ALTER ROLE stridebrain_app_login BYPASSRLS")).rejects.toMatchObject({
          code: "42501",
        });
        await db.query("SET row_security=off");
        await expect(db.query('SELECT * FROM "Project"')).rejects.toMatchObject({ code: "42501" });
        await db.query("RESET row_security");
        expect((await db.query('SELECT * FROM "Project"')).rows).toEqual([]);
      } else {
        expect((await db.query('SELECT * FROM "AuthUser"')).rows).toEqual([]);
        await expect(db.query('SELECT * FROM "Quote"')).rejects.toMatchObject({ code: "42501" });
      }
    }
    await disconnectWorkerPrisma();
    process.env.DATABASE_URL = urls.stridebrain_operator!;
    process.env.STRIDEBRAIN_IDENTITY_DATABASE_URL = urls.stridebrain_operator!;
    await expect(getFirmPrismaClient(jobContext()).project.findMany()).rejects.toThrow(
      "APPLICATION_DATABASE_ROLE_INVALID",
    );
    await expect(getIdentityPrismaClient().authUser.findMany()).rejects.toThrow(
      "IDENTITY_DATABASE_ROLE_INVALID",
    );
  } finally {
    await disconnectWorkerPrisma();
    await bootstrap?.end();
    process.env.DATABASE_URL = oldApp;
    process.env.STRIDEBRAIN_IDENTITY_DATABASE_URL = oldIdentity;
    await Promise.all(clients.map((c) => c.end()));
    const original = (await admin.query("SELECT current_user n")).rows[0].n;
    for (const name of created)
      await admin.query(
        `REASSIGN OWNED BY ${name} TO "${original}"; DROP OWNED BY ${name}; DROP ROLE ${name}`,
      );
    await admin.query(
      `REASSIGN OWNED BY ${bootstrapRole} TO "${original}"; DROP OWNED BY ${bootstrapRole}; DROP ROLE ${bootstrapRole}`,
    );
    await admin.query("SELECT pg_advisory_unlock(100100)");
    await admin.end();
  }
}, 120000);
