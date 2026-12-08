import { safeErrorEvent, type SafeErrorEvent } from "./event";

/** Server-only envelope transport: no SDK auto-capture, replay, headers or user/IP data. */
export async function sendErrorEvent(
  event: SafeErrorEvent,
  env: Record<string, string | undefined> = process.env,
  send = fetch,
): Promise<boolean> {
  if (env.STRIDEBRAIN_ERROR_REPORTING !== "on" || !env.STRIDEBRAIN_SENTRY_DSN) return false;
  try {
    const dsn = new URL(env.STRIDEBRAIN_SENTRY_DSN);
    if (
      dsn.protocol !== "https:" ||
      !/^o\d+\.ingest\.de\.sentry\.io$/.test(dsn.hostname) ||
      dsn.password ||
      !/^[a-f0-9]+$/i.test(dsn.username) ||
      !/^\/\d+$/.test(dsn.pathname)
    )
      return false;
    const endpoint = new URL(`/api${dsn.pathname}/envelope/`, dsn.origin);
    const eventId = crypto.randomUUID().replaceAll("-", "");
    const body =
      [
        JSON.stringify({ event_id: eventId, dsn: dsn.toString() }),
        JSON.stringify({ type: "event" }),
        JSON.stringify({ ...event, event_id: eventId }),
      ].join("\n") + "\n";
    const response = await send(endpoint, {
      method: "POST",
      body,
      headers: { "content-type": "application/x-sentry-envelope" },
      signal: AbortSignal.timeout(3000),
      redirect: "error",
      credentials: "omit",
    });
    return response.ok;
  } catch {
    return false;
  }
}
export async function reportServerError(error: unknown, requestId: string) {
  return sendErrorEvent(
    safeErrorEvent(
      error,
      requestId,
      process.env.NEXT_PUBLIC_STRIDEBRAIN_ENV ?? "development",
      process.env.VERCEL_GIT_COMMIT_SHA,
    ),
  );
}
