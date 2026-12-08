import { allowClientErrorReport } from "@/lib/telemetry/throttle";
import { safeErrorEvent, safeFrameFilename } from "@/lib/telemetry/event";
import { sendErrorEvent } from "@/lib/telemetry/sentry";
/** Public telemetry contains no tenant access and accepts only already-scrubbed errors. */
export async function POST(request: Request) {
  if (process.env.STRIDEBRAIN_ERROR_REPORTING !== "on") return new Response(null, { status: 204 });
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return new Response(null, { status: 403 });
  if (!(await allowClientErrorReport(request))) return new Response(null, { status: 204 });
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const result = await reader.read();
    if (result.done) break;
    size += result.value.byteLength;
    if (size > 4096) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    chunks.push(result.value);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    // Reconstruct only type, safe built paths and numeric stack coordinates; ignore every other submitted field.
    const error = new Error();
    error.name = typeof body.type === "string" ? body.type : "Error";
    error.stack =
      "Error\n" +
      (Array.isArray(body.frames) ? body.frames : [])
        .slice(0, 20)
        .flatMap((f: { filename?: unknown; lineno?: unknown; colno?: unknown }) =>
          f &&
          Number.isSafeInteger(f.lineno) &&
          Number.isSafeInteger(f.colno) &&
          Number(f.lineno) > 0 &&
          Number(f.lineno) < 10000000 &&
          Number(f.colno) > 0 &&
          Number(f.colno) < 10000000
            ? [`at ${safeFrameFilename(f.filename)}:${f.lineno}:${f.colno}`]
            : [],
        )
        .join("\n");
    const event = safeErrorEvent(
      error,
      request.headers.get("x-stridebrain-request-id") ?? crypto.randomUUID(),
      process.env.NEXT_PUBLIC_STRIDEBRAIN_ENV ?? "development",
      process.env.VERCEL_GIT_COMMIT_SHA,
    );
    const sent = await sendErrorEvent(event);
    return new Response(null, { status: sent ? 204 : 503 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
