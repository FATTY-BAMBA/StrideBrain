import { artworkApproval, tradeTemplate } from "@/modules/trade-templates/domain/template";
import type { ClosedJobFinancials } from "@/modules/economics/domain/closed-job-economics-service";
import type { RequestReads } from "@/repositories/ports/request-reads";
import { requestHomeSettings } from "./request-home-settings";
import { Prisma, type PrismaClient, type Project } from "../../../.generated/prisma/client";
import { AuthorizationService } from "@/modules/authorization/authorization-service";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type {
  ClosedJobRecord,
  HomeDecisionSource,
  HomeDeskRepositoryPort,
} from "@/repositories/ports/home-desk-repository";
import type {
  EconomicsLineSnapshot,
  EconomicsProjectSnapshot,
  FinancialObservationRecord,
} from "@/modules/economics/domain/contracts";
import { PrismaProjectListRepository } from "./prisma-project-list-repository";

function readableIds(context: RuntimeContext, ids: readonly string[]) {
  const authorization = new AuthorizationService();
  return ids.filter((id) => authorization.canReadProject(context, id).allowed);
}

export class PrismaHomeDeskRepository implements HomeDeskRepositoryPort {
  constructor(
    private readonly database: PrismaClient,
    private readonly reads?: RequestReads,
    private readonly readSession?: Prisma.TransactionClient,
  ) {}
  async readHomeSettings(context: RuntimeContext) {
    if (!context.capabilities.has("project:read")) return null;
    if (this.reads?.owns(context)) return requestHomeSettings(this.database, this.reads, context);
    return this.database.organization.findFirst({
      where: { id: context.organizationId },
      select: { timezone: true, assistantEnabled: true },
    });
  }
  listReadableProjects(context: RuntimeContext) {
    return new PrismaProjectListRepository(this.database).listReadableProjects(context);
  }
  async listDecisionSources(
    context: RuntimeContext,
    projectIds: readonly string[],
    now: Date,
  ): Promise<readonly HomeDecisionSource[]> {
    const authorization = new AuthorizationService();
    const ids = readableIds(context, projectIds).filter(
      (id) => authorization.canCreateInternalReview(context, id).allowed,
    );
    const drafts =
      context.capabilities.has("quote:draft") && context.capabilities.has("quote:read")
        ? await this.database.project.findMany({
            where: {
              organizationId: context.organizationId,
              id: { in: readableIds(context, projectIds) },
              deletedAt: null,
              status: "ACTIVE",
              stage: { in: ["DISCOVERY", "DESIGN", "QUOTE_REVIEW"] },
              quotes: {
                none: {
                  organizationId: context.organizationId,
                  versions: { some: { organizationId: context.organizationId } },
                },
              },
            },
            select: { id: true, organizationId: true, businessKey: true },
            orderBy: { businessKey: "asc" },
          })
        : [];
    const sources: HomeDecisionSource[] = drafts.map((row) => ({
      kind: "DRAFT_QUOTE",
      organizationId: row.organizationId,
      projectId: row.id,
      key: `draft:${row.businessKey}`,
    }));
    if (artworkApproval(tradeTemplate(context.firmLists))) {
      const orderIds = readableIds(context, projectIds);
      if (orderIds.length) {
        const orders = await this.database.$queryRaw<{ id: string; businessKey: string }[]>`
          SELECT p.id,p."businessKey" FROM "Project" p WHERE p."organizationId"=${context.organizationId}
          AND p.id=ANY(${orderIds}::text[]) AND p.status='ACTIVE' AND p."deletedAt" IS NULL
          AND (p.stage IN ('CONSTRUCTION','HANDOVER') OR EXISTS(SELECT 1 FROM "Quote" q JOIN "QuoteVersion" v ON v."quoteId"=q.id AND v."organizationId"=q."organizationId" WHERE q."projectId"=p.id AND q."organizationId"=p."organizationId" AND v.status='ACCEPTED'))
          AND NOT EXISTS(SELECT 1 FROM "ArtworkVersion" a WHERE a."projectId"=p.id AND a."organizationId"=p."organizationId" AND a.approved)`;
        sources.unshift(
          ...orders.map((p) => ({
            kind: "ARTWORK" as const,
            organizationId: context.organizationId,
            projectId: p.id,
            key: `artwork:${p.businessKey}`,
          })),
        );
      }
    }
    const financialIds = readableIds(context, projectIds).filter(
      (id) => authorization.canReadCommercial(context, id, "QUOTE").allowed,
    );
    if (financialIds.length) {
      const versions = await this.database.quoteVersion.findMany({
        where: {
          organizationId: context.organizationId,
          supersededById: null,
          quote: {
            organizationId: context.organizationId,
            projectId: { in: financialIds },
            project: { deletedAt: null, status: "ACTIVE" },
          },
        },
        select: {
          id: true,
          organizationId: true,
          status: true,
          issuedAt: true,
          documentNumber: true,
          validUntil: true,
          quote: { select: { projectId: true } },
        },
        orderBy: [{ createdAt: "desc" }, { versionNumber: "desc" }, { id: "asc" }],
      });
      const current = new Set<string>();
      for (const version of versions) {
        const projectId = version.quote.projectId;
        if (
          !current.has(projectId) &&
          version.status === "DRAFT" &&
          context.capabilities.has("quote:issue")
        )
          sources.push({
            kind: "ISSUE_QUOTE",
            organizationId: version.organizationId,
            projectId,
            key: `issue:${version.id}`,
          });
        current.add(projectId);
        if (
          version.status === "ISSUED" &&
          version.issuedAt &&
          version.documentNumber &&
          version.validUntil
        )
          sources.push({
            kind: "AWAITING_CLIENT",
            organizationId: version.organizationId,
            projectId,
            key: `awaiting:${version.id}`,
            documentNumber: version.documentNumber,
            validUntil: version.validUntil.toISOString().slice(0, 10),
          });
      }
    }
    if (!ids.length) return sources;
    const rows = await this.database.proposedAction.findMany({
      where: {
        organizationId: context.organizationId,
        projectId: { in: ids },
        preparedByMembershipId: context.membershipId,
        status: "PREPARED",
        consumedAt: null,
        expiresAt: { gt: now },
        businessKey: { not: null },
        enrichmentRunId: { not: null },
        project: { organizationId: context.organizationId, deletedAt: null, status: "ACTIVE" },
      },
      select: {
        organizationId: true,
        projectId: true,
        preparedByMembershipId: true,
        businessKey: true,
        comparisonRunId: true,
        enrichmentRunId: true,
        expiresAt: true,
      },
      orderBy: { businessKey: "asc" },
    });
    return [
      ...sources,
      ...rows.flatMap((row) =>
        row.businessKey && row.enrichmentRunId && row.preparedByMembershipId && row.expiresAt
          ? [
              {
                kind: "PREPARED_REVIEW" as const,
                organizationId: row.organizationId,
                projectId: row.projectId,
                membershipId: row.preparedByMembershipId,
                key: row.businessKey,
                comparisonRunId: row.comparisonRunId,
                enrichmentRunId: row.enrichmentRunId,
                expiresAt: row.expiresAt.toISOString(),
              },
            ]
          : [],
      ),
    ];
  }
  async listComparedProjectIds(context: RuntimeContext, projectIds: readonly string[]) {
    if (!context.capabilities.has("project:compare")) return [];
    const ids = readableIds(context, projectIds);
    if (!ids.length) return [];
    const rows = await this.database.comparisonRun.findMany({
      where: {
        organizationId: context.organizationId,
        activeProjectId: { in: ids },
        status: "COMPLETED",
      },
      distinct: ["activeProjectId"],
      select: { activeProjectId: true },
    });
    return rows.map((row) => row.activeProjectId);
  }
  async listClosedJobs(
    context: RuntimeContext,
    projectIds: readonly string[],
  ): Promise<readonly ClosedJobRecord[]> {
    const ids = readableIds(context, projectIds);
    if (!ids.length) return [];
    const authorization = new AuthorizationService();
    const work = async (tx: Prisma.TransactionClient) => {
      // Structural readers fetch names/eligibility, never amounts or commercial lines.
      const rows = await tx.project.findMany({
        where: {
          organizationId: context.organizationId,
          id: { in: ids },
          deletedAt: null,
          stage: "COMPLETE",
          status: { in: ["COMPLETED", "CLOSED"] },
          completedAt: { not: null },
          actualCosts: {
            some: {
              organizationId: context.organizationId,
              authorityState: "RECONCILED_ACTUAL",
              observationType: "RECONCILED_ACTUAL_COST",
              supersededById: null,
              reconciledAt: { not: null },
            },
          },
        },
        orderBy: [{ completedAt: "desc" }, { businessKey: "asc" }],
        take: 3,
        select: {
          id: true,
          organizationId: true,
          businessKey: true,
          nameEn: true,
          nameZhTw: true,
          status: true,
          stage: true,
          completedAt: true,
          areaQuantity: true,
          areaUnit: true,
          currency: true,
          dataClassification: true,
        },
      });
      const financialRows = rows.filter(
        (row) =>
          authorization.canReadCommercial(context, row.id, "QUOTE").allowed &&
          authorization.canReadCommercial(context, row.id, "ACTUAL").allowed &&
          authorization.canReadEvidence(context, row.id).allowed,
      );
      const financials = await readFinancials(tx, context, financialRows);
      const result: ClosedJobRecord[] = rows.map((row) => ({
        id: row.id,
        organizationId: row.organizationId,
        businessKey: row.businessKey,
        nameEn: row.nameEn,
        nameZhTw: row.nameZhTw,
        status: row.status,
        stage: row.stage,
        completedAt: row.completedAt!.toISOString(),
        ...(financials.has(row.id) ? { financials: financials.get(row.id)! } : {}),
      }));
      return result;
    };
    return this.readSession
      ? work(this.readSession)
      : this.database.$transaction(work, { isolationLevel: "RepeatableRead" });
  }
}

type FinancialProject = Pick<
  Project,
  "id" | "businessKey" | "status" | "areaQuantity" | "areaUnit" | "currency" | "dataClassification"
>;
async function readFinancials(
  tx: Prisma.TransactionClient,
  context: RuntimeContext,
  projects: readonly FinancialProject[],
) {
  const result = new Map<string, ClosedJobFinancials>();
  if (!projects.length) return result;
  const organizationId = context.organizationId;
  // Pick one version of each kind per job in SQL, without loading older versions.
  const selected = await tx.$queryRaw<
    { projectId: string; quoteId: string | null; actualId: string | null }[]
  >`
    SELECT p.id AS "projectId", q.id AS "quoteId", a.id AS "actualId" FROM "Project" p
    LEFT JOIN LATERAL (
      SELECT v.id FROM "QuoteVersion" v JOIN "Quote" q ON q.id=v."quoteId" AND q."organizationId"=${organizationId}
      WHERE q."projectId"=p.id AND v."organizationId"=${organizationId} AND v."supersededById" IS NULL
        AND v."authorityState"='APPROVED_COMMERCIAL' AND v."observationType"='QUOTED_PRICE'
      ORDER BY v."approvedAt" DESC NULLS LAST, v."versionNumber" DESC, v.id ASC LIMIT 1
    ) q ON true
    LEFT JOIN LATERAL (
      SELECT v.id FROM "ProjectCostVersion" v
      WHERE v."projectId"=p.id AND v."organizationId"=${organizationId} AND v."supersededById" IS NULL
        AND v."authorityState"='RECONCILED_ACTUAL' AND v."observationType"='RECONCILED_ACTUAL_COST' AND v."reconciledAt" IS NOT NULL
      ORDER BY v."reconciledAt" DESC, v."versionNumber" DESC, v.id ASC LIMIT 1
    ) a ON true
    WHERE p."organizationId"=${organizationId} AND p.id IN (${Prisma.join(projects.map((p) => p.id))}) AND p."deletedAt" IS NULL
  `;
  const quotes = await tx.quoteVersion.findMany({
    where: { organizationId, id: { in: selected.flatMap((s) => (s.quoteId ? [s.quoteId] : [])) } },
    include: { items: { where: { organizationId }, orderBy: { lineNumber: "asc" } } },
  });
  const actuals = await tx.projectCostVersion.findMany({
    where: {
      organizationId,
      id: { in: selected.flatMap((s) => (s.actualId ? [s.actualId] : [])) },
    },
    include: { lines: { where: { organizationId }, orderBy: { lineNumber: "asc" } } },
  });
  const subjectIds = [
    ...quotes.flatMap((q) => [q.id, ...q.items.map((l) => l.id)]),
    ...actuals.flatMap((a) => [a.id, ...a.lines.map((l) => l.id)]),
  ];
  const evidence = await tx.evidenceReference.findMany({
    where: {
      organizationId,
      subjectId: { in: subjectIds },
      subjectType: { in: ["QUOTE_VERSION", "QUOTE_ITEM", "PROJECT_COST_VERSION", "COST_LINE"] },
    },
    select: { id: true, subjectType: true, subjectId: true },
  });
  const conflicts = await tx.evidenceConflict.findMany({
    where: {
      organizationId,
      status: "OPEN",
      OR: [
        { primaryEvidenceId: { in: evidence.map((row) => row.id) } },
        { conflictingEvidenceId: { in: evidence.map((row) => row.id) } },
      ],
    },
    select: { id: true, primaryEvidenceId: true, conflictingEvidenceId: true },
  });
  for (const project of projects) {
    if (!project.areaQuantity || !project.areaUnit) continue;
    const projectId = project.id;
    const chosen = selected.find((s) => s.projectId === projectId);
    const quote = quotes.find((q) => q.id === chosen?.quoteId) ?? null;
    const actual = actuals.find((a) => a.id === chosen?.actualId) ?? null;
    const references = (subjectType: string, subjectId: string) =>
      evidence
        .filter((row) => row.subjectType === subjectType && row.subjectId === subjectId)
        .map((row) => row.id);
    const snapshot: EconomicsProjectSnapshot = {
      internalId: project.id,
      businessKey: project.businessKey,
      status: project.status,
      areaValue: project.areaQuantity.toString(),
      areaUnit: project.areaUnit,
      currency: project.currency,
      dataClassification: project.dataClassification,
      evidenceReferenceIds: [],
    };
    const mapRecord = (
      row: NonNullable<typeof quote> | NonNullable<typeof actual>,
      kind: "QUOTE_VERSION" | "PROJECT_COST_VERSION",
    ): FinancialObservationRecord => {
      const lines: EconomicsLineSnapshot[] =
        "items" in row
          ? row.items
              .filter((line) => line.kind !== "NOTE")
              .map((line) => ({
                ...(row.documentFormatVersion === 2
                  ? {
                      quoteCalculation: {
                        kind:
                          line.kind === "PERCENTAGE" ? ("PERCENTAGE" as const) : ("ITEM" as const),
                        ...(line.percentage !== null
                          ? { percentage: line.percentage.toString() }
                          : {}),
                      },
                    }
                  : {}),
                id: line.id,
                subjectType: "QUOTE_ITEM",
                lineNumber: line.lineNumber,
                categoryId: line.categoryId ?? "",
                amount: line.amount.toString(),
                quantity: line.quantity.toString(),
                unitRate: line.unitPrice.toString(),
                unit: line.unit,
                authorityState: line.authorityState,
                evidenceReferenceIds: references("QUOTE_ITEM", line.id),
              }))
          : row.lines.map((line) => ({
              id: line.id,
              subjectType: "COST_LINE",
              lineNumber: line.lineNumber,
              categoryId: line.categoryId,
              amount: line.amount.toString(),
              quantity: line.quantity.toString(),
              unitRate: line.unitCost.toString(),
              unit: line.unit,
              authorityState: line.authorityState,
              evidenceReferenceIds: references("COST_LINE", line.id),
            }));
      const evidenceReferenceIds = references(kind, row.id);
      const allIds = [
        ...evidenceReferenceIds,
        ...lines.flatMap((line) => line.evidenceReferenceIds),
      ];
      return {
        id: row.id,
        projectId,
        projectKey: project.businessKey,
        recordKey: row.id,
        versionNumber: row.versionNumber,
        subjectType: kind,
        ...("documentFormatVersion" in row && row.documentFormatVersion === 2
          ? { quoteDocument: { discountAmount: row.discountAmount.toString() } }
          : {}),
        observationType: row.observationType,
        authorityState: row.authorityState,
        currency: row.currency,
        totalAmount: ("amountBeforeTax" in row
          ? row.amountBeforeTax
          : row.totalDirectCost
        ).toString(),
        conflictIds: conflicts
          .filter(
            (conflict) =>
              allIds.includes(conflict.primaryEvidenceId) ||
              allIds.includes(conflict.conflictingEvidenceId),
          )
          .map((conflict) => conflict.id),
        evidenceReferenceIds,
        dataClassification: project.dataClassification,
        lines,
      };
    };
    result.set(project.id, {
      project: snapshot,
      quote: quote ? mapRecord(quote, "QUOTE_VERSION") : null,
      actual: actual ? mapRecord(actual, "PROJECT_COST_VERSION") : null,
    });
  }
  return result;
}
