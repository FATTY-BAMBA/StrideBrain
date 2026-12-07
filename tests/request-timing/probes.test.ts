import { beforeEach, afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  identity: vi.fn(),
  query: vi.fn(),
  unit: vi.fn(),
  headers: vi.fn(),
  after: vi.fn(),
}));
vi.mock("@/lib/server/runtime-context", () => ({ resolveServerRuntimeContext: mocks.identity }));
vi.mock("@/lib/server/prisma", () => ({
  getFirmPrismaClient: () => ({ $queryRaw: mocks.query }),
  runFirmReads: mocks.unit,
}));
vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("next/server", () => ({ after: mocks.after }));
import * as missing from "@/app/api/diagnostics/[...missing]/route";
import { GET as ping } from "@/app/api/diagnostics/ping/route";
import { GET as request } from "@/app/api/diagnostics/request/route";
beforeEach(() => {
  mocks.headers.mockResolvedValue(new Headers());
  mocks.unit.mockImplementation((_context, work) => work());
  mocks.query.mockResolvedValue([{ private: "MUST-NOT-ESCAPE" }]);
});
afterEach(() => vi.unstubAllEnvs());
it.each([
  null,
  { role: "ORGANIZATION_ADMIN" },
  { role: "PROJECT_MANAGER_ESTIMATOR" },
  { role: "VIEWER" },
  { role: "FINANCIAL_REVIEWER" },
])("off hides both probes before identity or request APIs: %j", async (identity) => {
  mocks.identity.mockResolvedValue(identity);
  vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", "off");
  for (const probe of [ping, request]) {
    const response = await probe();
    expect(response.status).toBe(404);
    expect(response.headers.has("server-timing")).toBe(false);
  }
  expect(mocks.identity).not.toHaveBeenCalled();
  expect(mocks.headers).not.toHaveBeenCalled();
  expect(mocks.unit).not.toHaveBeenCalled();
});
it.each([
  null,
  { role: "ORGANIZATION_ADMIN" },
  { role: "PROJECT_MANAGER_ESTIMATOR" },
  { role: "VIEWER" },
  { role: "FINANCIAL_REVIEWER" },
])("on ping is 204 with only total, without identity or database: %j", async (identity) => {
  mocks.identity.mockResolvedValue(identity);
  vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", "on");
  const response = await ping();
  expect(response.status).toBe(204);
  expect(response.headers.get("server-timing")).toMatch(/^total;dur=\d/);
  expect(mocks.identity).not.toHaveBeenCalled();
  expect(mocks.query).not.toHaveBeenCalled();
});
it.each([
  null,
  { role: "VIEWER" },
  { role: "PROJECT_MANAGER_ESTIMATOR" },
  { role: "FINANCIAL_REVIEWER" },
])("on denies signed-out and non-owner without probe reads: %j", async (identity) => {
  vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", "on");
  mocks.identity.mockResolvedValue(identity);
  const response = await request();
  expect(response.status).toBe(404);
  expect(await response.text()).toBe("");
  expect(response.headers.has("server-timing")).toBe(false);
  expect(mocks.unit).not.toHaveBeenCalled();
});
it("owner gets two SELECT 1 firm units and only the timing allowlist", async () => {
  vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", "on");
  const identity = { role: "ORGANIZATION_ADMIN", organizationId: "PRIVATE-FIRM" };
  mocks.identity.mockResolvedValue(identity);
  const response = await request();
  expect(response.status).toBe(200);
  expect(mocks.unit).toHaveBeenCalledTimes(2);
  for (const call of mocks.unit.mock.calls) expect(call[0]).toBe(identity);
  for (const call of mocks.query.mock.calls) expect(Array.from(call[0])).toEqual(["SELECT 1"]);
  const text = await response.text();
  expect(text).not.toContain("PRIVATE-FIRM");
  expect(text).not.toContain("MUST-NOT-ESCAPE");
  expect(JSON.parse(text).phases.map((span: { name: string }) => span.name)).toEqual([
    "unit-empty",
    "unit-second",
  ]);
});

it.each(["on", "off"])(
  "missing diagnostics are empty for all methods with timing %s and never read identity",
  async (value) => {
    vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", value);
    for (const method of ["GET", "HEAD", "OPTIONS", "POST", "PUT", "PATCH", "DELETE"] as const) {
      const response = missing[method]();
      expect(response.status).toBe(404);
      expect(await response.text()).toBe("");
      for (const header of ["content-type", "server-timing", "cache-control"])
        expect(response.headers.has(header)).toBe(false);
    }
    expect(mocks.identity).not.toHaveBeenCalled();
    expect(mocks.query).not.toHaveBeenCalled();
    expect(mocks.unit).not.toHaveBeenCalled();
    expect(mocks.headers).not.toHaveBeenCalled();
    expect(mocks.after).not.toHaveBeenCalled();
  },
);
