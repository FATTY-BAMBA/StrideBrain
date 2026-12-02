import { afterAll, describe, expect, it } from "vitest";
import { getFirmPrismaClient, disconnectPrismaClientForTests } from "@/lib/server/prisma";
import { jobContext } from "../projects/job-fixture";
const suite = process.env.DATABASE_URL ? describe : describe.skip;
afterAll(disconnectPrismaClientForTests);
suite("firm-bound client", () => {
  it("carries the firm through unfiltered delegates, raw SQL, callback and array transactions", async () => {
    const app = getFirmPrismaClient(jobContext({ organizationId: "org_horizon" }));
    const assertRows = (rows: { organizationId: string }[]) => {
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((r) => r.organizationId === "org_horizon")).toBe(true);
    };
    assertRows(await app.project.findMany());
    assertRows(await app.$queryRaw`SELECT "organizationId" FROM public."Project"`);
    assertRows(await app.$transaction((tx) => tx.project.findMany()));
    const [rows] = await app.$transaction([app.project.findMany()]);
    assertRows(rows);
  });
  it("keeps many interleaved operations isolated and rejects an empty firm", async () => {
    await Promise.all(
      Array.from({ length: 40 }, async (_, i) => {
        const firm = i % 2 ? "org_horizon" : "org_northern",
          app = getFirmPrismaClient(jobContext({ organizationId: firm }));
        await app.$transaction(async (tx) => {
          const rows = await tx.$queryRaw<
            { firm: string }[]
          >`SELECT current_setting('stridebrain.organization_id') AS firm`;
          expect(rows[0]?.firm).toBe(firm);
          const jobs = await tx.project.findMany();
          expect(jobs.length).toBeGreaterThan(0);
          expect(jobs.every((j) => j.organizationId === firm)).toBe(true);
        });
      }),
    );
    expect(() => getFirmPrismaClient(jobContext({ organizationId: "" }))).toThrow(
      "FIRM_CONTEXT_REQUIRED",
    );
  });
});
