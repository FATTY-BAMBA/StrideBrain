import { expect, it, vi, afterEach } from "vitest";
vi.mock("@/lib/telemetry/throttle", () => ({
  allowClientErrorReport: vi.fn().mockResolvedValue(true),
}));
import { safeErrorEvent, safeFrameFilename } from "@/lib/telemetry/event";
import { sendErrorEvent } from "@/lib/telemetry/sentry";
import { POST } from "@/app/api/error-report/route";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
const privateText =
  "陳柏宇 Alice alice@example.invalid 0912345678 NT$12,500 please quote my customer";
it("allowlist removes customer content from messages, names, stacks and extra properties", async () => {
  const error = Object.assign(new Error(privateText), {
    name: privateText,
    stack: `${privateText}\n at ${privateText} (/clients/${privateText}:123:45)`,
    headers: { cookie: privateText },
    user: { email: privateText },
  });
  const event = safeErrorEvent(
    error,
    "12345678-1234-4234-8234-123456789012",
    "production",
    "abcdef0123456789",
  );
  const serialized = JSON.stringify(event);
  for (const term of privateText.split(" ")) expect(serialized).not.toContain(term);
  expect(event.exception.values[0]?.stacktrace.frames).toEqual([
    { filename: "application", lineno: 123, colno: 45 },
  ]);
  const send = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
  expect(
    await sendErrorEvent(
      event,
      {
        STRIDEBRAIN_ERROR_REPORTING: "on",
        STRIDEBRAIN_SENTRY_DSN: "https://abcdef@o1.ingest.de.sentry.io/123",
      },
      send,
    ),
  ).toBe(true);
  const options = send.mock.calls[0]![1];
  expect(options.credentials).toBe("omit");
  expect(options.redirect).toBe("error");
  expect(options.signal).toBeInstanceOf(AbortSignal);
  expect(options.body).not.toContain(privateText);
  expect(options.body).toContain("request_id");
  expect(
    await sendErrorEvent(
      event,
      {
        STRIDEBRAIN_ERROR_REPORTING: "on",
        STRIDEBRAIN_SENTRY_DSN: "https://abcdef@o1.ingest.sentry.io/123",
      },
      send,
    ),
  ).toBe(false);
  expect(await sendErrorEvent(event, {}, send)).toBe(false);
});
it("client receiver re-scrubs forged fields; denies foreign origins and oversized bodies", async () => {
  vi.stubEnv("STRIDEBRAIN_ERROR_REPORTING", "on");
  vi.stubEnv("STRIDEBRAIN_SENTRY_DSN", "https://abcdef@o1.ingest.de.sentry.io/123");
  const send = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", send);
  const request = (body: string, origin = "https://app.example.invalid") =>
    new Request("https://app.example.invalid/api/error-report", {
      method: "POST",
      headers: { origin },
      body,
    });
  expect(
    (
      await POST(
        request(
          JSON.stringify({
            type: privateText,
            message: privateText,
            headers: privateText,
            frames: [
              { filename: privateText, lineno: 42, colno: 9 },
              { filename: "/_next/static/chunks/app/page-abc.js", lineno: 10, colno: 2 },
            ],
          }),
        ),
      )
    ).status,
  ).toBe(204);
  expect(send.mock.calls[0]![1].body).not.toContain(privateText);
  expect(send.mock.calls[0]![1].body).toContain("/_next/static/chunks/app/page-abc.js");
  expect((await POST(request("{}", "https://other.invalid"))).status).toBe(403);
  expect((await POST(request("x".repeat(4097)))).status).toBe(413);
  send.mockRejectedValue(new Error(privateText));
  expect((await POST(request("{}"))).status).toBe(503);
});

it("server hook sends only the scrubbed event and proxy replaces a forged request id", async () => {
  vi.stubEnv("STRIDEBRAIN_ERROR_REPORTING", "on");
  vi.stubEnv("STRIDEBRAIN_SENTRY_DSN", "https://abcdef@o1.ingest.de.sentry.io/123");
  const send = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", send);
  const { proxy } = await import("@/proxy");
  const { NextRequest } = await import("next/server");
  const response = proxy(
    new NextRequest("https://app.example.invalid/api/example", {
      headers: { "x-stridebrain-request-id": "forged-customer-request-id" },
    }),
  );
  const requestId = response.headers.get("x-stridebrain-request-id")!;
  expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
  expect(requestId).not.toBe(privateText);
  const { onRequestError } = await import("@/instrumentation");
  await onRequestError(
    new Error(privateText),
    {
      path: "/private-customer",
      method: "GET",
      headers: { "x-stridebrain-request-id": requestId, cookie: privateText },
    },
    {} as Parameters<typeof onRequestError>[2],
  );
  const body = send.mock.calls[0]![1].body;
  expect(body).toContain(requestId);
  expect(body).not.toContain(privateText);
  expect(body).not.toContain("private-customer");
});

it("retains only built chunk paths, without function names or customer-bearing locations", () => {
  const paths = [
    "/_next/static/chunks/app/[locale]/projects/[projectKey]/page-abc123.js",
    ".next/server/app/[locale]/(workspace)/@modal/page.js",
  ];
  for (const path of paths) {
    expect(safeFrameFilename(path)).toBe(path);
    const error = new Error();
    error.stack = `Error\n at privateCustomerFunction (${path}:12:34)`;
    expect(
      safeErrorEvent(error, crypto.randomUUID(), "production").exception.values[0]!.stacktrace
        .frames,
    ).toEqual([{ filename: path, lineno: 12, colno: 34 }]);
  }
  expect(safeFrameFilename("https://example.invalid" + paths[0])).toBe(paths[0]);
  expect(safeFrameFilename("/var/task/" + paths[1])).toBe(paths[1]);
  for (const path of [
    paths[0] + "?q=林美玲",
    paths[0] + "#customer",
    "/_next/static/chunks/alice@example.invalid.js",
    "/clients/林美玲.js",
    "/_next/static/chunks/../secret.js",
    "/_next/static/chunks/" + "a".repeat(200) + ".js",
  ])
    expect(safeFrameFilename(path)).toBe("application");
});
