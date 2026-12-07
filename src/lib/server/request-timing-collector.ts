import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { timingRoutes, type TimingRoute } from "./request-timing-routes";

export type TimingKind = "page" | "action" | "route";
const phaseNames = [
  "identity",
  "connection",
  "unit",
  "model",
  "after",
  "unit-empty",
  "unit-second",
] as const;
export type PhaseName = (typeof phaseNames)[number];
type Span = {
  name: PhaseName;
  startMs: number;
  durationMs: number;
  statements?: number;
  transaction?: boolean;
};
// Next route and React bundles share the same driver pool, so they must also
// share this scope object. It retains no request after its async work completes.
const globalTiming = globalThis as typeof globalThis & {
  __stridebrainTimingScope?: AsyncLocalStorage<RequestTiming>;
};
export const timingScope = (globalTiming.__stridebrainTimingScope ??=
  new AsyncLocalStorage<RequestTiming>());
export const requestTimingEnabled = () => process.env.STRIDEBRAIN_REQUEST_TIMING === "on";

/** Contains only the output allowlist. No request, context, SQL or provider data is accepted. */
export class RequestTiming {
  readonly requestId = randomUUID();
  private readonly phases: Span[] = [];
  private totalMs: number | undefined;
  private finished = false;
  readonly pending: Promise<unknown>[] = [];
  constructor(
    private route: TimingRoute,
    private kind: TimingKind,
    private readonly started = performance.now(),
  ) {
    if (!timingRoutes.includes(route)) throw new Error("TIMING_ROUTE_INVALID");
    if (!["page", "action", "route"].includes(kind)) throw new Error("TIMING_KIND_INVALID");
  }
  select(route: TimingRoute, kind: TimingKind) {
    if (!timingRoutes.includes(route)) throw new Error("TIMING_ROUTE_INVALID");
    if (!["page", "action", "route"].includes(kind)) throw new Error("TIMING_KIND_INVALID");
    if (this.kind === "action" && kind !== "action") return;
    if (kind === "action" || route.length > this.route.length) {
      this.route = route;
      this.kind = kind;
    }
  }
  start(name: PhaseName, transaction?: boolean) {
    if (!phaseNames.includes(name)) throw new Error("TIMING_PHASE_INVALID");
    const span: Span = { name, startMs: performance.now() - this.started, durationMs: 0 };
    if (name === "unit") {
      span.statements = 0;
      span.transaction = transaction ?? false;
    }
    let stopped = false;
    return {
      statement: () => {
        if (!stopped && name === "unit") span.statements = (span.statements ?? 0) + 1;
      },
      end: () => {
        if (stopped || this.finished) return;
        stopped = true;
        span.durationMs = performance.now() - this.started - span.startMs;
        this.phases.push(span);
      },
    };
  }
  responseEnded() {
    this.totalMs ??= performance.now() - this.started;
  }
  snapshot() {
    return {
      event: "REQUEST_TIMING" as const,
      requestId: this.requestId,
      route: this.route,
      kind: this.kind,
      phases: this.phases.map((span) => ({ ...span })),
      totalMs: this.totalMs ?? performance.now() - this.started,
      afterMs:
        this.totalMs === undefined
          ? 0
          : Math.max(
              0,
              ...this.phases
                .filter((span) => span.name === "after")
                .map((span) => span.startMs + span.durationMs - this.totalMs!),
            ),
    };
  }
  finish() {
    if (this.finished) return;
    this.responseEnded();
    this.finished = true;
    const record = this.snapshot();
    this.phases.length = 0;
    this.pending.length = 0;
    return record;
  }
}
export async function timePhase<T>(name: PhaseName, work: () => Promise<T>): Promise<T> {
  const span = timingScope.getStore()?.start(name);
  try {
    return await work();
  } finally {
    span?.end();
  }
}
