import "server-only";
export function artworkStorageConfiguration(env: Record<string, string | undefined> = process.env) {
  try {
    const url = new URL(env.STRIDEBRAIN_STORAGE_URL ?? "");
    const key = env.STRIDEBRAIN_STORAGE_KEY;
    const bucket = env.STRIDEBRAIN_STORAGE_BUCKET;
    if (
      (url.protocol !== "https:" &&
        !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== "/" ||
      !key ||
      !/^[\x21-\x7e]+$/.test(key) ||
      !bucket ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(bucket)
    )
      return null;
    return { base: url.origin, key, bucket };
  } catch {
    return null;
  }
}
export function artworkStorageConfigured() {
  return artworkStorageConfiguration() !== null;
}
