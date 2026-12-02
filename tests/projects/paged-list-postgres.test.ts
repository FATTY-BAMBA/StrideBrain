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
import { stageGroups, inStageGroup } from "@/modules/projects/domain/stage-groups";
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
      for (const group of stageGroups) {
        const priorities = list.projects
          .filter((row) => inStageGroup(row.stage, group.key))
          .map((row) => (row.nextStep ? decisionPriority[row.nextStep.kind] : 99));
        expect(priorities).toEqual([...priorities].sort((a, b) => a - b));
      }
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

  it("preserves calendar closing dates in both languages for a firm west of UTC", async () => {
    const context = await db.actor();
    const owner = getPrismaClient();
    const firm = await owner.organization.findUniqueOrThrow({
      where: { id: context.organizationId },
    });
    const closed = await owner.project.findFirstOrThrow({
      where: { organizationId: context.organizationId, completedAt: new Date("2026-02-10") },
    });
    try {
      await owner.organization.update({
        where: { id: context.organizationId },
        data: { timezone: "America/Los_Angeles" },
      });
      for (const locale of ["en", "zh-TW"] as const) {
        const actor = { ...context, locale };
        const result = await createPagedProjectListService(actor).execute(
          actor,
          projectListQuery({ group: "closed" }),
        );
        if (result.kind !== "AVAILABLE") throw Error(result.kind);
        expect(
          result.projects.find((row) => row.businessKey === closed.businessKey)?.completedAt,
        ).toBe("2026-02-10");
        expect(result).not.toHaveProperty("timezone");
      }
    } finally {
      await owner.organization.update({
        where: { id: context.organizationId },
        data: { timezone: firm.timezone },
      });
    }
  });
  it("orders displayed steps for all sample roles, including an issued quote with a newer draft", async () => {
    const owner = getPrismaClient();
    const admin = await db.actor();
    const template = await owner.project.findFirstOrThrow({
      where: { organizationId: admin.organizationId, stage: "DESIGN" },
    });
    const cases = ["nothing", "revision", "awaiting", "unquoted"];
    const memberships = [
      "membership_horizon_admin",
      "membership_horizon_mei",
      "membership_horizon_viewer",
    ];
    for (const [index, name] of cases.entries()) {
      const id = `sb092-order-${name}`;
      await owner.project.create({
        data: {
          ...template,
          id,
          businessKey: `SB092-ORDER-${index}`,
          stage: "QUOTE_REVIEW",
          deletedAt: null,
        },
      });
      await owner.projectAssignment.createMany({
        data: memberships.map((membershipId) => ({
          id: `${id}-${membershipId}`,
          organizationId: admin.organizationId,
          projectId: id,
          membershipId,
        })),
      });
      if (name === "unquoted") continue;
      await owner.quote.create({
        data: { id, organizationId: admin.organizationId, projectId: id, businessKey: id },
      });
      const base = {
        organizationId: admin.organizationId,
        quoteId: id,
        amountBeforeTax: "0",
        taxAmount: "0",
        totalAmount: "0",
      };
      if (name === "nothing") {
        await owner.quoteVersion.create({
          data: {
            ...base,
            id: `${id}-1`,
            versionNumber: 1,
            status: "INTERNAL_REVIEW",
            authorityState: "OBSERVED",
          },
        });
      } else {
        await owner.quoteVersion.create({
          data: {
            ...base,
            id: `${id}-1`,
            versionNumber: 1,
            status: "ISSUED",
            authorityState: "APPROVED_COMMERCIAL",
            createdAt: new Date("2026-02-01"),
            issuedAt: new Date("2026-02-01"),
            approvedAt: new Date("2026-02-01"),
            issuedByMembershipId: "membership_horizon_admin",
            documentNumber: id,
            validUntil: new Date("2026-03-01"),
            documentSnapshot: {},
          },
        });
        if (name === "revision")
          await owner.quoteVersion.create({
            data: {
              ...base,
              id: `${id}-2`,
              versionNumber: 2,
              status: "DRAFT",
              authorityState: "OBSERVED",
              createdAt: new Date("2026-02-02"),
            },
          });
      }
    }
    try {
      for (const membership of memberships) {
        const context = await db.actor(membership);
        const result = await createPagedProjectListService(context).execute(
          context,
          projectListQuery({}),
        );
        if (result.kind !== "AVAILABLE") throw Error(result.kind);
        for (const group of stageGroups) {
          const priorities = result.projects
            .filter((row) => inStageGroup(row.stage, group.key))
            .map((row) => (row.nextStep ? decisionPriority[row.nextStep.kind] : 99));
          expect(priorities).toEqual([...priorities].sort((a, b) => a - b));
        }
        const rows = result.projects.filter((row) => row.businessKey.startsWith("SB092-ORDER-"));
        expect(rows).toHaveLength(4);
        const revision = rows.find((row) => row.businessKey === "SB092-ORDER-1")!;
        if (context.capabilities.has("quote:issue")) {
          expect(revision.nextStep?.kind).toBe("ISSUE_QUOTE");
          expect(rows.map((row) => row.businessKey)).toEqual([
            "SB092-ORDER-1",
            "SB092-ORDER-2",
            "SB092-ORDER-3",
            "SB092-ORDER-0",
          ]);
        } else if (context.capabilities.has("quote:read")) {
          expect(revision.nextStep?.kind).toBe("AWAITING_CLIENT");
          expect(rows.map((row) => row.businessKey)).toEqual([
            "SB092-ORDER-1",
            "SB092-ORDER-2",
            "SB092-ORDER-3",
            "SB092-ORDER-0",
          ]);
        } else {
          expect(rows.every((row) => row.nextStep === null)).toBe(true);
          expect(rows.map((row) => row.businessKey)).toEqual([
            "SB092-ORDER-0",
            "SB092-ORDER-1",
            "SB092-ORDER-2",
            "SB092-ORDER-3",
          ]);
        }
      }
    } finally {
      await owner.project.updateMany({
        where: { id: { in: cases.map((name) => `sb092-order-${name}`) } },
        data: { deletedAt: new Date() },
      });
    }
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
