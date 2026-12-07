import { withRequestTiming } from "@/lib/server/request-timing";
import {
  requestTimingEnabled,
  timingScope,
  timePhase,
} from "@/lib/server/request-timing-collector";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { getFirmPrismaClient, runFirmReads } from "@/lib/server/prisma";
export async function GET() {
  if (!requestTimingEnabled()) return new Response(null, { status: 404 });
  return withRequestTiming("/api/diagnostics/request", "route", async () => {
    const context = await resolveServerRuntimeContext();
    if (!context || context.role !== "ORGANIZATION_ADMIN")
      return new Response(null, { status: 404 });
    for (const phase of ["unit-empty", "unit-second"] as const) {
      await timePhase(phase, () =>
        runFirmReads(context, async () => {
          await getFirmPrismaClient(context).$queryRaw`SELECT 1`;
        }),
      );
    }
    const snapshot = timingScope.getStore()!.snapshot();
    return Response.json(snapshot, {
      headers: {
        "Cache-Control": "no-store",
        "Server-Timing": [
          ...snapshot.phases.map((span) => `${span.name};dur=${span.durationMs.toFixed(3)}`),
          `total;dur=${snapshot.totalMs.toFixed(3)}`,
        ].join(", "),
      },
    });
  });
}
