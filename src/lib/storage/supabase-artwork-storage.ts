import "server-only";
import { StorageClient } from "@supabase/storage-js";
import type { ArtworkStoragePort } from "@/repositories/ports/artwork-storage";
import { artworkStorageConfiguration } from "./artwork-storage-configuration";
import {
  ArtworkStorageFailure,
  reportArtworkStorageFailure,
  type StorageOperation,
} from "./artwork-storage-failure";
export class SupabaseArtworkStorage implements ArtworkStoragePort {
  constructor(
    private readonly env: Record<string, string | undefined> = process.env,
    private readonly requestId: string = crypto.randomUUID(),
  ) {}
  private async perform<T>(
    operation: StorageOperation,
    run: (
      storage: StorageClient,
      config: NonNullable<ReturnType<typeof artworkStorageConfiguration>>,
    ) => Promise<T>,
  ): Promise<T> {
    try {
      const config = artworkStorageConfiguration(this.env);
      if (!config) throw new ArtworkStorageFailure("STORAGE_CONFIGURATION_REQUIRED");
      const storage = new StorageClient(
        `${config.base}/storage/v1`,
        {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
        },
        (url, init) =>
          fetch(url, { ...init, signal: AbortSignal.timeout(10000), redirect: "error" }),
      );
      return await run(storage, config);
    } catch (error) {
      throw await reportArtworkStorageFailure(error, operation, this.requestId);
    }
  }
  upload(path: string) {
    return this.perform("upload", async (storage, config) => {
      const { data, error } = await storage
        .from(config.bucket)
        .createSignedUploadUrl(path, { upsert: false });
      if (error) throw error;
      if (!data) throw new ArtworkStorageFailure("STORAGE_UNAVAILABLE");
      return {
        url: data.signedUrl,
        token: data.token,
        tusEndpoint: `${config.base}/storage/v1/upload/resumable/sign`,
        bucket: config.bucket,
        path,
      };
    });
  }
  info(path: string) {
    return this.perform("info", async (storage, config) => {
      const { data, error } = await storage.from(config.bucket).info(path);
      if (error) {
        if (error.status === 404 || error.statusCode === "404") return null;
        throw error;
      }
      if (!data) throw new ArtworkStorageFailure("STORAGE_UNAVAILABLE");
      return data.name === path && data.bucketId === config.bucket && typeof data.size === "number"
        ? { size: data.size }
        : null;
    });
  }
  download(path: string, originalFileName: string) {
    return this.perform("download", async (storage, config) => {
      const { data, error } = await storage
        .from(config.bucket)
        .createSignedUrl(path, 600, { download: originalFileName });
      if (error) throw error;
      if (!data) throw new ArtworkStorageFailure("STORAGE_UNAVAILABLE");
      // The pinned SDK encodes URLSearchParams a second time; set this parameter once.
      const url = new URL(data.signedUrl);
      url.searchParams.set("download", originalFileName);
      return url.href;
    });
  }
  remove(path: string) {
    return this.perform("remove", async (storage, config) => {
      const { error } = await storage.from(config.bucket).remove([path]);
      if (error) throw error;
    });
  }
}
