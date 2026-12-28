import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { assistantDatabase } from "../assistant/database-fixture";
import { priceJob, priceItem, issuedPrice } from "../price-list/fixtures";
import { PrismaHomeDeskRepository } from "@/repositories/prisma/prisma-home-desk-repository";
import { getFirmPrismaClient, runFirmReads } from "@/lib/server/prisma";
import {
  decisionsFromSources,
  decisionPriority,
} from "@/modules/home-desk/application/decision-sources";
import { readProjectHeader } from "@/lib/server/project-header-service";
import { createProjectWorkspaceService } from "@/lib/server/project-workspace-services";
const suite =
  process.env.DATABASE_URL || process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL
    ? describe
    : describe.skip;
let db: Awaited<ReturnType<typeof assistantDatabase>>;
beforeAll(async () => {
  if (process.env.DATABASE_URL || process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL)
    db = await assistantDatabase();
}, 30000);
afterAll(async () => {
  await db?.close();
});
suite("record header metadata matches Overview with the same access", () => {
  it.each([
    ["membership_horizon_admin", "PRJ-XINYI-026"],
    ["membership_horizon_mei", "PRJ-XINYI-026"],
    ["membership_horizon_finance", "PRJ-XINYI-026"],
    ["membership_horizon_viewer", "PRJ-XINYI-026"],
    ["membership_chengguang_owner", "CG-ORDER-001"],
  ])("%s / %s", async (member, key) => {
    const c = await db.actor(member),
      header = await readProjectHeader(c, key),
      overview = await createProjectWorkspaceService(c, false).execute(c, key);
    expect(overview.kind).toBe("AVAILABLE");
    if (overview.kind !== "AVAILABLE") throw Error("fixture unavailable");
    expect(header).not.toBeNull();
    expect(header?.state).toBe(overview.workspace.state);
    expect(header?.nameEn).toBe(overview.workspace.project.name.en);
    expect(header?.nameZhTw).toBe(overview.workspace.project.name.zhTw);
    expect(header?.stage).toBe(overview.workspace.project.stage);
    expect(JSON.stringify(header)).not.toMatch(
      /amountBeforeTax|totalDirectCost|unitPrice|snapshotBody/,
    );
    if (member === "membership_horizon_viewer") {
      expect(header?.quote).toBeNull();
      expect(header?.forecast).toBeNull();
      expect(header?.actual).toBeNull();
    }
  });
  it("matches list priorities for the print orders and includes the delivery date without another read", async () => {
    const c = await db.actor("membership_chengguang_owner");
    const repo = new PrismaHomeDeskRepository(getFirmPrismaClient(c));
    const decisions = await runFirmReads(c, async () => {
      const rows = await repo.listReadableProjects(c);
      const now = new Date();
      const sources = await repo.listDecisionSources(
        c,
        rows.map((r) => r.id),
        now,
      );
      return decisionsFromSources(c, rows, sources, now).sort(
        (a, b) => decisionPriority[a.kind] - decisionPriority[b.kind] || a.key.localeCompare(b.key),
      );
    });
    for (let n = 1; n <= 7; n++) {
      const key = "CG-ORDER-00" + n;
      const result = await createProjectWorkspaceService(c, "overview").execute(c, key);
      if (result.kind !== "AVAILABLE") throw Error("Order unavailable");
      expect(result.nextStep ?? null).toEqual(
        decisions.find((d) => d.project.businessKey === key) ?? null,
      );
      expect((await readProjectHeader(c, key))?.deliveryDate).toBe("2026-12-1" + n);
    }
  });
  it("returns neither status nor money for the Viewer and nothing for another company", async () => {
    const viewer = await db.actor("membership_horizon_viewer");
    const service = createProjectWorkspaceService(viewer, "overview");
    const result = await service.execute(viewer, "PRJ-XINYI-026");
    if (result.kind !== "AVAILABLE") throw Error("Job unavailable");
    expect(result.workspace.commercial).not.toHaveProperty("quoteStatus");
    expect(result.workspace.commercial.activeQuote.state).toBe("RESTRICTED");
    expect(result.nextStep).toBeNull();
    expect((await service.execute(viewer, "CG-ORDER-001")).kind).toBe("UNAVAILABLE");
  });
  it("selects the issued quote and its acceptance step", async () => {
    const c = await db.actor();
    const job = await priceJob(c);
    const issued = await issuedPrice(c, job, [priceItem()]);
    const result = await createProjectWorkspaceService(c, "overview").execute(c, job.projectKey);
    expect(result).toMatchObject({
      kind: "AVAILABLE",
      nextStep: { kind: "AWAITING_CLIENT", canAccept: true, documentNumber: issued.documentNumber },
      workspace: {
        commercial: {
          quoteStatus: "ISSUED",
          activeQuote: { state: "VALUE", money: { amount: "3500" } },
        },
      },
    });
  });
  it("hides foreign, missing and unassigned jobs", async () => {
    const owner = await db.actor();
    expect(await readProjectHeader(owner, "CG-ORDER-001")).toBeNull();
    expect(await readProjectHeader(owner, "NOT-A-JOB")).toBeNull();
    const manager = await db.actor("membership_horizon_mei");
    expect(await readProjectHeader(manager, "PRJ-ACTIVE-004")).toBeNull();
  });
});
