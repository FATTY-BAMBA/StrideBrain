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
  expect(
    await withRequestTiming("/[locale]", "page", async () => {
      expect(timingScope.getStore()).toBeUndefined();
      return 42;
    }),
  ).toBe(42);
  expect(state.headers).not.toHaveBeenCalled();
  expect(state.after).not.toHaveBeenCalled();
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
