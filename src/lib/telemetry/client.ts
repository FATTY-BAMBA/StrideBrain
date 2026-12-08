"use client";
import { safeErrorEvent } from "./event";
const seen = new WeakSet<Error>();
export function reportClientError(error: unknown) {
  if (error instanceof Error) {
    if (seen.has(error)) return;
    seen.add(error);
  }
  const event = safeErrorEvent(error, crypto.randomUUID(), "production");
  const value = event.exception.values[0]!;
  // No message, arbitrary path, form values or request metadata leave the browser.
  void fetch("/api/error-report", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ type: value.type, frames: value.stacktrace.frames }),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(4000),
  }).catch(() => undefined);
}
