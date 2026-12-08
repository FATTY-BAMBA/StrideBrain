import { NextResponse, type NextRequest } from "next/server";
/** Replace any browser-supplied path header. This is navigation, never identity. */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-stridebrain-request-id", crypto.randomUUID());
  headers.set("x-stridebrain-page-path", request.nextUrl.pathname + request.nextUrl.search);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("x-stridebrain-request-id", headers.get("x-stridebrain-request-id")!);
  return response;
}
export const config = { matcher: ["/((?!_next|fonts|favicon.ico).*)"] };
