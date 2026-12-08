import { afterEach, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { getPrismaClient } from "../database/owner-prisma";
vi.mock("@/lib/server/identity-prisma", () => ({
  getIdentityPrismaClient: () => getPrismaClient(),
}));
import { POST } from "@/app/api/error-report/route";
const test = process.env.DATABASE_URL ? it : it.skip;
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
function setup() {
  vi.stubEnv("STRIDEBRAIN_ERROR_REPORTING", "on");
  vi.stubEnv("STRIDEBRAIN_SENTRY_DSN", "https://abcdef@o1.ingest.de.sentry.io/123");
  vi.stubEnv("STRIDEBRAIN_AUTH_SECRET", randomBytes(32).toString("hex"));
  vi.stubEnv("VERCEL", "1");
  const send = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", send);
  return send;
}
const request = (ip: string, forwarded = "198.51.100.99") =>
  new Request("https://app.example.invalid/api/error-report", {
    method: "POST",
    headers: {
      origin: "https://app.example.invalid",
      "x-vercel-forwarded-for": ip,
      "x-forwarded-for": forwarded,
    },
    body: JSON.stringify({ type: "Error", frames: [] }),
  });
test("database admits 30 reports, silently drops 31, and still admits a second source", async () => {
  const db = getPrismaClient();
  await db.signInCounter.deleteMany();
  const send = setup();
  for (let i = 0; i < 30; i++) expect((await POST(request("192.0.2.1"))).status).toBe(204);
  expect(send).toHaveBeenCalledTimes(30);
  expect((await POST(request("192.0.2.1", "198.51.100.88"))).status).toBe(204);
  expect(send).toHaveBeenCalledTimes(30);
  expect((await POST(request("192.0.2.2"))).status).toBe(204);
  expect(send).toHaveBeenCalledTimes(31);
  const rows = await db.signInCounter.findMany();
  expect(rows).toHaveLength(3);
  for (const row of rows) expect(row.key).toMatch(/^[0-9a-f]{64}$/);
  expect(JSON.stringify(rows)).not.toContain("192.0.2");
  const global = rows.find((r) => r.shortCount === 31)!;
  await db.signInCounter.update({ where: { key: global.key }, data: { shortCount: 500 } });
  expect((await POST(request("192.0.2.3"))).status).toBe(204);
  expect(send).toHaveBeenCalledTimes(31);
  await db.signInCounter.update({
    where: { key: global.key },
    data: { shortStartedAt: new Date(Date.now() - 3600001) },
  });
  expect((await POST(request("192.0.2.3"))).status).toBe(204);
  expect(send).toHaveBeenCalledTimes(32);
});
test("concurrent reports cannot exceed the source limit; IPv6 spellings share a hash", async () => {
  const db = getPrismaClient();
  await db.signInCounter.deleteMany();
  const send = setup();
  await Promise.all(
    Array.from({ length: 31 }, (_, i) =>
      POST(request(i % 2 ? "2001:db8::1" : "2001:0db8:0:0:0:0:0:1")),
    ),
  );
  expect(send).toHaveBeenCalledTimes(30);
  expect(await db.signInCounter.count()).toBe(2);
});
test("missing salt or unavailable database suppresses reports without provider calls", async () => {
  const send = setup();
  vi.stubEnv("STRIDEBRAIN_AUTH_SECRET", "");
  expect((await POST(request("192.0.2.1"))).status).toBe(204);
  expect(send).not.toHaveBeenCalled();
  vi.stubEnv("STRIDEBRAIN_AUTH_SECRET", randomBytes(32).toString("hex"));
  const db = getPrismaClient();
  const query = vi.spyOn(db, "$queryRaw").mockRejectedValue(new Error("synthetic failure"));
  try {
    expect((await POST(request("192.0.2.1"))).status).toBe(204);
    expect(send).not.toHaveBeenCalled();
  } finally {
    query.mockRestore();
  }
});
