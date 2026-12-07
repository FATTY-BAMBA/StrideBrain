import { randomUUID } from "node:crypto";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { assistantDatabase } from "../assistant/database-fixture";
import { createComparisonServices } from "../database/context-services";
import { getPrismaClient } from "../database/owner-prisma";
import { getFirmPrismaClient, runFirmReads } from "@/lib/server/prisma";
import { PrismaHomeDeskRepository } from "@/repositories/prisma/prisma-home-desk-repository";
import { PrismaHomeComparisonBatchRepository } from "@/repositories/prisma/prisma-home-comparison-batch-repository";
import { GetHomeComparisons } from "@/modules/home-intelligence/application/get-home-comparisons";
import { permissionFingerprint } from "@/modules/comparisons/application/fingerprints";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
const suite = process.env.DATABASE_URL ? describe : describe.skip;
const keys = ["PRJ-XINYI-026", "J-2611-R7K3"];
export const members = [
  "membership_horizon_admin",
  "membership_horizon_mei",
  "membership_horizon_finance",
  "membership_horizon_viewer",
];
suite("batched saved comparisons preserve scalar authorization and freshness", () => {
  let db: Awaited<ReturnType<typeof assistantDatabase>>;
  beforeAll(async () => {
    db = await assistantDatabase();
    const owner = await db.actor();
    const services = createComparisonServices();
    for (const key of keys) {
      const comparison = await services.runComparison.execute(
        { ...owner, requestId: randomUUID() },
        key,
      );
      if (comparison.kind !== "COMPLETE") throw Error(comparison.kind);
      expect(
        "result" in
          (await services.runEconomics.execute(
            { ...owner, requestId: randomUUID() },
            comparison.result.run.id,
            comparison.result.defaultSelectedProjectKeys,
          )),
      ).toBe(true);
    }
  });
  afterAll(async () => {
    await db?.close();
  });
  async function compare(context: RuntimeContext) {
    const client = getFirmPrismaClient(context);
    const jobs = await new PrismaHomeDeskRepository(client).listReadableProjects(context);
    const selected = jobs.filter((j) => keys.includes(j.businessKey));
    const batch = await runFirmReads(context, () =>
      new GetHomeComparisons(new PrismaHomeComparisonBatchRepository(client)).execute(
        context,
        selected,
      ),
    );
    for (const job of selected) {
      const scalar = await createComparisonServices()
        .getHomeComparison.execute(context, job.businessKey)
        .catch(() => ({ kind: "UNAVAILABLE" as const }));
      expect(batch.get(job.id) ?? null).toEqual(scalar);
    }
    return batch;
  }
  it.each(members)(
    "matches the single-job path for %s, including another member's fingerprint",
    async (member) => {
      const context = await db.actor(member);
      const batch = await compare(context);
      if (member.endsWith("admin"))
        expect([...batch.values()].every((v) => v?.kind === "AVAILABLE")).toBe(true);
      else
        expect(JSON.stringify([...batch.values()])).not.toMatch(
          /variancePercent|selectedProjectKeys/,
        );
    },
  );
  it("retains quote-source and related-type freshness checks", async () => {
    const owner = await db.actor();
    const row = await getPrismaClient().project.findFirstOrThrow({
      where: { businessKey: keys[0] },
    });
    await getPrismaClient().project.update({
      where: { id: row.id },
      data: { updatedAt: new Date(row.updatedAt.getTime() + 1000) },
    });
    try {
      expect((await compare(owner)).get(row.id)).toEqual({ kind: "OUT_OF_DATE" });
    } finally {
      await getPrismaClient().project.update({
        where: { id: row.id },
        data: { updatedAt: row.updatedAt },
      });
    }
    const type = await getPrismaClient().firmJobType.findFirstOrThrow({
      where: { organizationId: owner.organizationId, key: row.subtype },
    });
    const other = await getPrismaClient().firmJobType.create({
      data: {
        id: randomUUID(),
        organizationId: owner.organizationId,
        key: "BATCH_TEST_TYPE",
        nameEn: "Batch type",
        nameZhTw: "測試類型",
        sortOrder: 999,
      },
    });
    const relation = await getPrismaClient().firmJobTypeRelation.create({
      data: {
        id: randomUUID(),
        organizationId: owner.organizationId,
        fromTypeId: type.id,
        toTypeId: other.id,
      },
    });
    try {
      expect((await compare(owner)).get(row.id)).toEqual({ kind: "OUT_OF_DATE" });
    } finally {
      await getPrismaClient().firmJobTypeRelation.delete({ where: { id: relation.id } });
      await getPrismaClient().firmJobType.delete({ where: { id: other.id } });
    }
  });
  it.each(members)(
    "keeps rejected snapshots null and malformed-job errors isolated for %s",
    async (member) => {
      const context = await db.actor(member);
      const client = getPrismaClient();
      const row = await client.comparisonRun.findFirstOrThrow({
        where: { activeProject: { businessKey: keys[0] } },
      });
      const original = row.resultSnapshot!;
      try {
        await client.comparisonRun.update({
          where: { id: row.id },
          data: { resultSnapshot: { schemaVersion: "invalid" } },
        });
        const invalid = await compare(context);
        expect(invalid.get(row.activeProjectId) ?? null).toBeNull();
        const snapshot = JSON.parse(JSON.stringify(original));
        snapshot.result.matches = [{ project: null }];
        await client.comparisonRun.update({
          where: { id: row.id },
          data: { resultSnapshot: snapshot },
        });
        const broken = await compare(context);
        if (context.capabilities.has("project:compare") && broken.has(row.activeProjectId))
          expect(broken.get(row.activeProjectId)).toEqual({ kind: "UNAVAILABLE" });
        const unreadable = JSON.parse(JSON.stringify(original));
        unreadable.result.defaultSelectedProjectKeys = ["NOT-READABLE"];
        unreadable.result.activeContext.permissionFingerprint = permissionFingerprint(
          context,
          row.activeProjectId,
        );
        await client.comparisonRun.update({
          where: { id: row.id },
          data: { resultSnapshot: unreadable },
        });
        expect((await compare(context)).get(row.activeProjectId) ?? null).toBeNull();
      } finally {
        await client.comparisonRun.update({
          where: { id: row.id },
          data: { resultSnapshot: original },
        });
      }
    },
  );
  it("does not expose another firm's supplied job or snapshot", async () => {
    const other = await db.actor("membership_northern_owner");
    const owner = await db.actor();
    const jobs = await new PrismaHomeDeskRepository(
      getFirmPrismaClient(owner),
    ).listReadableProjects(owner);
    const result = await runFirmReads(other, () =>
      new GetHomeComparisons(
        new PrismaHomeComparisonBatchRepository(getFirmPrismaClient(other)),
      ).execute(other, jobs),
    );
    expect([...result]).toEqual([]);
  });
});
