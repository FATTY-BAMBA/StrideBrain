import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "pg";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
const suite = process.env.DATABASE_URL ? describe : describe.skip;
let admin: Client, app: Client, identity: Client, outsider: Client;
const roles: string[] = [];
async function login(group?: string) {
  const name = `sb087_${randomBytes(10).toString("hex")}`,
    password = randomBytes(24).toString("hex");
  roles.push(name);
  await admin.query(
    `CREATE ROLE "${name}" LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`,
  );
  if (group) await admin.query(`GRANT ${group} TO "${name}"`);
  const url = new URL(process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL ?? process.env.DATABASE_URL!);
  url.username = name;
  url.password = password;
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  return c;
}
beforeAll(async () => {
  if (!process.env.DATABASE_URL) return;
  admin = new Client({
    connectionString: process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL ?? process.env.DATABASE_URL,
  });
  await admin.connect();
  app = await login("stridebrain_app");
  identity = await login("stridebrain_identity");
  outsider = await login();
  await admin.query(`INSERT INTO "AuthUser" (id,name,email,"emailVerified","updatedAt") VALUES ('sb087_user','Synthetic','sb087@example.invalid',true,now());
 INSERT INTO "AuthSession" (id,token,"userId","expiresAt","updatedAt") VALUES ('sb087_session','synthetic-test-token','sb087_user',now()+interval '1 hour',now());
 INSERT INTO "IdentityLink" (id,"organizationId","personId","authUserId") VALUES ('sb087_link','org_horizon','person_horizon_admin','sb087_user');`);
});
afterAll(async () => {
  await Promise.all([app?.end(), identity?.end(), outsider?.end()]);
  if (admin) {
    for (const r of roles) {
      await admin.query(`DROP OWNED BY "${r}"`);
      await admin.query(`DROP ROLE "${r}"`);
    }
    await admin.end();
  }
});
async function check(
  person = "person_horizon_admin",
  member = "membership_horizon_admin",
  firm = "org_horizon",
) {
  await app.query("BEGIN");
  try {
    await app.query("SELECT set_config('stridebrain.organization_id',$1,true)", [firm]);
    const r = await app.query("SELECT public.stridebrain_session_is_live($1,$2,$3) AS live", [
      "sb087_session",
      person,
      member,
    ]);
    return r.rows[0].live;
  } finally {
    await app.query("ROLLBACK");
  }
}
suite("restricted session function", () => {
  it("runs only for app and never grants it a sign-in table", async () => {
    for (const table of [
      "AuthUser",
      "AuthSession",
      "AuthAccount",
      "AuthVerification",
      "AuthRateLimit",
    ])
      await expect(app.query(`SELECT * FROM public."${table}"`)).rejects.toMatchObject({
        code: "42501",
      });
    expect(await check()).toBe(true);
    for (const db of [identity, outsider])
      await expect(
        db.query("SELECT public.stridebrain_session_is_live('x','x','x')"),
      ).rejects.toMatchObject({ code: "42501" });
  });
  it("implements the full current-session truth table with the database clock", async () => {
    expect(await check()).toBe(true);
    expect(await check("wrong")).toBe(false);
    expect(await check(undefined, undefined, "")).toBe(false);
    expect(await check(undefined, undefined, "org_northern")).toBe(false);
    for (const change of [
      "\"selectedMembershipId\"='other'",
      "\"expiresAt\"=now()-interval '1 second'",
      "\"createdAt\"=now()-interval '31 days'",
    ]) {
      await admin.query(`UPDATE "AuthSession" SET ${change} WHERE id='sb087_session'`);
      expect(await check()).toBe(false);
      await admin.query(
        `UPDATE "AuthSession" SET "selectedMembershipId"=NULL,"expiresAt"=now()+interval '1 hour',"createdAt"=now() WHERE id='sb087_session'`,
      );
    }
    await admin.query(`UPDATE "AuthUser" SET "emailVerified"=false WHERE id='sb087_user'`);
    expect(await check()).toBe(false);
    await admin.query(`UPDATE "AuthUser" SET "emailVerified"=true WHERE id='sb087_user'`);
    await admin.query(
      `UPDATE "IdentityLink" SET "personId"='person_horizon_mei' WHERE id='sb087_link'`,
    );
    expect(await check()).toBe(false);
    await admin.query(
      `UPDATE "IdentityLink" SET "personId"='person_horizon_admin' WHERE id='sb087_link'`,
    );
  });
  it("leaves SOURCE_LOCKS unchanged and executes it with existing app DML privileges", async () => {
    const source = readFileSync(
      "src/repositories/prisma/prisma-internal-review-repository.ts",
      "utf8",
    ).match(/const SOURCE_LOCKS = `([^`]+)`/)![1]!;
    await app.query("BEGIN");
    try {
      await app.query("SELECT set_config('stridebrain.organization_id','org_horizon',true)");
      await app.query(source);
      expect(
        (
          await app.query(
            "SELECT public.stridebrain_session_is_live('sb087_session','person_horizon_admin','membership_horizon_admin') AS live",
          )
        ).rows[0].live,
      ).toBe(true);
    } finally {
      await app.query("ROLLBACK");
    }
  });
  it("keeps a later identity deletion waiting until the calling transaction commits", async () => {
    await app.query("BEGIN");
    await app.query("SELECT set_config('stridebrain.organization_id','org_horizon',true)");
    expect(
      (
        await app.query(
          "SELECT public.stridebrain_session_is_live('sb087_session','person_horizon_admin','membership_horizon_admin') AS live",
        )
      ).rows[0].live,
    ).toBe(true);
    let done = false;
    const deletion = identity
      .query(`DELETE FROM "AuthSession" WHERE id='sb087_session'`)
      .then(() => {
        done = true;
      });
    try {
      await new Promise((r) => setTimeout(r, 100));
      expect(done).toBe(false);
      await app.query("COMMIT");
      await deletion;
      expect(await check()).toBe(false);
    } finally {
      await app.query("ROLLBACK");
    }
    await admin.query(
      `INSERT INTO "AuthSession" (id,token,"userId","expiresAt","updatedAt") VALUES ('sb087_session','synthetic-test-token','sb087_user',now()+interval '1 hour',now())`,
    );
  });
  it("exposes exactly one definer function to app and fails closed for a non-bypassing owner", async () => {
    const exposed = await admin.query(
      `SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prosecdef AND has_function_privilege('stridebrain_app',p.oid,'EXECUTE')`,
    );
    expect(exposed.rows.map((r) => r.proname)).toEqual(["stridebrain_session_is_live"]);
    await admin.query("BEGIN");
    try {
      await admin.query(
        "CREATE FUNCTION public.isolation_negative_control() RETURNS boolean LANGUAGE sql SECURITY DEFINER AS 'SELECT true'",
      );
      await admin.query(
        "GRANT EXECUTE ON FUNCTION public.isolation_negative_control() TO stridebrain_app",
      );
      const extra = await admin.query(
        `SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prosecdef AND has_function_privilege('stridebrain_app',p.oid,'EXECUTE')`,
      );
      expect(extra.rows.map((r) => r.proname).sort()).toEqual([
        "isolation_negative_control",
        "stridebrain_session_is_live",
      ]);
    } finally {
      await admin.query("ROLLBACK");
    }
    await admin.query("BEGIN");
    try {
      await admin.query(
        "ALTER FUNCTION public.stridebrain_session_is_live(text,text,text) OWNER TO stridebrain_app",
      );
      await admin.query("COMMIT");
      expect(await check()).toBe(false);
    } finally {
      const owner = await admin.query("SELECT current_user AS owner");
      await admin.query(
        `ALTER FUNCTION public.stridebrain_session_is_live(text,text,text) OWNER TO "${owner.rows[0].owner}"`,
      );
    }
  });
});
