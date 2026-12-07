import { withRequestTiming } from "@/lib/server/request-timing";
import { realAuthRequest } from "@/lib/server/auth-request";
// Backstop above two sequential OAuth requests, each bounded at 10 seconds.
export const maxDuration = 30;
export const runtime = "nodejs";
export async function GET(request: Request) {
  return withRequestTiming("/api/auth/[...all]", "route", () => realAuthRequest(request));
}
export async function POST(request: Request) {
  return withRequestTiming("/api/auth/[...all]", "route", () => realAuthRequest(request));
}
