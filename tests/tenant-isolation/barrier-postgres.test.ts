import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "pg";
const suite = process.env.DATABASE_URL ? describe : describe.skip;
let db: Client;
beforeAll(async () => {
  if (!process.env.DATABASE_URL) return;
  db = new Client({ connectionString: process.env.DATABASE_URL });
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
