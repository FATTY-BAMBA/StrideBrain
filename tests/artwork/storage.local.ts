import { expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { Upload } from "tus-js-client";
import { SupabaseArtworkStorage } from "@/lib/storage/supabase-artwork-storage";
vi.mock("server-only", () => ({}));
it("uses a real private local Storage bucket for signed upload/download, TUS, info and removal", async () => {
  const base = process.env.STRIDEBRAIN_STORAGE_URL ?? "";
  const url = new URL(base);
  if (!["127.0.0.1", "localhost"].includes(url.hostname) || url.protocol !== "http:")
    throw Error("LOCAL_STORAGE_ONLY");
  const key = process.env.STRIDEBRAIN_STORAGE_KEY!;
  const bucket = `synthetic-${randomUUID()}`;
  const response = await fetch(`${base}/storage/v1/bucket`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ id: bucket, name: bucket, public: false }),
  });
  expect(response.status).toBe(200);
  const storage = new SupabaseArtworkStorage({
    STRIDEBRAIN_STORAGE_URL: base,
    STRIDEBRAIN_STORAGE_KEY: key,
    STRIDEBRAIN_STORAGE_BUCKET: bucket,
  });
  const path = `org/synthetic/orders/synthetic/${randomUUID()}/file.pdf`;
  const tusPath = `org/synthetic/orders/synthetic/${randomUUID()}/file.pdf`;
  try {
    const bytes = Buffer.from("%PDF-1.4\nSynthetic storage contract only\n%%EOF");
    const grant = await storage.upload(path);
    const put = await fetch(grant.url, {
      method: "PUT",
      body: bytes,
      headers: { "content-type": "application/pdf" },
    });
    expect(put.ok).toBe(true);
    expect(await storage.info(path)).toEqual({ size: bytes.length });
    const signed = await storage.download(path, "合成稿件.pdf");
    const download = await fetch(signed);
    expect(download.status).toBe(200);
    expect(Buffer.from(await download.arrayBuffer())).toEqual(bytes);
    const anonymous = await fetch(`${base}/storage/v1/object/public/${bucket}/${path}`);
    expect(anonymous.ok).toBe(false);
    const tusGrant = await storage.upload(tusPath);
    const large = Buffer.alloc(7 * 1024 * 1024, 65);
    await new Promise<void>((resolve, reject) =>
      new Upload(large, {
        endpoint: tusGrant.tusEndpoint,
        headers: { "x-signature": tusGrant.token },
        metadata: {
          bucketName: tusGrant.bucket,
          objectName: tusGrant.path,
          contentType: "application/pdf",
          cacheControl: "0",
        },
        chunkSize: 6 * 1024 * 1024,
        uploadDataDuringCreation: true,
        storeFingerprintForResuming: false,
        onError: reject,
        onSuccess: () => resolve(),
      }).start(),
    );
    expect(await storage.info(tusPath)).toEqual({ size: large.length });
    await storage.remove(path);
    await storage.remove(tusPath);
    expect(await storage.info(path)).toBeNull();
    expect(await storage.info(tusPath)).toBeNull();
  } finally {
    await fetch(`${base}/storage/v1/bucket/${bucket}/empty`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    await fetch(`${base}/storage/v1/bucket/${bucket}`, {
      method: "DELETE",
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
  }
}, 120000);
