import { companyWords } from "@/modules/localization/company-copy";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("@/app/[locale]/home-chat-actions", () => ({ askHomeAction: vi.fn() }));
vi.mock("@/app/[locale]/job-draft-actions", () => ({
  draftJobFromHome: vi.fn(),
  draftJobFromNewPage: vi.fn(),
}));
import { HomeDeskScreen } from "@/components/home-desk/home-desk";
import { GetHomeDesk } from "@/modules/home-desk/application/get-home-desk";
import { createHomeDeskService as realHome } from "@/lib/server/home-desk-services";
import { randomUUID } from "node:crypto";
import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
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
      where: { businessKey: keys[0]! },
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
    const quoteVersion = await getPrismaClient().quoteVersion.findFirstOrThrow({
      where: { quote: { projectId: row.id }, supersededById: null },
      orderBy: { versionNumber: "desc" },
    });
    await getPrismaClient().quoteVersion.update({
      where: { id: quoteVersion.id },
      data: { createdAt: new Date(quoteVersion.createdAt.getTime() + 1000) },
    });
    try {
      expect((await compare(owner)).get(row.id)).toEqual({ kind: "OUT_OF_DATE" });
    } finally {
      await getPrismaClient().quoteVersion.update({
        where: { id: quoteVersion.id },
        data: { createdAt: quoteVersion.createdAt },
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
        where: { activeProject: { businessKey: keys[0]! } },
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
        const malformedReference = JSON.parse(JSON.stringify(original));
        malformedReference.result.defaultSelectedProjectKeys = [42];
        await client.comparisonRun.update({
          where: { id: row.id },
          data: { resultSnapshot: malformedReference },
        });
        const invalidReference = await compare(context);
        if (
          context.capabilities.has("project:compare") &&
          invalidReference.has(row.activeProjectId)
        )
          expect(invalidReference.get(row.activeProjectId)).toEqual({ kind: "UNAVAILABLE" });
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
  it.each(members)(
    "renders identical Home output before and after batching for %s",
    async (member) => {
      const context = await db.actor(member);
      const client = getPrismaClient();
      const row = await client.comparisonRun.findFirstOrThrow({
        where: { activeProject: { businessKey: keys[0]! } },
      });
      const original = row.resultSnapshot!;
      const scalarHome = (
        repository = new PrismaHomeDeskRepository(getFirmPrismaClient(context)),
      ) =>
        new GetHomeDesk(
          repository,
          createComparisonServices().getHomeComparison,
          undefined,
          undefined,
          undefined,
          { run: runFirmReads },
        );
      const verify = async (scenario: string, before = scalarHome(), after = realHome(context)) => {
        for (const locale of ["en", "zh-TW"] as const) {
          const viewer = { ...context, locale };
          const expected = await before.execute(viewer);
          const actual = await after.execute(viewer);
          expect(actual, scenario).toEqual(expected);
          expect(
            renderToStaticMarkup(
              createElement(HomeDeskScreen, { words: companyWords(null), locale, outcome: actual }),
            ),
            scenario,
          ).toBe(
            renderToStaticMarkup(
              createElement(HomeDeskScreen, {
                words: companyWords(null),
                locale,
                outcome: expected,
              }),
            ),
          );
        }
      };
      try {
        await verify("unchanged saved comparisons");
        await client.comparisonRun.update({
          where: { id: row.id },
          data: { resultSnapshot: { schemaVersion: "invalid" } },
        });
        await verify("rejected envelope stays null");
        const unreadable = JSON.parse(JSON.stringify(original));
        unreadable.result.defaultSelectedProjectKeys = ["NOT-READABLE"];
        await client.comparisonRun.update({
          where: { id: row.id },
          data: { resultSnapshot: unreadable },
        });
        await verify("unreadable source stays null");
        const broken = JSON.parse(JSON.stringify(original));
        broken.result.matches = [{ project: null }];
        await client.comparisonRun.update({
          where: { id: row.id },
          data: { resultSnapshot: broken },
        });
        await verify("one malformed job stays isolated");
        const oldRepository = new PrismaHomeDeskRepository(getFirmPrismaClient(context));
        vi.spyOn(oldRepository, "listComparedProjectIds").mockRejectedValue(Error("READ_FAILED"));
        const batchRepository = new PrismaHomeComparisonBatchRepository(
          getFirmPrismaClient(context),
        );
        vi.spyOn(batchRepository, "load").mockRejectedValue(Error("READ_FAILED"));
        const failed = new GetHomeDesk(
          new PrismaHomeDeskRepository(getFirmPrismaClient(context)),
          createComparisonServices().getHomeComparison,
          undefined,
          undefined,
          undefined,
          { run: runFirmReads },
          new GetHomeComparisons(batchRepository),
        );
        await verify(
          "whole read failure keeps the rest of Home",
          scalarHome(oldRepository),
          failed,
        );
      } finally {
        await client.comparisonRun.update({
          where: { id: row.id },
          data: { resultSnapshot: original },
        });
      }
    },
  );
});
