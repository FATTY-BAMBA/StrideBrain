import { withRequestTiming } from "@/lib/server/request-timing";
import { previewSessionRequest } from "@/lib/server/preview-session";

export const runtime = "nodejs";
export async function POST(request: Request) {
  return withRequestTiming("/api/preview-session/logout", "route", async () => {
    return previewSessionRequest(request, "leave");
  });
}
