import type { RuntimeContext } from "@/modules/runtime-context/contracts";
export function mayWriteArtwork(context: RuntimeContext) {
  return (
    context.capabilities.has("project:read") &&
    context.capabilities.has("project:update") &&
    ["ORGANIZATION_ADMIN", "PROJECT_MANAGER_ESTIMATOR"].includes(context.role)
  );
}
export function httpsLink(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}
export function safeFileName(value: unknown): string | null {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > 200 ||
    /[\u0000-\u001f\u007f]/.test(value)
  )
    return null;
  return (
    value
      .replace(/[^\p{L}\p{N}._ -]/gu, "_")
      .replace(/^\.+/, "_")
      .trim() || "file"
  );
}
export function fileMetadata(raw: unknown, maxBytes: number) {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>,
    fileName = safeFileName(v.fileName);
  return fileName &&
    Number.isSafeInteger(v.sizeBytes) &&
    Number(v.sizeBytes) > 0 &&
    Number(v.sizeBytes) <= maxBytes
    ? {
        fileName: String(v.fileName).trim(),
        sizeBytes: Number(v.sizeBytes),
        mimeType:
          typeof v.mimeType === "string" &&
          /^[\w.+-]+\/[\w.+-]+$/.test(v.mimeType) &&
          v.mimeType.length <= 200
            ? v.mimeType
            : "application/octet-stream",
      }
    : null;
}

export function artworkObjectPath(
  organizationId: string,
  projectId: string,
  versionId: string,
  fileName: string,
): string {
  const extension = /\.[A-Za-z0-9]{1,10}$/.exec(fileName)?.[0] ?? "";
  return `org/${organizationId}/orders/${projectId}/${versionId}/file${extension}`;
}
