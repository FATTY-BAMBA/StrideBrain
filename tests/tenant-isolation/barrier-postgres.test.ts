import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "pg";
const suite = process.env.DATABASE_URL ? describe : describe.skip;
let db: Client;
beforeAll(async () => {
  if (!process.env.DATABASE_URL) return;
  db = new Client({
    connectionString: process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL ?? process.env.DATABASE_URL,
  });
  await db.connect();
});
afterAll(async () => {
  await db?.end();
});
suite("database company barrier", () => {
  it("every public table, including migration metadata, has forced RLS", async () => {
    const tables = await db.query<{
      relname: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(
      `SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r'`,
    );
    expect(tables.rows.length).toBeGreaterThanOrEqual(53);
    expect(
      tables.rows.filter((t) => !t.relrowsecurity || !t.relforcerowsecurity).map((t) => t.relname),
    ).toEqual([]);
  });
  it("the second firm owns separate people, clients, jobs and quotes", async () => {
    for (const name of ["Person", "Client", "Project", "QuoteVersion"]) {
      const rows = await db.query(
        `SELECT count(*)::int AS count FROM "${name}" WHERE "organizationId"='org_northern'`,
      );
      expect(rows.rows[0].count).toBeGreaterThan(0);
    }
  });
});

suite("restricted login catalogue coverage", () => {
  it("reads no foreign rows from every firm table, and no rows without a firm", async () => {
    const app = new Client({ connectionString: process.env.DATABASE_URL });
    await app.connect();
    try {
      const tables = (
        await db.query<{ table_name: string }>(
          `SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables t USING (table_schema,table_name) WHERE c.table_schema='public' AND c.column_name='organizationId' AND t.table_type='BASE TABLE' ORDER BY c.table_name`,
        )
      ).rows;
      expect(tables).toHaveLength(48);
      for (const { table_name } of tables) {
        await app.query("BEGIN");
        try {
          await app.query("SELECT set_config('stridebrain.organization_id','org_horizon',true)");
          const rows = await app.query(
            `SELECT DISTINCT "organizationId" FROM public."${table_name}"`,
          );
          expect(
            rows.rows.every((r) => r.organizationId === "org_horizon"),
            table_name,
          ).toBe(true);
        } finally {
          await app.query("ROLLBACK");
        }
        expect((await app.query(`SELECT * FROM public."${table_name}"`)).rows, table_name).toEqual(
          [],
        );
      }
      expect((await app.query('SELECT * FROM public."Organization"')).rows).toEqual([]);
      for (const statement of [
        'ALTER TABLE public."Project" ADD COLUMN forbidden text',
        'DROP TABLE public."Project"',
        'ALTER TABLE public."Project" DISABLE TRIGGER ALL',
      ])
        await expect(app.query(statement)).rejects.toMatchObject({ code: "42501" });
      const owner = (await db.query("SELECT current_user AS name")).rows[0].name;
      await expect(app.query(`SET ROLE "${owner}"`)).rejects.toMatchObject({ code: "42501" });
      await app.query("SET row_security=off");
      await expect(app.query('SELECT * FROM public."Project"')).rejects.toMatchObject({
        code: "42501",
      });
      await app.query("SET row_security=on");
    } finally {
      await app.end();
    }
  });
  it("catalogue detection fails for a new table without RLS, then reverts it", async () => {
    await db.query("BEGIN");
    try {
      await db.query(
        'CREATE TABLE public."IsolationNegativeControl" (id text, "organizationId" text)',
      );
      const unprotected = await db.query(
        `SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND (NOT relrowsecurity OR NOT relforcerowsecurity)`,
      );
      expect(unprotected.rows.map((r) => r.relname)).toContain("IsolationNegativeControl");
    } finally {
      await db.query("ROLLBACK");
    }
  });
});
