import { beforeEach, afterEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  headers: vi.fn(),
  after: vi.fn(),
  work: [] as (() => Promise<void>)[],
}));
vi.mock("next/headers", () => ({ headers: state.headers }));
vi.mock("next/server", () => ({ after: state.after }));
import { withRequestTiming, timedAfter } from "@/lib/server/request-timing";
import { timingScope } from "@/lib/server/request-timing-collector";
beforeEach(() => {
  state.work = [];
  state.headers.mockResolvedValue(new Headers({ "x-path": "/private-name" }));
  state.after.mockImplementation((work: () => Promise<void>) => state.work.push(work));
});
afterEach(() => vi.unstubAllEnvs());
it("off bypasses all request APIs, collector, logging and after registration", async () => {
  vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", "off");
  const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
  expect(
    await withRequestTiming("/[locale]", "page", async () => {
      expect(timingScope.getStore()).toBeUndefined();
      return 42;
    }),
  ).toBe(42);
  expect(state.headers).not.toHaveBeenCalled();
  expect(state.after).not.toHaveBeenCalled();
  expect(log).not.toHaveBeenCalled();
});
it("one request shares its page/action collector and emits once after all after work", async () => {
  vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", "on");
  const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
  const ids: string[] = [];
  await withRequestTiming("/[locale]", "page", async () => {
    ids.push(timingScope.getStore()!.requestId);
  });
  await withRequestTiming("/[locale]/projects", "action", async () => {
    ids.push(timingScope.getStore()!.requestId);
    timedAfter(async () => {
      const unit = timingScope.getStore()!.start("unit", false);
      unit.statement();
      unit.end();
    });
  });
  await Promise.all(state.work.map((work) => work()));
  expect(new Set(ids).size).toBe(1);
  expect(log).toHaveBeenCalledTimes(1);
  expect(JSON.parse(log.mock.calls[0]![0])).toMatchObject({
    kind: "action",
    route: "/[locale]/projects",
    phases: expect.arrayContaining([
      expect.objectContaining({ name: "after" }),
      expect.objectContaining({ name: "unit", statements: 1 }),
    ]),
  });
});

it("keeps concurrent requests separate and releases a completed request key", async () => {
  vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", "on");
  const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
  const firstHeaders = new Headers();
  state.headers.mockResolvedValueOnce(firstHeaders).mockResolvedValueOnce(new Headers());
  const ids = await Promise.all([
    withRequestTiming("/[locale]", "page", async () => {
      await Promise.resolve();
      return timingScope.getStore()!.requestId;
    }),
    withRequestTiming("/[locale]/projects", "page", async () => {
      await Promise.resolve();
      return timingScope.getStore()!.requestId;
    }),
  ]);
  expect(new Set(ids).size).toBe(2);
  await Promise.all(state.work.map((work) => work()));
  expect(log).toHaveBeenCalledTimes(2);
  state.headers.mockResolvedValueOnce(firstHeaders);
  const next = await withRequestTiming(
    "/[locale]",
    "page",
    async () => timingScope.getStore()!.requestId,
  );
  expect(ids).not.toContain(next);
  await state.work.at(-1)!();
});

it("logs a failed request after its response and retains no error text", async () => {
  vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", "on");
  const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
  await expect(
    withRequestTiming("/[locale]", "page", async () => {
      throw new Error("PRIVATE-JOB");
    }),
  ).rejects.toThrow("PRIVATE-JOB");
  expect(log).not.toHaveBeenCalled();
  await Promise.all(state.work.map((work) => work()));
  expect(log).toHaveBeenCalledTimes(1);
  expect(log.mock.calls[0]![0]).not.toContain("PRIVATE-JOB");
});

it("never copies the request path, query or named records into the log", async () => {
  vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", "on");
  const marker = "PRIVATE-MARKER";
  const request = new Request(`https://example.invalid/en/projects/${marker}?search=${marker}`, {
    method: "POST",
    headers: { "x-stridebrain-page-path": `/en/projects/${marker}?search=${marker}` },
    body: JSON.stringify({ firmName: `${marker} firm`, jobName: `${marker} job` }),
  });
  state.headers.mockResolvedValue(request.headers);
  const log = vi.spyOn(console, "info").mockImplementation(() => undefined);
  await withRequestTiming("/[locale]/projects", "action", async () => ({
    path: new URL(request.url).pathname,
    ...(await request.json()),
  }));
  await Promise.all(state.work.map((work) => work()));
  expect(log).toHaveBeenCalledTimes(1);
  expect(log.mock.calls[0]![0]).not.toContain(marker);
  expect(Object.keys(JSON.parse(log.mock.calls[0]![0])).sort()).toEqual([
    "afterMs",
    "event",
    "kind",
    "phases",
    "requestId",
    "route",
    "totalMs",
  ]);
});
