vi.mock("server-only", () => ({}));
import { afterEach, expect, it, vi } from "vitest";
import { SupabaseArtworkStorage } from "@/lib/storage/supabase-artwork-storage";
afterEach(() => vi.unstubAllGlobals());
it("uses private signed upload, exact object metadata and ten-minute attachment download", async () => {
  const path = "org/synthetic/orders/order/version/file.PDF";
  const requests: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      requests.push({ url: String(url), init });
      const data = String(url).includes("upload/sign")
        ? { url: `/object/upload/sign/artwork/${path}?token=synthetic` }
        : String(url).includes("object/info")
          ? { name: path, bucket_id: "artwork", size: 100 }
          : { signedURL: `/object/sign/artwork/${path}?token=synthetic` };
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }),
  );
  const storage = new SupabaseArtworkStorage({
    STRIDEBRAIN_STORAGE_URL: "https://storage.example.invalid",
    STRIDEBRAIN_STORAGE_KEY: "synthetic-key",
    STRIDEBRAIN_STORAGE_BUCKET: "artwork",
  });
  expect(await storage.upload(path)).toMatchObject({
    token: "synthetic",
    path,
    bucket: "artwork",
    tusEndpoint: "https://storage.example.invalid/storage/v1/upload/resumable/sign",
  });
  expect(requests[0]!.init.headers).not.toHaveProperty("x-upsert");
  expect(await storage.info(path)).toEqual({ size: 100 });
  const originalFileName = "山嵐咖啡海報 v2.PDF";
  const downloadUrl = await storage.download(path, originalFileName);
  expect(new URL(downloadUrl).searchParams.get("download")).toBe(originalFileName);
  expect(new URL(downloadUrl).searchParams.get("token")).toBe("synthetic");
  expect(JSON.parse(String(requests[2]!.init.body))).toEqual({ expiresIn: 600 });
  expect(
    requests.every((r) => r.init.signal instanceof AbortSignal && r.init.redirect === "error"),
  ).toBe(true);
});
it("does not accept metadata for another path or bucket", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify({ name: "wrong", bucket_id: "other", size: 100 }), {
          headers: { "Content-Type": "application/json" },
        }),
    ),
  );
  const storage = new SupabaseArtworkStorage({
    STRIDEBRAIN_STORAGE_URL: "https://storage.example.invalid",
    STRIDEBRAIN_STORAGE_KEY: "synthetic-key",
    STRIDEBRAIN_STORAGE_BUCKET: "artwork",
  });
  expect(await storage.info("expected")).toBeNull();
});
