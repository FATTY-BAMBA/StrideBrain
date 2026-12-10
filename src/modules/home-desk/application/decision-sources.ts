import { AuthorizationService } from "@/modules/authorization/authorization-service";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { ProjectEntryDTO } from "@/modules/projects/application/list-authorized-projects";
import type { ProjectListRecord } from "@/repositories/ports/project-list-repository";
import type { HomeDecisionSource } from "@/repositories/ports/home-desk-repository";
import type { StructuredEconomicsClaimDTO } from "@/modules/economics/domain/contracts";

export type HomeDecision = Readonly<{
  key: string;
  kind:
    | "ARTWORK"
    | "CONFIRM_REVIEW"
    | "REVIEW_QUOTE"
    | "ISSUE_QUOTE"
    | "AWAITING_CLIENT"
    | "DRAFT_QUOTE";
  project: ProjectEntryDTO;
  documentNumber?: string;
  validUntil?: string;
  canAccept?: boolean;
  comparisonHint?: "NOT_RUN" | "OUT_OF_DATE";
  claim?: StructuredEconomicsClaimDTO | undefined;
  additionalFindingCount?: number | undefined;
  comparisonRunId?: string | undefined;
  enrichmentRunId?: string | undefined;
  proposalKey?: string | undefined;
  selectedProjectKeys?: readonly string[] | undefined;
}>;
export const decisionPriority = {
  ARTWORK: -1,
  CONFIRM_REVIEW: 0,
  REVIEW_QUOTE: 1,
  ISSUE_QUOTE: 2,
  AWAITING_CLIENT: 3,
  DRAFT_QUOTE: 4,
} as const;

/** Shared permission-preserving decision rows, before Home findings and its display limit. */
export function decisionsFromSources(
  context: RuntimeContext,
  records: readonly ProjectListRecord[],
  proposals: readonly HomeDecisionSource[],
  now: Date,
  authorization = new AuthorizationService(),
): HomeDecision[] {
  const active = records.filter(
    (row) =>
      row.status === "ACTIVE" &&
      row.organizationId === context.organizationId &&
      authorization.canReadProject(context, row.id).allowed,
  );
  const entry = (row: ProjectListRecord): ProjectEntryDTO => ({
    businessKey: row.businessKey,
    name: context.locale === "zh-TW" ? row.nameZhTw : row.nameEn,
    stage: row.stage,
    active: row.status === "ACTIVE",
  });
  const decisions: HomeDecision[] = [];
  for (const proposal of proposals) {
    const job = active.find((row) => row.id === proposal.projectId);
    if (proposal.kind === "ARTWORK") {
      if (job && proposal.organizationId === context.organizationId)
        decisions.push({ key: proposal.key, kind: "ARTWORK", project: entry(job) });
      continue;
    }
    if (proposal.kind === "ISSUE_QUOTE" || proposal.kind === "AWAITING_CLIENT") {
      if (
        job &&
        proposal.organizationId === context.organizationId &&
        authorization.canReadCommercial(context, job.id, "QUOTE").allowed &&
        (proposal.kind !== "ISSUE_QUOTE" || context.capabilities.has("quote:issue"))
      )
        decisions.push({
          key: proposal.key,
          kind: proposal.kind,
          project: entry(job),
          ...(proposal.kind === "AWAITING_CLIENT"
            ? {
                documentNumber: proposal.documentNumber,
                validUntil: proposal.validUntil,
                canAccept: context.capabilities.has("project:update"),
              }
            : {}),
        });
      continue;
    }
    if (proposal.kind === "DRAFT_QUOTE") {
      if (
        job &&
        proposal.organizationId === context.organizationId &&
        context.capabilities.has("quote:draft") &&
        context.capabilities.has("quote:read") &&
        ["DISCOVERY", "DESIGN", "QUOTE_REVIEW"].includes(job.stage)
      )
        decisions.push({ key: proposal.key, kind: "DRAFT_QUOTE", project: entry(job) });
      continue;
    }
    if (
      !job ||
      proposal.organizationId !== context.organizationId ||
      proposal.membershipId !== context.membershipId ||
      !(Date.parse(proposal.expiresAt) > now.getTime()) ||
      !authorization.canCreateInternalReview(context, job.id).allowed
    )
      continue;
    decisions.push({
      key: proposal.key,
      kind: "CONFIRM_REVIEW",
      project: entry(job),
      proposalKey: proposal.key,
      comparisonRunId: proposal.comparisonRunId,
      enrichmentRunId: proposal.enrichmentRunId,
    });
  }
  return decisions;
}
