import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { TradeTemplate } from "@/modules/trade-templates/domain/template";
export type ArtworkVersionRecord = {
  id: string;
  versionNumber: number;
  fileName: string;
  mimeType: string | null;
  sizeBytes: number | null;
  externalUrl: string | null;
  objectPath: string | null;
  uploadedBy: string;
  createdAt: string;
  approved: boolean;
  approvedBy: string | null;
  approvedAt: string | null;
  removalRequestedAt: string | null;
  removedAt: string | null;
};
export type ArtworkView = {
  projectId: string;
  reference: string;
  stage: string;
  clientName: string;
  template: TradeTemplate;
  values: Record<string, string>;
  versions: ArtworkVersionRecord[];
  canWrite: boolean;
  canRemove: boolean;
};
export type ArtworkCommand = {
  operation:
    "prepare" | "complete" | "cancel" | "link" | "approve" | "unapprove" | "remove" | "removed";
  idempotencyKey: string;
  versionId?: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  externalUrl?: string;
  reason?: string;
  verifiedPath?: string;
};
export type ArtworkMutation =
  | { kind: "SAVED"; versionId: string; path?: string }
  | { kind: "UNAVAILABLE" | "CONFLICT" | "APPROVED" | "INVALID" };
export type PendingArtwork = {
  id: string;
  objectPath: string;
  sizeBytes: number;
  fileName: string;
  mimeType: string;
};
export interface ArtworkRepositoryPort {
  read(context: RuntimeContext, key: string): Promise<ArtworkView | null>;
  pending(context: RuntimeContext, key: string, id: string): Promise<PendingArtwork | null>;
  mutate(context: RuntimeContext, key: string, input: ArtworkCommand): Promise<ArtworkMutation>;
}
