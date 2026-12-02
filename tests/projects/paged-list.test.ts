import { describe, expect, it, vi } from "vitest";
import { GetProjectList } from "@/modules/projects/application/get-project-list";
import {
  projectListQuery,
  literalSearchPattern,
} from "@/modules/projects/domain/project-list-query";
import { roleBundle } from "@/modules/runtime-context/capabilities";
import { jobContext } from "./job-fixture";
const context = jobContext({
  role: "ORGANIZATION_ADMIN",
  capabilities: roleBundle("ORGANIZATION_ADMIN"),
});
function setup(stage: "DISCOVERY" | "COMPLETE" = "DISCOVERY") {
  const row = {
    id: "job",
    organizationId: context.organizationId,
    businessKey: "J-001",
    nameEn: "Job",
    nameZhTw: "專案",
    stage,
    status: "ACTIVE",
    clientName: "Client",
    completedAt: null,
  };
  const repository = {
    readPage: vi.fn().mockResolvedValue({
      rows: [row],
      counts: [{ stage, count: 1, matched: 1 }],
      timezone: "Asia/Taipei",
    }),
  };
  const decisions = { listDecisionSources: vi.fn().mockResolvedValue([]) };
  const events: string[] = [];
  const units = {
    run: async <T>(_context: typeof context, read: () => Promise<T>) => {
      events.push("begin");
      const result = await read();
      events.push("commit");
      return result;
    },
  };
  return {
    row,
    repository,
    decisions,
    events,
    service: new GetProjectList(repository, decisions, units),
  };
}
describe("paged job list", () => {
  it("validates only bounded page, group and literal search", () => {
    expect(
      projectListQuery({
        search: "  Needle  ",
        group: "closed",
        page: "2",
        organizationId: "other",
      }),
    ).toEqual({ search: "Needle", page: 2, invalidGroup: false });
    expect(projectListQuery({ search: " ", group: "unknown", page: "1e3" })).toEqual({
      search: "",
      page: 1,
      invalidGroup: true,
    });
    expect(projectListQuery({ search: "a".repeat(101) }).search).toHaveLength(100);
    expect(literalSearchPattern("%_\\")).toBe("%\\%\\_\\\\%");
  });
  it("commits list before decision reads and retains it on failure without retry", async () => {
    const f = setup();
    f.decisions.listDecisionSources.mockImplementation(async () => {
      expect(f.events).toEqual(["begin", "commit", "begin"]);
      throw Error("READ_UNIT_FAILED");
    });
    const result = await f.service.execute(context, projectListQuery({}));
    expect(result).toMatchObject({
      kind: "AVAILABLE",
      nextStepsUnavailable: true,
      projects: [{ businessKey: "J-001", nextStep: null }],
    });
    expect(f.repository.readPage).toHaveBeenCalledTimes(1);
    expect(f.decisions.listDecisionSources).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(result)).not.toContain("READ_UNIT_FAILED");
  });
  it("does not start decision units for closed or empty pages", async () => {
    const f = setup("COMPLETE");
    await f.service.execute(context, projectListQuery({ group: "closed" }));
    expect(f.events).toEqual(["begin", "commit"]);
    expect(f.decisions.listDecisionSources).not.toHaveBeenCalled();
    f.repository.readPage.mockResolvedValue({ rows: [], counts: [], timezone: "UTC" });
    await f.service.execute(context, projectListQuery({ search: "missing" }));
    expect(f.decisions.listDecisionSources).not.toHaveBeenCalled();
  });
  it("returns unavailable on list failure or missing capability", async () => {
    const f = setup();
    expect(
      await f.service.execute({ ...context, capabilities: new Set() }, projectListQuery({})),
    ).toEqual({ kind: "UNAVAILABLE" });
    expect(f.repository.readPage).not.toHaveBeenCalled();
    f.repository.readPage.mockRejectedValue(Error("database"));
    expect(await f.service.execute(context, projectListQuery({}))).toEqual({ kind: "UNAVAILABLE" });
    expect(f.decisions.listDecisionSources).not.toHaveBeenCalled();
  });
  it("rechecks job/firm access and suppresses client captions without client:read", async () => {
    const f = setup();
    const viewer = {
      ...context,
      role: "VIEWER" as const,
      capabilities: roleBundle("VIEWER"),
      assignedProjectIds: new Set(["job"]),
    };
    expect(await f.service.execute(viewer, projectListQuery({}))).toMatchObject({
      projects: [{ clientName: null }],
    });
    expect(
      await f.service.execute({ ...viewer, assignedProjectIds: new Set() }, projectListQuery({})),
    ).toMatchObject({ projects: [] });
    expect(
      await f.service.execute({ ...context, organizationId: "other" }, projectListQuery({})),
    ).toMatchObject({ projects: [] });
  });
});
