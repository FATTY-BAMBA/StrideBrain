import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { Client } from "pg";
import { assistantDatabase } from "../assistant/database-fixture";
import { getPrismaClient } from "../database/owner-prisma";
import { createPagedProjectListService } from "@/lib/server/project-list-services";
import { createHomeDeskService } from "@/lib/server/home-desk-services";
import { getFirmPrismaClient, runFirmReads } from "@/lib/server/prisma";
import { PrismaPagedProjectsRepository } from "@/repositories/prisma/prisma-paged-projects-repository";
import { PrismaHomeDeskRepository } from "@/repositories/prisma/prisma-home-desk-repository";
import { GetProjectList } from "@/modules/projects/application/get-project-list";
import {
  decisionsFromSources,
  decisionPriority,
} from "@/modules/home-desk/application/decision-sources";
import { projectListQuery } from "@/modules/projects/domain/project-list-query";
const suite = process.env.DATABASE_URL ? describe : describe.skip;
suite("paged Projects through firm-bound reads", () => {
  let db: Awaited<ReturnType<typeof assistantDatabase>>;
  beforeAll(async () => {
    db = await assistantDatabase();
  });
  afterAll(async () => {
    await db?.close();
  });
  it.each(["membership_horizon_admin", "membership_horizon_mei", "membership_horizon_viewer"])(
    "matches Home counts and shared decisions for %s",
    async (membership) => {
      const context = await db.actor(membership);
      const list = await createPagedProjectListService(context).execute(
        context,
        projectListQuery({}),
      );
      const home = await createHomeDeskService(context, false).execute(context);
      if (list.kind !== "AVAILABLE" || home.kind !== "AVAILABLE") throw Error("required");
      expect(list.counts).toEqual(home.stageCounts);
      const repo = new PrismaHomeDeskRepository(getFirmPrismaClient(context));
      const records = (await repo.listReadableProjects(context)).filter((row) =>
        list.projects.some((p) => p.businessKey === row.businessKey),
      );
      const expected = decisionsFromSources(
        context,
        records,
        await repo.listDecisionSources(
          context,
          records.map((row) => row.id),
          new Date(),
        ),
        new Date(),
      ).sort(
        (a, b) => decisionPriority[a.kind] - decisionPriority[b.kind] || a.key.localeCompare(b.key),
      );
      expect(list.projects.map((row) => row.nextStep)).toEqual(
        list.projects.map(
          (row) => expected.find((item) => item.project.businessKey === row.businessKey) ?? null,
        ),
      );
      expect(JSON.stringify(list)).not.toMatch(
        /amountBeforeTax|totalAmount|variancePercent|unitRate/,
      );
      if (!context.capabilities.has("client:read"))
        expect(list.projects.every((row) => row.clientName === null)).toBe(true);
    },
  );
  it("unauthorized name and reference searches have the same empty results and read count", async () => {
    const context = await db.actor("membership_horizon_mei");
    const hidden = await getPrismaClient().project.findFirstOrThrow({
      where: {
        organizationId: context.organizationId,
        id: { notIn: [...context.assignedProjectIds!] },
      },
    });
    const measure = async (search: string) => {
      const spy = vi.spyOn(Client.prototype, "query");
      try {
        const result = await createPagedProjectListService(context).execute(
          context,
          projectListQuery({ search }),
        );
        if (result.kind !== "AVAILABLE") throw Error(result.kind);
        return { projects: result.projects, matched: result.matched, calls: spy.mock.calls.length };
      } finally {
        spy.mockRestore();
      }
    };
    const missing = await measure("does not exist at all");
    expect(await measure(hidden.businessKey)).toEqual(missing);
    expect(await measure(hidden.nameEn)).toEqual(missing);
  });
  it("treats percent, underscore and backslash literally and searches both languages without case", async () => {
    const context = await db.actor();
    const service = createPagedProjectListService(context);
    for (const search of ["%", "_", "\\"]) {
      const result = await service.execute(context, projectListQuery({ search }));
      expect(result).toMatchObject({ kind: "AVAILABLE", projects: [], matched: 0 });
    }
    for (const search of ["prj-xinyi-026", "XINYI", "信義"]) {
      const result = await service.execute(context, projectListQuery({ search, group: "closed" }));
      expect(
        result.kind === "AVAILABLE" &&
          result.projects.some((row) => row.businessKey === "PRJ-XINYI-026"),
      ).toBe(true);
    }
  });
  it("keeps committed rows after an actual failed SQL statement without retry or a leaked barrier error", async () => {
    const context = await db.actor();
    const database = getFirmPrismaClient(context);
    const repository = new PrismaPagedProjectsRepository(database);
    const read = vi.spyOn(repository, "readPage");
    const failed = vi.fn(async () => {
      await database.$queryRawUnsafe("SELECT * FROM sb092_missing_relation").catch(() => null);
      return [];
    });
    const service = new GetProjectList(
      repository,
      { listDecisionSources: failed },
      { run: runFirmReads },
    );
    const result = await service.execute(context, projectListQuery({}));
    expect(result).toMatchObject({ kind: "AVAILABLE", nextStepsUnavailable: true });
    if (result.kind !== "AVAILABLE") throw Error(result.kind);
    expect(result.projects.length).toBeGreaterThan(0);
    expect(result.projects.every((row) => row.nextStep === null)).toBe(true);
    expect(read).toHaveBeenCalledTimes(1);
    expect(failed).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(result)).not.toContain("READ_UNIT_FAILED");
  });
  it("uses the same reads at 5 and 60 jobs and orders before fetching only one page", async () => {
    const context = await db.actor();
    const owner = getPrismaClient();
    const template = await owner.project.findFirstOrThrow({
      where: { organizationId: context.organizationId, stage: "DESIGN" },
    });
    await owner.project.updateMany({
      where: { organizationId: context.organizationId },
      data: { deletedAt: new Date() },
    });
    const add = async (start: number, end: number) =>
      owner.project.createMany({
        data: Array.from({ length: end - start }, (_, i) => ({
          ...template,
          id: `sb092-${start + i}`,
          businessKey: `SB092-${String(start + i).padStart(3, "0")}`,
          nameEn: `Paged ${start + i}`,
          nameZhTw: `分頁${start + i}`,
          deletedAt: null,
        })),
      });
    await add(0, 5);
    const measure = async () => {
      const spy = vi.spyOn(Client.prototype, "query");
      try {
        const result = await createPagedProjectListService(context).execute(
          context,
          projectListQuery({}),
        );
        return { result, count: spy.mock.calls.length };
      } finally {
        spy.mockRestore();
      }
    };
    const five = await measure();
    await add(5, 60);
    // Saved drafts rank before the no-quote rows, even beyond the reference page boundary.
    await owner.quote.create({
      data: {
        id: "sb092-quote",
        organizationId: context.organizationId,
        businessKey: "SB092-QUOTE",
        projectId: "sb092-59",
        versions: {
          create: {
            id: "sb092-version",
            organizationId: context.organizationId,
            versionNumber: 1,
            status: "DRAFT",
            authorityState: "OBSERVED",
            amountBeforeTax: "0",
            taxAmount: "0",
            totalAmount: "0",
          },
        },
      },
    });
    const sixty = await measure();
    expect(sixty.count).toBe(five.count);
    expect(sixty.result).toMatchObject({ kind: "AVAILABLE", total: 60, hasMore: true });
    if (sixty.result.kind !== "AVAILABLE") throw Error(sixty.result.kind);
    expect(sixty.result.projects).toHaveLength(50);
    expect(sixty.result.projects[0]?.businessKey).toBe("SB092-059");
    expect(sixty.result.projects[0]?.nextStep?.kind).toBe("ISSUE_QUOTE");
    const second = await createPagedProjectListService(context).execute(
      context,
      projectListQuery({ page: "2" }),
    );
    expect(second.kind === "AVAILABLE" && second.projects.length).toBe(10);
    expect(second.kind === "AVAILABLE" && second.hasMore).toBe(false);
  });
});
