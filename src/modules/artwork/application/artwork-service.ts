import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type {
  ArtworkRepositoryPort,
  ArtworkCommand,
} from "@/repositories/ports/artwork-repository";
import type { ArtworkStoragePort } from "@/repositories/ports/artwork-storage";
import { fileMetadata, httpsLink, safeFileName, mayWriteArtwork } from "../domain/policy";
export class ArtworkService {
  constructor(
    private readonly repository: ArtworkRepositoryPort,
    private readonly storage: () => ArtworkStoragePort,
    readonly maxBytes: number,
  ) {}
  read(c: RuntimeContext, key: string) {
    return this.repository.read(c, key);
  }
  async execute(c: RuntimeContext, key: string, raw: unknown) {
    if (!raw || typeof raw !== "object" || !key || key.length > 200)
      return { kind: "INVALID" as const };
    const v = raw as Record<string, unknown>;
    if (v.operation === "download") {
      const view = await this.repository.read(c, key),
        version = view?.versions.find((r) => r.id === v.versionId);
      if (!version || version.removalRequestedAt || version.removedAt)
        return { kind: "UNAVAILABLE" as const };
      return {
        kind: "DOWNLOAD" as const,
        url:
          version.externalUrl ??
          (await this.storage().download(version.objectPath!, version.fileName)),
      };
    }
    if (!mayWriteArtwork(c)) return { kind: "UNAVAILABLE" as const };
    if (typeof v.idempotencyKey !== "string" || !/^[a-zA-Z0-9-]{16,100}$/.test(v.idempotencyKey))
      return { kind: "INVALID" as const };
    const command: ArtworkCommand = {
      operation: v.operation as ArtworkCommand["operation"],
      idempotencyKey: v.idempotencyKey,
    };
    if (v.operation === "prepare") {
      const meta = fileMetadata(v, this.maxBytes);
      if (!meta) return { kind: "INVALID" as const };
      Object.assign(command, meta);
      const result = await this.repository.mutate(c, key, command);
      if (result.kind !== "SAVED") return result;
      return {
        kind: "UPLOAD" as const,
        versionId: result.versionId,
        ...(await this.storage().upload(result.path!)),
      };
    }
    if (v.operation === "link") {
      const url = httpsLink(v.externalUrl),
        name = safeFileName(v.fileName);
      if (!url || !name) return { kind: "INVALID" as const };
      command.externalUrl = url;
      command.fileName = name;
    } else {
      if (
        !["complete", "cancel", "approve", "unapprove", "remove"].includes(String(v.operation)) ||
        typeof v.versionId !== "string" ||
        v.versionId.length > 100
      )
        return { kind: "INVALID" as const };
      command.versionId = v.versionId;
      if (v.operation === "complete") {
        const pending = await this.repository.pending(c, key, v.versionId);
        if (!pending) return { kind: "UNAVAILABLE" as const };
        const object = await this.storage().info(pending.objectPath);
        if (!object || object.size !== pending.sizeBytes) return { kind: "INCOMPLETE" as const };
        command.verifiedPath = pending.objectPath;
      }
      if (v.operation === "unapprove") {
        if (typeof v.reason !== "string" || !v.reason.trim() || v.reason.length > 1000)
          return { kind: "INVALID" as const };
        command.reason = v.reason.trim();
      }
    }
    const result = await this.repository.mutate(c, key, command);
    if (result.kind === "SAVED" && command.operation === "remove") {
      await this.storage().remove(result.path!);
      return this.repository.mutate(c, key, {
        operation: "removed",
        versionId: result.versionId,
        idempotencyKey: `${command.idempotencyKey}-removed`,
      });
    }
    return result;
  }
}
