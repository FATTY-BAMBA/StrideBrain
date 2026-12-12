import { describe, expect, it, vi } from "vitest";
import {
  projectHeaderState,
  type HeaderAccess,
  type HeaderRecords,
} from "@/modules/projects/domain/project-header";
import { GetProjectHeader } from "@/modules/projects/application/get-project-header";
import { jobContext } from "./job-fixture";
const access: HeaderAccess = {
  quote: true,
  forecast: true,
  actual: true,
  evidence: true,
  restricted: false,
  classifications: ["DEMO_SYNTHETIC"],
  scopesRequired: true,
};
const row: HeaderRecords = {
  businessKey: "J",
  nameEn: "Job",
  nameZhTw: "專案",
  stage: "QUOTE_REVIEW",
  status: "ACTIVE",
  clientEn: "Client",
  clientZhTw: "客戶",
  templateSnapshot: null,
  manager: true,
  scopes: 1,
  quote: { authorityState: "CONFIRMED", validUntil: null },
  forecast: { authorityState: "CONFIRMED" },
  actual: null,
  evidence: [{ staleAt: null }],
  conflict: false,
  offers: [],
};
const now = new Date("2026-12-13T00:00:00Z");
describe("shared record warning", () => {
  it("keeps Overview precedence and expiry boundaries", () => {
    expect(projectHeaderState(row, access, now)).toBe("READY");
    expect(
      projectHeaderState(
        { ...row, quote: { authorityState: "CONFIRMED", validUntil: now.toISOString() } },
        access,
        now,
      ),
    ).toBe("READY");
    expect(
      projectHeaderState({ ...row, evidence: [{ staleAt: now.toISOString() }] }, access, now),
    ).toBe("STALE");
    expect(projectHeaderState({ ...row, manager: false }, access, now)).toBe("PARTIAL");
    expect(projectHeaderState(row, { ...access, restricted: true }, now)).toBe(
      "PERMISSION_RESTRICTED",
    );
    expect(
      projectHeaderState(
        { ...row, conflict: true, manager: false, evidence: [{ staleAt: now.toISOString() }] },
        { ...access, restricted: true },
        now,
      ),
    ).toBe("CONFLICTED");
    expect(
      projectHeaderState(
        { ...row, offers: [{ offeredAt: "2026-08-01", validUntil: null }] },
        access,
        now,
      ),
    ).toBe("STALE");
  });
  it.each(["no capability", "foreign organization", "unassigned"])(
    "denies %s before header metadata",
    async (scenario) => {
      const projects = {
        getAuthorizedByBusinessKey: vi.fn().mockResolvedValue({
          id: "job",
          organizationId: scenario === "foreign organization" ? "foreign" : "org_horizon",
          businessKey: "J",
          recordVersion: 1,
        }),
      };
      const headers = { read: vi.fn().mockResolvedValue(row) };
      const context = jobContext(
        scenario === "no capability"
          ? { capabilities: new Set() }
          : { assignedProjectIds: new Set() },
      );
      expect(await new GetProjectHeader(projects, headers).execute(context, "J")).toBeNull();
      expect(headers.read).not.toHaveBeenCalled();
      if (scenario === "no capability")
        expect(projects.getAuthorizedByBusinessKey).not.toHaveBeenCalled();
    },
  );
});
