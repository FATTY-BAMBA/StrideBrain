import type { Prisma } from "../../.generated/prisma/client";
import * as firmClient from "@/lib/server/prisma";
import { AssistantReadTools } from "@/modules/assistant/application/read-tools";
import { readUnits } from "@/lib/server/read-unit-scope";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { resetWorkerDatabase } from "../database/worker";
import { jobContext } from "../projects/job-fixture";
import { getPrismaClient } from "../database/owner-prisma";
import { roleBundle } from "@/modules/runtime-context/capabilities";
import { assistantSteps } from "@/lib/server/assistant-steps";
import { getFirmPrismaClient } from "@/lib/server/prisma";
import { PrismaAssistantRepository } from "@/repositories/prisma/prisma-assistant-repository";
import { assistantConfig } from "@/modules/assistant/infrastructure/config";
import { createAssistantServices } from "@/lib/server/assistant-services";
const suite = process.env.DATABASE_URL ? describe : describe.skip;
const actor = () =>
  jobContext({
    role: "ORGANIZATION_ADMIN",
    capabilities: roleBundle("ORGANIZATION_ADMIN"),
    membershipId: "membership_horizon_admin",
    userId: "person_horizon_admin",
  });
suite("assistant authority belongs to one transaction step", () => {
  beforeEach(() => resetWorkerDatabase());
  it.each([
    ["get_quote_status", 20000],
    ["get_comparison_category_price_ranges", 15000],
  ] as const)(
    "%s recovers from serialization with fresh authority and retains its timeout",
    async (name, timeout) => {
      const c = actor();
      const call = { name, arguments: { projectKey: "PRJ-XINYI-026" } };
      const expected = await createAssistantServices(c).tools.execute(c, call);
      const db = getFirmPrismaClient(c);
      const failure = Object.assign(new Error("serialization"), { code: "P2034" });
      let failures = 1;
      const memberChecks: number[] = [];
      const transactions = vi.fn(
        async (
          work: (tx: Prisma.TransactionClient) => Promise<unknown>,
          options: { isolationLevel: "Serializable"; timeout: number },
        ) => {
          const index = memberChecks.push(0) - 1;
          return db.$transaction(async (tx) => {
            const membership = new Proxy(tx.membership, {
              get(target, key) {
                if (key === "findFirst")
                  return (...args: Parameters<typeof target.findFirst>) => {
                    memberChecks[index] = memberChecks[index]! + 1;
                    return target.findFirst(...args);
                  };
                return Reflect.get(target, key);
              },
            });
            const attempt = new Proxy(tx, {
              get(target, key) {
                return key === "membership" ? membership : Reflect.get(target, key);
              },
            });
            const result = await work(attempt);
            if (failures-- > 0) throw failure;
            return result;
          }, options);
        },
      );
      const proxy = new Proxy(db, {
        get(target, key) {
          return key === "$transaction" ? transactions : Reflect.get(target, key);
        },
      });
      const mock = vi.spyOn(firmClient, "getFirmPrismaClient").mockReturnValue(proxy);
      try {
        const service = createAssistantServices(c);
        expect(await service.tools.execute(c, call)).toEqual(expected);
        expect(memberChecks).toEqual([1, 1]);
        expect(transactions).toHaveBeenLastCalledWith(expect.any(Function), {
          isolationLevel: "Serializable",
          timeout,
        });
        memberChecks.length = 0;
        transactions.mockClear();
        failures = 3;
        await expect(service.tools.execute(c, call)).rejects.toBe(failure);
        expect(memberChecks).toEqual([1, 1, 1]);
        expect(transactions).toHaveBeenCalledTimes(3);
      } finally {
        mock.mockRestore();
      }
    },
  );
  it("checks fresh authority at the next read and tool step; never reuses a preceding step's rows", async () => {
    const c = actor(),
      steps = assistantSteps(getFirmPrismaClient(c), c);
    const repo = new PrismaAssistantRepository(steps.database, undefined, steps.current);
    let first: unknown;
    await steps.boundaries.read(c, async () => {
      first = steps.current()!.reads;
      expect(await repo.enabled(c)).toBe(true);
      expect(await repo.jobPolicy(c, "PRJ-XINYI-026")).not.toBeNull();
      expect(await repo.jobPolicy(c, "PRJ-XINYI-026")).not.toBeNull();
    });
    expect(steps.current()).toBeUndefined();
    await getPrismaClient().membership.update({
      where: { id: c.membershipId },
      data: { active: false },
    });
    await steps.boundaries.read(c, async () => {
      expect(steps.current()!.reads).not.toBe(first);
      expect(await repo.enabled(c)).toBe(false);
      expect(await repo.jobPolicy(c, "PRJ-XINYI-026")).toBeNull();
    });
    expect(
      await createAssistantServices(c).tools.execute(c, {
        name: "get_quote_status",
        arguments: { projectKey: "PRJ-XINYI-026" },
      }),
    ).toEqual({ status: "UNAVAILABLE", sources: [] });
  });
  it("a revoked assignment and a missing job take the same tool reads and result", async () => {
    const c = jobContext({ assignedProjectIds: new Set(["prj_xinyi_026"]) });
    const service = createAssistantServices(c);
    expect(
      (
        await service.tools.execute(c, {
          name: "get_quote_status",
          arguments: { projectKey: "PRJ-XINYI-026" },
        })
      ).status,
    ).toBe("OK");
    await getPrismaClient().projectAssignment.deleteMany({
      where: { membershipId: c.membershipId, projectId: "prj_xinyi_026" },
    });
    expect(await getPrismaClient().project.count({ where: { id: "prj_xinyi_026" } })).toBe(1);
    expect(
      await service.tools.execute(c, {
        name: "get_quote_status",
        arguments: { projectKey: "PRJ-XINYI-026" },
      }),
    ).toEqual({ status: "UNAVAILABLE", sources: [] });
    const steps = assistantSteps(getFirmPrismaClient(c), c);
    const repo = new PrismaAssistantRepository(steps.database, undefined, steps.current);
    for (const key of ["PRJ-XINYI-026", "MISSING-90"]) {
      await steps.tool(c, "Serializable", async () => {
        const tx = readUnits.getStore()!.tx;
        const project = vi.spyOn(tx.project, "findFirst");
        const quote = vi.fn();
        try {
          const tools = new AssistantReadTools({ quote: { execute: quote } } as never, repo);
          expect(
            await tools.execute(c, { name: "get_quote_status", arguments: { projectKey: key } }),
          ).toEqual({ status: "UNAVAILABLE", sources: [] });
          // Both take the step's one member read, then this one project read;
          // neither enters a quote reader or opens another transaction.
          expect(project).toHaveBeenCalledTimes(1);
          expect(quote).toHaveBeenCalledTimes(0);
        } finally {
          project.mockRestore();
        }
      });
    }
  });
  it("retains firm, read-only and isolation guards inside explicit quote/history tools", async () => {
    const c = actor(),
      db = getFirmPrismaClient(c),
      steps = assistantSteps(db, c);
    await steps.tool(c, "Serializable", async () => {
      const [state] = await db.$queryRaw<
        { firm: string; readonly: string; isolation: string; restricted: boolean }[]
      >`
        SELECT current_setting('stridebrain.organization_id') AS firm, current_setting('transaction_read_only') AS readonly,
          current_setting('transaction_isolation') AS isolation,
          (NOT rolsuper AND NOT rolbypassrls) AS restricted FROM pg_roles WHERE rolname=current_user`;
      expect(state).toEqual({
        firm: c.organizationId,
        readonly: "on",
        isolation: "serializable",
        restricted: true,
      });
    });
    await expect(
      steps.tool(c, "Serializable", async () => {
        await db.$transaction((tx) => tx.project.count());
      }),
    ).rejects.toThrow("TRANSACTION_IN_READ_UNIT");
    await expect(
      steps.tool(c, "RepeatableRead", async () => {
        await db.project.updateMany({ data: { nameEn: "forbidden" } });
      }),
    ).rejects.toThrow();
  });
  it("reservation shares the locked in-transaction authority and preserves the concurrent call cap", async () => {
    const c = actor(),
      steps = assistantSteps(getFirmPrismaClient(c), c);
    const repo = new PrismaAssistantRepository(steps.database, undefined, steps.current);
    const config = { ...assistantConfig({}), enabled: true, dailyCalls: 1 };
    const reserve = () =>
      steps.boundaries.reserve(c, async () => {
        expect(await repo.enabled(c)).toBe(true);
        expect(await repo.enabled(c)).toBe(true);
        return repo.reserveCall(c, config, new Date(), { toolNames: [], sourceIds: [] });
      });
    const results = await Promise.all([reserve(), reserve()]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(
      await getPrismaClient().assistantUsage.count({ where: { requestId: c.requestId } }),
    ).toBe(1);
    await getPrismaClient().organization.update({
      where: { id: c.organizationId },
      data: { assistantEnabled: false },
    });
    await steps.boundaries.reserve(c, async () => {
      expect(await repo.enabled(c)).toBe(false);
      expect(
        await repo.reserveCall(c, config, new Date(), { toolNames: [], sourceIds: [] }),
      ).toBeNull();
    });
    expect(steps.current()).toBeUndefined();
  });
});
