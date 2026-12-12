import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { assistantDatabase } from "../assistant/database-fixture";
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
  it("hides foreign, missing and unassigned jobs", async () => {
    const owner = await db.actor();
    expect(await readProjectHeader(owner, "CG-ORDER-001")).toBeNull();
    expect(await readProjectHeader(owner, "NOT-A-JOB")).toBeNull();
    const manager = await db.actor("membership_horizon_mei");
    expect(await readProjectHeader(manager, "PRJ-ACTIVE-004")).toBeNull();
  });
});
