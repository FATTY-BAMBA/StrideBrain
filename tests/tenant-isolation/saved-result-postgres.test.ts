import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { assistantDatabase } from "../assistant/database-fixture";
import { createComparisonServices } from "@/lib/server/comparison-services";
const test = process.env.DATABASE_URL ? it : it.skip;
test("the author reopens saved results; narrower assignments or commercial access cannot", async () => {
  const fixture = await assistantDatabase();
  try {
    const owner = await fixture.actor("membership_horizon_admin");
    await fixture.sql.query(
      `UPDATE "Project" SET "dataClassification"='TENANT_PRIVATE' WHERE "organizationId"='org_horizon' AND status IN ('COMPLETED','CLOSED','ARCHIVED')`,
    );
    const services = createComparisonServices(owner);
    const run = await services.runComparison.execute(owner, "PRJ-XINYI-026");
    if (run.kind !== "COMPLETE") throw new Error("COMPARISON_REQUIRED");
    const id = run.result.run.id;
    expect((await services.getComparison.execute(owner, id)).kind).toBe("COMPLETE");
    const narrow = {
      ...owner,
      role: "PROJECT_MANAGER_ESTIMATOR" as const,
      assignedProjectIds: new Set(["prj_xinyi_026"]),
      projectAssignments: new Map(),
    };
    expect(await services.getComparison.execute(narrow, id)).toEqual(
      await services.getComparison.execute(narrow, "missing-run"),
    );
    const economics = await services.runEconomics.execute(owner, id);
    if (!("result" in economics)) throw new Error("ECONOMICS_REQUIRED");
    const econId = economics.result.run.id;
    expect(await services.getEconomics.execute(owner, econId)).not.toBeNull();
    const noActual = {
      ...owner,
      capabilities: new Set([...owner.capabilities].filter((c) => c !== "commercial:actual-read")),
    };
    expect(await services.getEconomics.execute(noActual, econId)).toEqual(
      await services.getEconomics.execute(noActual, "missing-economics"),
    );
    expect(await services.getHomeComparison.execute(narrow, "PRJ-XINYI-026")).toBeNull();
  } finally {
    await fixture.close();
  }
});
