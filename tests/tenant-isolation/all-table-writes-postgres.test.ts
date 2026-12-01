import { Client } from "pg";
import { expect, it } from "vitest";
import { workerRun, workerDatabaseName } from "../database/worker";
const test = process.env.DATABASE_URL ? it : it.skip;
const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;
/** Isolate RLS from business validation. Operator setup is transactionally rolled back;
 * every attempted write runs as stridebrain_app. The test refuses non-worker databases. */
test("all 46 firm tables reject foreign INSERT and own-row UPDATE into another firm", async () => {
  const run = workerRun();
  if (!run) throw new Error("MANAGED_TEST_DATABASE_REQUIRED");
  const expected = workerDatabaseName(run);
  const url = new URL(process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL!);
  if (url.pathname !== `/${expected}` || !/^sb_test_[a-f0-9]{16}_worker_[0-9]+$/.test(expected))
    throw new Error("WORKER_DATABASE_REQUIRED");
  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  try {
    expect((await db.query("SELECT current_database() name")).rows[0].name).toBe(expected);
    await db.query("BEGIN");
    const tables = (
      await db.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.columns WHERE table_schema='public' AND column_name='organizationId' AND table_name IN (SELECT tablename FROM pg_tables WHERE schemaname='public') ORDER BY table_name`,
      )
    ).rows;
    expect(tables).toHaveLength(46);
    await db.query(`TRUNCATE ${tables.map((t) => quote(t.table_name)).join(",")} CASCADE`);
    for (const { table_name: table } of tables) {
      await db.query(`ALTER TABLE ${quote(table)} DISABLE TRIGGER ALL`);
      for (const constraint of (
        await db.query(
          `SELECT conname FROM pg_constraint WHERE conrelid=$1::regclass AND contype='c'`,
          [quote(table)],
        )
      ).rows)
        await db.query(`ALTER TABLE ${quote(table)} DROP CONSTRAINT ${quote(constraint.conname)}`);
      const columns = (
        await db.query(
          `SELECT a.attname,t.typname,t.typtype,t.typelem,(SELECT enumlabel FROM pg_enum WHERE enumtypid=t.oid ORDER BY enumsortorder LIMIT 1) enumlabel FROM pg_attribute a JOIN pg_type t ON t.oid=a.atttypid WHERE a.attrelid=$1::regclass AND a.attnum>0 AND NOT a.attisdropped AND a.attgenerated='' ORDER BY a.attnum`,
          [quote(table)],
        )
      ).rows;
      const names = columns.map((c) => quote(c.attname)).join(",");
      const value: Record<string, unknown> = {};
      for (const c of columns)
        value[c.attname] =
          c.attname === "organizationId"
            ? "org_horizon"
            : c.typtype === "e"
              ? c.enumlabel
              : c.typelem
                ? []
                : c.typname === "bool"
                  ? false
                  : /^(int|numeric|float)/.test(c.typname)
                    ? 1
                    : /^(timestamp|date)/.test(c.typname)
                      ? "2026-11-01"
                      : /json/.test(c.typname)
                        ? {}
                        : `sentinel_${table}_${c.attname}`;
      await db.query(
        `INSERT INTO ${quote(table)} (${names}) SELECT ${names} FROM jsonb_populate_record(NULL::${quote(table)},$1::jsonb)`,
        [JSON.stringify(value)],
      );
      await db.query("SET LOCAL ROLE stridebrain_app");
      expect((await db.query("SELECT current_user name")).rows[0].name).toBe("stridebrain_app");
      await db.query("SELECT set_config('stridebrain.organization_id','org_horizon',true)");
      expect((await db.query(`SELECT * FROM ${quote(table)}`)).rowCount, table).toBe(1);
      await db.query("SAVEPOINT attempt");
      await expect(
        db.query(`UPDATE ${quote(table)} SET "organizationId"='org_northern'`),
        table,
      ).rejects.toMatchObject({ code: "42501" });
      await db.query("ROLLBACK TO SAVEPOINT attempt");
      value.organizationId = "org_northern";
      value.id = `foreign_${table}`;
      await expect(
        db.query(
          `INSERT INTO ${quote(table)} (${names}) SELECT ${names} FROM jsonb_populate_record(NULL::${quote(table)},$1::jsonb)`,
          [JSON.stringify(value)],
        ),
        table,
      ).rejects.toMatchObject({ code: "42501" });
      await db.query("ROLLBACK TO SAVEPOINT attempt");
      await db.query("RESET ROLE");
      await db.query(`UPDATE ${quote(table)} SET "organizationId"='org_northern'`);
      await db.query("SET LOCAL ROLE stridebrain_app");
      expect(
        (await db.query(`UPDATE ${quote(table)} SET "organizationId"='org_horizon' RETURNING id`))
          .rowCount,
        table,
      ).toBe(0);
      await db.query("RESET ROLE");
    }
  } finally {
    await db.query("ROLLBACK");
    await db.end();
  }
});
