import "server-only";
import { safeErrorEvent, validRequestId } from "@/lib/telemetry/event";
import { sendErrorEvent } from "@/lib/telemetry/sentry";
export type StorageOperation = "upload" | "download" | "info" | "remove";
const providerCodes = new Set([
  "NoSuchBucket",
  "NoSuchKey",
  "NoSuchUpload",
  "InvalidJWT",
  "InvalidSignature",
  "AccessDenied",
  "ResourceAlreadyExists",
  "KeyAlreadyExists",
  "BucketAlreadyExists",
  "EntityTooLarge",
  "InvalidRequest",
  "InvalidMimeType",
  "InvalidKey",
  "InvalidBucketName",
  "InternalError",
  "DatabaseError",
  "DatabaseTimeout",
  "LockTimeout",
  "SignatureDoesNotMatch",
  "ExpiredToken",
  "InvalidUploadId",
  "InvalidUploadSignature",
  "MissingParameter",
  "MissingPart",
  "SlowDown",
  "TenantNotFound",
  "S3Error",
  "NoContentProvided",
]);
export class ArtworkStorageFailure extends Error {
  constructor(readonly code: "STORAGE_CONFIGURATION_REQUIRED" | "STORAGE_UNAVAILABLE") {
    super(code);
  }
}
const reported = new WeakSet<ArtworkStorageFailure>();
export async function reportArtworkStorageFailure(
  error: unknown,
  operation: StorageOperation,
  requestId: string,
) {
  const failure =
    error instanceof ArtworkStorageFailure
      ? error
      : new ArtworkStorageFailure("STORAGE_UNAVAILABLE");
  if (reported.has(failure)) return failure;
  reported.add(failure);
  const provider = error && typeof error === "object" ? (error as Record<string, unknown>) : {};
  const status =
    typeof provider.status === "number" &&
    Number.isInteger(provider.status) &&
    provider.status >= 100 &&
    provider.status <= 599
      ? provider.status
      : null;
  const code =
    typeof provider.code === "string" && providerCodes.has(provider.code) ? provider.code : null;
  const event = {
    event: "ARTWORK_STORAGE_FAILURE",
    code: failure.code,
    operation,
    status,
    providerCode: code,
    requestId: validRequestId(requestId) ? requestId : crypto.randomUUID(),
  };
  console.error(JSON.stringify(event));
  const safe = safeErrorEvent(
    new Error(failure.code),
    event.requestId,
    process.env.NEXT_PUBLIC_STRIDEBRAIN_ENV ?? "development",
    process.env.VERCEL_GIT_COMMIT_SHA,
  );
  await sendErrorEvent({ ...safe, tags: { ...safe.tags, ...event } });
  return failure;
}
export function artworkStorageOperation(input: unknown): StorageOperation | null {
  const op =
    input && typeof input === "object" ? (input as Record<string, unknown>).operation : null;
  return op === "prepare"
    ? "upload"
    : op === "complete"
      ? "info"
      : op === "download" || op === "remove"
        ? op
        : null;
}
