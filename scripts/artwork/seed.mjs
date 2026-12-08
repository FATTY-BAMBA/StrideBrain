import { readFileSync } from "node:fs";
import { StorageClient } from "@supabase/storage-js";
import { assertSyntheticDatabase } from "../assert-synthetic-database.mjs";
await assertSyntheticDatabase();
const {
  STRIDEBRAIN_STORAGE_URL: url,
  STRIDEBRAIN_STORAGE_KEY: key,
  STRIDEBRAIN_STORAGE_BUCKET: bucket,
} = process.env;
if (!url || !key || !bucket) throw Error("STORAGE_CONFIGURATION_REQUIRED");
const storage = new StorageClient(
  `${url}/storage/v1`,
  { apikey: key, Authorization: `Bearer ${key}` },
  (u, options) => fetch(u, { ...options, signal: AbortSignal.timeout(15000), redirect: "error" }),
);
for (const version of [1, 2]) {
  const path = `org/org_chengguang/orders/prj_chengguang_1/artwork_chengguang_v${version}/synthetic-v${version}.pdf`;
  const bytes = readFileSync(
    new URL(`../../prisma/fixtures/artwork/synthetic-v${version}.pdf`, import.meta.url),
  );
  if (bytes.length >= 1048576) throw Error("SYNTHETIC_FILE_TOO_LARGE");
  const current = await storage.from(bucket).info(path);
  if (current.data) {
    if (current.data.size !== bytes.length) throw Error("SYNTHETIC_OBJECT_MISMATCH");
    continue;
  }
  const result = await storage
    .from(bucket)
    .upload(path, bytes, { contentType: "application/pdf", upsert: false });
  if (result.error) throw Error("SYNTHETIC_STORAGE_SEED_FAILED");
  const verified = await storage.from(bucket).info(path);
  if (verified.error || verified.data?.size !== bytes.length || verified.data?.name !== path)
    throw Error("SYNTHETIC_OBJECT_MISMATCH");
}
console.log("SYNTHETIC_ARTWORK_OBJECTS_READY");
