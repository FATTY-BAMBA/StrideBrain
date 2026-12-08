import { expect, it, vi, afterEach } from "vitest";
vi.mock("@/lib/server/request-timing", () => ({
  withRequestTiming: (_route: unknown, _kind: unknown, work: () => unknown) => work(),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
import PreviewPage from "@/app/[locale]/preview/page";
afterEach(() => vi.unstubAllEnvs());
it("the preview sign-in page is unreachable in production even with a handoff enabled", async () => {
  vi.stubEnv("NEXT_PUBLIC_STRIDEBRAIN_ENV", "production");
  vi.stubEnv("STRIDEBRAIN_SIGN_IN_MODE", "real");
  vi.stubEnv("STRIDEBRAIN_DATA_MODE", "TENANT_PRIVATE");
  vi.stubEnv("STRIDEBRAIN_PREVIEW_HANDOFF_ENABLED", "true");
  for (const locale of ["en", "zh-TW"])
    await expect(
      PreviewPage({ params: Promise.resolve({ locale }), searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("NOT_FOUND");
});
