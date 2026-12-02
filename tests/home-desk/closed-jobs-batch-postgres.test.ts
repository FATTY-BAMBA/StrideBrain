import { beforeEach, describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../.generated/prisma/client";
import { resetWorkerDatabase } from "../database/worker";
import { jobContext } from "../projects/job-fixture";
import { roleBundle } from "@/modules/runtime-context/capabilities";
import { PrismaHomeDeskRepository } from "@/repositories/prisma/prisma-home-desk-repository";
const suite = process.env.DATABASE_URL ? describe : describe.skip;
suite("closed-job batching", () => {
  beforeEach(() => resetWorkerDatabase());
  it("one and three jobs use the same exact reads; each record is identical to its single-job result", async () => {
    const queries: string[] = [];
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL! }),
      log: [{ level: "query", emit: "event" }],
    });
    db.$on("query", (event) => queries.push(event.query));
    try {
      const context = jobContext({
        role: "ORGANIZATION_ADMIN",
        capabilities: roleBundle("ORGANIZATION_ADMIN"),
        membershipId: "membership_horizon_admin",
        userId: "person_horizon_admin",
      });
      const projects = await db.project.findMany({
        where: { organizationId: context.organizationId, stage: "COMPLETE" },
        select: { id: true },
      });
      const repository = new PrismaHomeDeskRepository(db);
      queries.length = 0;
      const batch = await repository.listClosedJobs(
        context,
        projects.map((p) => p.id),
      );
      expect(batch).toHaveLength(3);
      const count = queries.length;
      // Prisma query events omit the driver BEGIN/COMMIT; the wire counter includes them.
      expect(count).toBe(9);
      for (const row of batch) {
        queries.length = 0;
        expect(await repository.listClosedJobs(context, [row.id])).toEqual([row]);
        expect(queries).toHaveLength(9);
      }
      queries.length = 0;
      const restricted = await repository.listClosedJobs(
        { ...context, capabilities: roleBundle("VIEWER") },
        projects.map((p) => p.id),
      );
      expect(restricted).toHaveLength(3);
      expect(restricted.every((row) => !row.financials)).toBe(true);
      expect(queries).toHaveLength(2);
      expect(
        queries.some((q) =>
          /"(?:QuoteVersion|QuoteItem|CostLine|EvidenceReference|EvidenceConflict)"/.test(q),
        ),
      ).toBe(false);
    } finally {
      await db.$disconnect();
    }
  });
});
