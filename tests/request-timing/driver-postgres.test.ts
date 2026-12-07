import { afterEach, expect, it, vi } from "vitest";
import { postgresAdapter } from "@/lib/server/timed-pg-adapter";
import { RequestTiming, timingScope } from "@/lib/server/request-timing-collector";
afterEach(() => vi.unstubAllEnvs());
it.skipIf(!process.env.DATABASE_URL)(
  "counts callback autocommit, commit and failed rollback commands and releases the connection scope",
  async () => {
    vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", "on");
    const adapter = await postgresAdapter(process.env.DATABASE_URL!).connect();
    const pool = adapter.underlyingDriver();
    try {
      const first = new RequestTiming("/[locale]", "page");
      await timingScope.run(first, async () => {
        await pool.query("SELECT $1::text AS name", ["PRIVATE-FIRM-NAME"]);
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          await client.query("SELECT 1");
          await client.query("COMMIT");
        } finally {
          client.release();
        }
        const failed = await pool.connect();
        try {
          await failed.query("BEGIN");
          await expect(failed.query("SELECT 1 / 0")).rejects.toThrow();
          await failed.query("ROLLBACK");
        } finally {
          failed.release();
        }
      });
      const record = first.finish()!;
      expect(
        record.phases
          .filter((span) => span.name === "unit")
          .map(({ statements, transaction }) => ({ statements, transaction })),
      ).toEqual([
        { statements: 1, transaction: false },
        { statements: 3, transaction: true },
        { statements: 3, transaction: true },
      ]);
      expect(record.phases.filter((span) => span.name === "connection")).toHaveLength(3);
      expect(JSON.stringify(record)).not.toMatch(/PRIVATE-FIRM|SELECT|ROLLBACK|division/);
      const second = new RequestTiming("/[locale]/projects", "page");
      await timingScope.run(second, () => pool.query("SELECT 1"));
      expect(second.finish()!.phases.filter((span) => span.name === "unit")).toEqual([
        expect.objectContaining({ statements: 1, transaction: false }),
      ]);
      expect(first.snapshot().phases).toEqual([]);
    } finally {
      await adapter.dispose();
    }
  },
);
