import { tradeTemplate } from "@/modules/trade-templates/domain/template";
import { Prisma, type PrismaClient } from "../../../.generated/prisma/client";
import { AuthorizationService } from "@/modules/authorization/authorization-service";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import {
  literalSearchPattern,
  PROJECT_PAGE_SIZE,
  type ProjectListQuery,
} from "@/modules/projects/domain/project-list-query";
import { stageGroups } from "@/modules/projects/domain/stage-groups";
import type { ProjectStage } from "@/modules/projects/domain/job-input";
import type {
  PagedProjectsRepository,
  PagedProjectRecord,
} from "@/repositories/ports/paged-projects-repository";

/** Two bounded reads. Ordering reads decision metadata, never amounts or comparison results. */
export class PrismaPagedProjectsRepository implements PagedProjectsRepository {
  constructor(private readonly database: PrismaClient) {}
  async readPage(context: RuntimeContext, query: ProjectListQuery, now: Date) {
    if (!context.capabilities.has("project:read")) throw new Error("PROJECT_UNAVAILABLE");
    const authorization = new AuthorizationService();
    const ids = [...(context.assignedProjectIds ?? [])].filter(
      (id) => authorization.canReadProject(context, id).allowed,
    );
    const scope =
      context.role === "ORGANIZATION_ADMIN"
        ? Prisma.sql`true`
        : ids.length
          ? Prisma.sql`p.id IN (${Prisma.join(ids)})`
          : Prisma.sql`false`;
    const where = Prisma.sql`p."organizationId"=${context.organizationId} AND p."deletedAt" IS NULL AND ${scope}`;
    const pattern = literalSearchPattern(query.search);
    const template = JSON.stringify(tradeTemplate(context.firmLists));
    const fieldMatches = Prisma.sql`EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN p.stage='COMPLETE' OR p.status IN ('COMPLETED','CLOSED','ARCHIVED') THEN COALESCE(p."templateSnapshot",${template}::jsonb) ELSE ${template}::jsonb END -> 'fields') f WHERE NOT (f->>'hidden')::boolean AND NOT (f ? 'binding') AND f->>'key' NOT IN ('paymentStatus','invoiceStatus') AND ((p."templateValues"->>(f->>'key')) ILIKE ${pattern} ESCAPE chr(92) OR EXISTS(SELECT 1 FROM jsonb_array_elements(COALESCE(f->'choices','[]'::jsonb)) choice WHERE choice->>'key'=p."templateValues"->>(f->>'key') AND (choice->>'labelEn' ILIKE ${pattern} ESCAPE chr(92) OR choice->>'labelZhTw' ILIKE ${pattern} ESCAPE chr(92)))))`;
    const matches = Prisma.sql`(p."nameEn" ILIKE ${pattern} ESCAPE chr(92) OR p."nameZhTw" ILIKE ${pattern} ESCAPE chr(92) OR p."businessKey" ILIKE ${pattern} ESCAPE chr(92) OR ${fieldMatches})`;
    const counts = await this.database.$queryRaw<
      { stage: ProjectStage; count: number; matched: number }[]
    >(Prisma.sql`
      SELECT p.stage, count(*)::int AS count, count(*) FILTER (WHERE ${matches})::int AS matched
      FROM "Project" p
      WHERE ${where} GROUP BY p.stage
    `);
    const group = stageGroups.find((group) => group.key === query.group);
    const view = query.search
      ? matches
      : group
        ? Prisma.sql`p.stage::text IN (${Prisma.join(group.stages)})`
        : Prisma.sql`p.stage <> 'COMPLETE'`;
    const actionIds = ids.filter(
      (id) => authorization.canCreateInternalReview(context, id).allowed,
    );
    const mayReview =
      context.capabilities.has("action:internal-review:create") &&
      context.capabilities.has("action:internal-review:propose");
    const actionScope = !mayReview
      ? Prisma.sql`false`
      : context.role === "ORGANIZATION_ADMIN"
        ? Prisma.sql`true`
        : actionIds.length
          ? Prisma.sql`p.id IN (${Prisma.join(actionIds)})`
          : Prisma.sql`false`;
    const mayQuote = context.capabilities.has("quote:read");
    const client = context.capabilities.has("client:read");
    const clientName = client
      ? context.locale === "zh-TW"
        ? Prisma.sql`c."nameZhTw"`
        : Prisma.sql`c."nameEn"`
      : Prisma.sql`NULL::text`;
    const clientJoin = client
      ? Prisma.sql`LEFT JOIN "Client" c ON c.id=p."clientId" AND c."organizationId"=${context.organizationId}`
      : Prisma.empty;
    const rows = await this.database.$queryRaw<PagedProjectRecord[]>(Prisma.sql`
      SELECT p."templateValues", p."templateSnapshot", p.id, p."organizationId", p."businessKey", p."nameEn", p."nameZhTw", p.status, p.stage, p."completedAt", ${clientName} AS "clientName"
      FROM "Project" p ${clientJoin}
      WHERE ${where} AND ${view}
      ORDER BY CASE WHEN p.stage IN ('DISCOVERY','DESIGN') THEN 0 WHEN p.stage='QUOTE_REVIEW' THEN 1 WHEN p.stage IN ('APPROVED','PROCUREMENT') THEN 2 WHEN p.stage IN ('CONSTRUCTION','HANDOVER') THEN 3 ELSE 4 END,
      CASE WHEN p.stage='COMPLETE' THEN p."completedAt" END DESC NULLS LAST,
      CASE WHEN p.status <> 'ACTIVE' OR p.stage='COMPLETE' THEN 99
        WHEN ${actionScope} AND EXISTS (
          SELECT 1 FROM "ProposedAction" a WHERE a."organizationId"=${context.organizationId} AND a."projectId"=p.id
          AND a."preparedByMembershipId"=${context.membershipId} AND a.status='PREPARED' AND a."consumedAt" IS NULL
          AND a."expiresAt">${now} AND a."businessKey" IS NOT NULL AND a."enrichmentRunId" IS NOT NULL
        ) THEN 0
        WHEN ${mayQuote && context.capabilities.has("quote:issue")} AND (
          SELECT v.status FROM "QuoteVersion" v JOIN "Quote" q ON q.id=v."quoteId" AND q."organizationId"=${context.organizationId}
          WHERE q."projectId"=p.id AND v."organizationId"=${context.organizationId} AND v."supersededById" IS NULL
          ORDER BY v."createdAt" DESC, v."versionNumber" DESC, v.id ASC LIMIT 1
        )='DRAFT' THEN 2
        WHEN ${mayQuote} AND EXISTS (
          SELECT 1 FROM "QuoteVersion" v JOIN "Quote" q ON q.id=v."quoteId" AND q."organizationId"=${context.organizationId}
          WHERE q."projectId"=p.id AND v."organizationId"=${context.organizationId} AND v."supersededById" IS NULL
          AND v.status='ISSUED' AND v."issuedAt" IS NOT NULL AND v."documentNumber" IS NOT NULL AND v."validUntil" IS NOT NULL
        ) THEN 3
        WHEN ${mayQuote && context.capabilities.has("quote:draft")} AND p.stage IN ('DISCOVERY','DESIGN','QUOTE_REVIEW') AND NOT EXISTS (
          SELECT 1 FROM "QuoteVersion" v JOIN "Quote" q ON q.id=v."quoteId" AND q."organizationId"=${context.organizationId}
          WHERE q."projectId"=p.id AND v."organizationId"=${context.organizationId}
        ) THEN 4 ELSE 99 END,
      p."businessKey" ASC
      LIMIT ${PROJECT_PAGE_SIZE} OFFSET ${(query.page - 1) * PROJECT_PAGE_SIZE}
    `);
    return { counts, rows };
  }
}
