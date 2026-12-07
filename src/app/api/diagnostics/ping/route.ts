import { withRequestTiming } from "@/lib/server/request-timing";
import { requestTimingEnabled, timingScope } from "@/lib/server/request-timing-collector";
export async function GET() {
  if (!requestTimingEnabled()) return new Response(null, { status: 404 });
  return withRequestTiming(
    "/api/diagnostics/ping",
    "route",
    async () =>
      new Response(null, {
        status: 204,
        headers: {
          "Server-Timing": `total;dur=${timingScope.getStore()!.snapshot().totalMs.toFixed(3)}`,
        },
      }),
  );
}
