import { createRequestReads } from "@/lib/server/request-reads";
import { PrismaQuoteDraftRepository } from "@/repositories/prisma/prisma-quote-draft-repository";
import { PrismaQuoteIssueRepository } from "@/repositories/prisma/prisma-quote-issue-repository";
import { getPrismaClient } from "../database/owner-prisma";
import type { RequestReads } from "@/repositories/ports/request-reads";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetWorkerDatabase } from "../database/worker";
import { jobContext } from "../projects/job-fixture";
import { roleBundle } from "@/modules/runtime-context/capabilities";
import { getFirmPrismaClient, runFirmReads } from "@/lib/server/prisma";
import { PrismaFirmListsRepository } from "@/repositories/prisma/prisma-firm-lists-repository";
import { PrismaProjectWorkspaceRepository } from "@/repositories/prisma/prisma-project-workspace-repository";
import { projectWorkspaceDatabase } from "@/repositories/prisma/project-workspace-database";
vi.mock("server-only", () => ({}));
const suite = process.env.DATABASE_URL ? describe : describe.skip;
suite("request projections preserve existing data and firm barriers", () => {
  beforeEach(() => resetWorkerDatabase());
  it("one catalog statement preserves every value, order and the revision", async () => {
    const context = jobContext({
      role: "ORGANIZATION_ADMIN",
      capabilities: roleBundle("ORGANIZATION_ADMIN"),
      membershipId: "membership_horizon_admin",
      userId: "person_horizon_admin",
    });
    const repository = new PrismaFirmListsRepository(getFirmPrismaClient(context));
    const old = await runFirmReads(context, () => repository.read(context));
    const joined = await runFirmReads(context, () =>
      repository.read(context, { id: context.organizationId, areaDisplayUnit: "m2" }),
    );
    expect(joined).toEqual(old);
    expect(joined?.revision).toBe(old?.revision);
  });
  it("quote readers share records but writing transactions and a new request reload them", async () => {
    const context = jobContext({
      role: "ORGANIZATION_ADMIN",
      capabilities: roleBundle("ORGANIZATION_ADMIN"),
      membershipId: "membership_horizon_admin",
      userId: "person_horizon_admin",
    });
    function scope(): RequestReads {
      const values = new Map<string, Promise<unknown>>();
      return {
        owns: (c) => c === context,
        read<T>(key: string, load: () => Promise<T>) {
          if (!values.has(key)) values.set(key, load());
          return values.get(key) as Promise<T>;
        },
      };
    }
    const reads = scope(),
      db = getFirmPrismaClient(context);
    const draft = new PrismaQuoteDraftRepository(db, true, reads),
      issue = new PrismaQuoteIssueRepository(db, true, reads);
    const first = await draft.transaction(async (session) => {
      const job = await session.getJob(context, "PRJ-XINYI-026");
      return { job, saved: await session.getSaved(context, job!) };
    });
    const second = await issue.transaction(async (session) => {
      const job = await session.getJob(context, "PRJ-XINYI-026");
      return { job, saved: await session.getSaved(context, job!) };
    });
    expect(first.job).not.toBeNull();
    expect(second.job).toBe(first.job);
    expect(second.saved).toBe(first.saved);
    await getPrismaClient().project.update({
      where: { id: first.job!.id },
      data: { areaQuantity: "641" },
    });
    const writer = new PrismaQuoteDraftRepository(db);
    expect((await writer.transaction((s) => s.getJob(context, "PRJ-XINYI-026")))?.area).toBe(
      "641.000",
    );
    const fresh = new PrismaQuoteDraftRepository(db, true, scope());
    expect((await fresh.transaction((s) => s.getJob(context, "PRJ-XINYI-026")))?.area).toBe(
      "641.000",
    );
    expect(first.job?.area).toBe("640.000");
  });
  it.each([PrismaQuoteDraftRepository, PrismaQuoteIssueRepository])(
    "%s retries a failure inside a shared project read",
    async (Repository) => {
      const context = jobContext({
        role: "ORGANIZATION_ADMIN",
        capabilities: roleBundle("ORGANIZATION_ADMIN"),
        membershipId: "membership_horizon_admin",
        userId: "person_horizon_admin",
      });
      const reads = createRequestReads(context);
      const read = reads.read.bind(reads);
      let projectLoads = 0;
      reads.read = (key, load) =>
        read(key, async () => {
          if (key.startsWith("quote-project:") && ++projectLoads === 1)
            throw Object.assign(new Error("serialization"), { code: "P2034" });
          return load();
        });
      const reader = new Repository(getFirmPrismaClient(context), true, reads);
      let attempts = 0;
      const job = await reader.transaction((session) => {
        attempts++;
        return session.getJob(context, "PRJ-XINYI-026");
      });
      expect(job?.id).toBe("prj_xinyi_026");
      expect(attempts).toBe(2);
      expect(projectLoads).toBe(2);
    },
  );
  it("the joined workspace projection equals the prior projection for every readable job", async () => {
    const context = jobContext();
    const db = getFirmPrismaClient(context);
    const old = new PrismaProjectWorkspaceRepository(db as never);
    const joined = new PrismaProjectWorkspaceRepository(projectWorkspaceDatabase(db));
    await runFirmReads(context, async () => {
      const projects = await db.project.findMany({
        where: { organizationId: context.organizationId, deletedAt: null },
        select: { id: true },
      });
      for (const p of projects)
        expect(await joined.getProjectContext(context.organizationId, p.id)).toEqual(
          await old.getProjectContext(context.organizationId, p.id),
        );
      expect(await joined.getProjectContext("org_northern", "prj_xinyi_026")).toBeNull();
      expect(await joined.getProjectContext(context.organizationId, "missing")).toBeNull();
    });
  });
});
