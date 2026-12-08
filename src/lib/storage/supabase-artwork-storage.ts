import "server-only";
import { StorageClient } from "@supabase/storage-js";
import type { ArtworkStoragePort } from "@/repositories/ports/artwork-storage";
export class SupabaseArtworkStorage implements ArtworkStoragePort {
  private readonly storage: StorageClient;
  private readonly base: string;
  private readonly bucket: string;
  constructor(env: Record<string, string | undefined> = process.env) {
    const url = new URL(env.STRIDEBRAIN_STORAGE_URL ?? "");
    if (
      url.protocol !== "https:" &&
      !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))
    )
      throw Error("STORAGE_CONFIGURATION_REQUIRED");
    if (!env.STRIDEBRAIN_STORAGE_KEY || !env.STRIDEBRAIN_STORAGE_BUCKET)
      throw Error("STORAGE_CONFIGURATION_REQUIRED");
    this.base = url.origin;
    this.bucket = env.STRIDEBRAIN_STORAGE_BUCKET;
    this.storage = new StorageClient(
      `${this.base}/storage/v1`,
      {
        apikey: env.STRIDEBRAIN_STORAGE_KEY,
        Authorization: `Bearer ${env.STRIDEBRAIN_STORAGE_KEY}`,
      },
      (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(10000), redirect: "error" }),
    );
  }
  async upload(path: string) {
    const { data, error } = await this.storage
      .from(this.bucket)
      .createSignedUploadUrl(path, { upsert: false });
    if (error || !data) throw Error("STORAGE_UNAVAILABLE");
    return {
      url: data.signedUrl,
      token: data.token,
      tusEndpoint: `${this.base}/storage/v1/upload/resumable`,
      bucket: this.bucket,
      path,
    };
  }
  async info(path: string) {
    const { data, error } = await this.storage.from(this.bucket).info(path);
    if (error || !data) return null;
    return data.name === path && data.bucketId === this.bucket && typeof data.size === "number"
      ? { size: data.size }
      : null;
  }
  async download(path: string, originalFileName: string) {
    const { data, error } = await this.storage
      .from(this.bucket)
      .createSignedUrl(path, 600, { download: originalFileName });
    if (error || !data) throw Error("STORAGE_UNAVAILABLE");
    // The pinned SDK encodes URLSearchParams a second time; set this parameter once.
    const url = new URL(data.signedUrl);
    url.searchParams.set("download", originalFileName);
    return url.href;
  }
  async remove(path: string) {
    const { error } = await this.storage.from(this.bucket).remove([path]);
    if (error) throw Error("STORAGE_UNAVAILABLE");
  }
}
