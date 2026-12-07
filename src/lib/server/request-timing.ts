import { headers } from "next/headers";
import { after } from "next/server";
import {
  RequestTiming,
  requestTimingEnabled,
  timingScope,
  timePhase,
  type TimingKind,
} from "./request-timing-collector";
import { actionTimingRoute, type TimingRoute } from "./request-timing-routes";

// The request-owned headers object bridges actions and their React render. Weak keys
// cannot retain a request; explicit deletion and finish also release all spans.
const globalTiming = globalThis as typeof globalThis & {
  __stridebrainRequestTimings?: WeakMap<object, RequestTiming>;
};
const requests = (globalTiming.__stridebrainRequestTimings ??= new WeakMap<
  object,
  RequestTiming
>());
export async function currentRequestTiming() {
  const scoped = timingScope.getStore();
  if (scoped || !requestTimingEnabled()) return scoped;
  // React renders child server components outside the page function's async scope.
  // Their request-owned headers still identify the same collector.
  try {
    return requests.get(await headers());
  } catch {
    return undefined;
  }
}
export async function withRequestTiming<T>(
  route: TimingRoute,
  kind: TimingKind,
  work: () => Promise<T>,
): Promise<T> {
  if (!requestTimingEnabled()) return work();
  const enteredAt = performance.now();
  const key = await headers();
  if (kind === "action") route = actionTimingRoute(key.get("x-stridebrain-page-path"), route);
  let collector = requests.get(key);
  if (!collector) {
    collector = new RequestTiming(route, kind, enteredAt);
    requests.set(key, collector);
    const current = collector;
    after(async () => {
      current.responseEnded();
      try {
        await Promise.allSettled(current.pending);
        const record = current.finish();
        if (record) console.info(JSON.stringify(record));
      } finally {
        requests.delete(key);
      }
    });
  } else collector.select(route, kind);
  return timingScope.run(collector, work);
}
/** The callback remains Next after-work, never part of response latency. */
export function timedAfter(work: () => Promise<void>) {
  const collector = timingScope.getStore();
  if (!collector) {
    after(work);
    return;
  }
  let complete!: () => void;
  collector.pending.push(
    new Promise<void>((resolve) => {
      complete = resolve;
    }),
  );
  after(async () => {
    collector.responseEnded();
    try {
      await timingScope.run(collector, () => timePhase("after", work));
    } finally {
      complete();
    }
  });
}
