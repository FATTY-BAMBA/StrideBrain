import { describe, it, expect, vi, afterEach } from "vitest";
import {
  RequestTiming,
  requestTimingEnabled,
  timingScope,
  timePhase,
} from "@/lib/server/request-timing-collector";
import type { TimingRoute } from "@/lib/server/request-timing-routes";

afterEach(() => vi.unstubAllEnvs());
describe("request timing output boundary", () => {
  it("defaults off and enables only the exact server value", () => {
    for (const value of [undefined, "", "true", "ON", "1", "off"]) {
      vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", value);
      expect(requestTimingEnabled()).toBe(false);
    }
    vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", "on");
    expect(requestTimingEnabled()).toBe(true);
  });
  it("rejects an actual path and emits only allowlisted fields, even around private work", async () => {
    expect(
      () => new RequestTiming("/en/projects/SECRET-JOB?firm=SECRET-FIRM" as TimingRoute, "page"),
    ).toThrow("TIMING_ROUTE_INVALID");
    const timer = new RequestTiming("/[locale]/projects/[projectKey]/quote", "page");
    await timingScope.run(timer, () =>
      timePhase("identity", async () => {
        const unit = timer.start("unit", true);
        for (let i = 0; i < 4; i++) unit.statement();
        unit.end();
        return {
          firm: "SECRET-FIRM",
          job: "SECRET-JOB",
          path: "/en/projects/SECRET-JOB",
          question: "SECRET-QUESTION",
        };
      }),
    );
    timer.responseEnded();
    const log = timer.finish()!;
    expect(Object.keys(log).sort()).toEqual([
      "afterMs",
      "event",
      "kind",
      "phases",
      "requestId",
      "route",
      "totalMs",
    ]);
    expect(JSON.stringify(log)).not.toContain("SECRET");
    expect(log.phases.find((span) => span.name === "unit")).toMatchObject({
      statements: 4,
      transaction: true,
    });
    for (const span of log.phases) {
      expect(Object.keys(span).sort()).toEqual(
        span.name === "unit"
          ? ["durationMs", "name", "startMs", "statements", "transaction"]
          : ["durationMs", "name", "startMs"],
      );
      expect(span.startMs).toBeGreaterThanOrEqual(0);
      expect(span.startMs + span.durationMs).toBeLessThanOrEqual(log.totalMs);
    }
    expect(timer.finish()).toBeUndefined();
    expect(timer.snapshot().phases).toEqual([]);
  });
  it("records nested after units without extending response time", async () => {
    const timer = new RequestTiming("/[locale]", "action");
    timer.responseEnded();
    const total = timer.snapshot().totalMs;
    await timingScope.run(timer, () =>
      timePhase("after", async () => {
        const unit = timer.start("unit", false);
        unit.statement();
        unit.end();
      }),
    );
    const log = timer.finish()!;
    expect(log.totalMs).toBe(total);
    expect(log.afterMs).toBeGreaterThan(0);
    expect(log.phases.find((span) => span.name === "unit")).toMatchObject({
      statements: 1,
      transaction: false,
    });
  });
});
