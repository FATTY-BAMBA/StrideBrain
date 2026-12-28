import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { AuthorizationService } from "@/modules/authorization/authorization-service";
import { artworkApproval, tradeTemplate } from "@/modules/trade-templates/domain/template";
import { Prisma, type PrismaClient } from "../../../.generated/prisma/client";
import type { PrismaProjectWorkspaceDatabase } from "./prisma-project-workspace-repository";

type Row = NonNullable<Awaited<ReturnType<PrismaProjectWorkspaceDatabase["project"]["findFirst"]>>>;
/** Database implementation of the workspace projection. Its relations are one SQL read. */
export function projectWorkspaceDatabase(
  db: PrismaClient,
  overview?: RuntimeContext,
): PrismaProjectWorkspaceDatabase {
  const project = {
    async findFirst(args: unknown): Promise<Row | null> {
      const { where } = args as { where: { id: string; organizationId: string; deletedAt: null } };
      if (Object.keys(where).some((key) => !["id", "organizationId", "deletedAt"].includes(key)))
        throw new Error("UNSUPPORTED_PROJECT_FILTER");
      if (!where.id || !where.organizationId || where.deletedAt !== null)
        throw new Error("PROJECT_SCOPE_REQUIRED");
      const organizationId = where.organizationId;
      // Overview adds only the bounded inputs to the list decision, in the same scoped read.
      const auth = new AuthorizationService();
      if (
        overview &&
        (overview.organizationId !== organizationId ||
          !auth.canReadProject(overview, where.id).allowed)
      )
        return null;
      const template = tradeTemplate(overview?.firmLists);
      const fields = overview
        ? Prisma.sql`
        (SELECT v.status FROM "QuoteVersion" v JOIN "Quote" q ON q.id=v."quoteId" AND q."organizationId"=p."organizationId"
          WHERE q."projectId"=p.id AND v."organizationId"=p."organizationId" AND v."supersededById" IS NULL AND v."authorityState"<>'SUPERSEDED'
          ORDER BY v."versionNumber" DESC, v."createdAt" DESC LIMIT 1) AS "quoteStatus",
        NOT EXISTS(SELECT 1 FROM "Quote" q JOIN "QuoteVersion" v ON v."quoteId"=q.id AND v."organizationId"=q."organizationId"
          WHERE q."organizationId"=p."organizationId" AND q."projectId"=p.id) AS "noVersions",
        (${!!artworkApproval(template)} AND (p.stage IN ('CONSTRUCTION','HANDOVER') OR EXISTS(
          SELECT 1 FROM "Quote" q JOIN "QuoteVersion" v ON v."quoteId"=q.id AND v."organizationId"=q."organizationId"
          WHERE q."organizationId"=p."organizationId" AND q."projectId"=p.id AND v.status='ACCEPTED'))
          AND NOT EXISTS(SELECT 1 FROM "ArtworkVersion" a WHERE a."projectId"=p.id AND a."organizationId"=p."organizationId" AND a.approved)) AS "needsArtwork",
        (SELECT jsonb_build_object('key',a."businessKey",'comparisonRunId',a."comparisonRunId",'enrichmentRunId',a."enrichmentRunId",'expiresAt',a."expiresAt",'membershipId',a."preparedByMembershipId")
          FROM "ProposedAction" a WHERE ${!!template.comparisonType && auth.canCreateInternalReview(overview, where.id).allowed}
          AND a."organizationId"=p."organizationId" AND a."projectId"=p.id AND a."preparedByMembershipId"=${overview.membershipId}
          AND a.status='PREPARED' AND a."consumedAt" IS NULL AND a."expiresAt">CURRENT_TIMESTAMP
          AND a."businessKey" IS NOT NULL AND a."enrichmentRunId" IS NOT NULL ORDER BY a."businessKey" LIMIT 1) AS review,
        (SELECT jsonb_build_object('id',v.id,'status',v.status) FROM "QuoteVersion" v JOIN "Quote" q ON q.id=v."quoteId" AND q."organizationId"=p."organizationId"
          WHERE ${auth.canReadCommercial(overview, where.id, "QUOTE").allowed} AND q."projectId"=p.id AND v."organizationId"=p."organizationId" AND v."supersededById" IS NULL
          ORDER BY v."createdAt" DESC,v."versionNumber" DESC,v.id LIMIT 1) AS latest,
        (SELECT jsonb_build_object('id',v.id,'documentNumber',v."documentNumber",'validUntil',v."validUntil")
          FROM "QuoteVersion" v JOIN "Quote" q ON q.id=v."quoteId" AND q."organizationId"=p."organizationId"
          WHERE ${auth.canReadCommercial(overview, where.id, "QUOTE").allowed} AND q."projectId"=p.id AND v."organizationId"=p."organizationId" AND v."supersededById" IS NULL
          AND v.status='ISSUED' AND v."issuedAt" IS NOT NULL AND v."documentNumber" IS NOT NULL AND v."validUntil" IS NOT NULL
          ORDER BY v.id LIMIT 1) AS awaiting,
      `
        : Prisma.empty;
      const [row] = await db.$queryRaw<Row[]>`
        SELECT ${fields} p.id, p."organizationId", p."businessKey", p."nameEn", p."nameZhTw", p.status, p.stage,
          p."templateValues", p."templateSnapshot", p."comparisonClass", p.subtype, p."locationCity", p."locationDistrict", p."areaQuantity"::text,
          p."areaUnit", p.currency, p."programmeWeeks"::text, p."targetCompletionAt", p."metadataAuthority", p."dataClassification",
          jsonb_build_object('businessKey',c."businessKey",'nameEn',c."nameEn",'nameZhTw',c."nameZhTw") AS client,
          COALESCE((SELECT jsonb_agg(a.value ORDER BY a."createdAt") FROM (
            SELECT a."createdAt", jsonb_build_object('membership',jsonb_build_object('person',
              jsonb_build_object('businessKey',r."businessKey",'nameEn',r."nameEn",'nameZhTw',r."nameZhTw"))) AS value
            FROM "ProjectAssignment" a JOIN "Membership" m ON m.id=a."membershipId" AND m."organizationId"=${organizationId}
              JOIN "Person" r ON r.id=m."personId" AND r."organizationId"=${organizationId}
            WHERE a."projectId"=p.id AND a."organizationId"=${organizationId} AND m.active AND m.role='PROJECT_MANAGER_ESTIMATOR'
              AND r.active ORDER BY a."createdAt" ASC LIMIT 1
          ) a), '[]'::jsonb) AS assignments,
          COALESCE((SELECT jsonb_agg(jsonb_build_object('categoryId',s."categoryId",'labelEn',s."labelEn",'labelZhTw',s."labelZhTw",'sourceState',s."sourceState") ORDER BY s."categoryId")
            FROM "ProjectScope" s WHERE s."projectId"=p.id AND s."organizationId"=${organizationId}), '[]'::jsonb) AS scopes,
          COALESCE((SELECT jsonb_agg(jsonb_build_object('relationship',ps.relationship,'supplier',jsonb_build_object(
              'businessKey',s."businessKey",'nameEn',s."nameEn",'nameZhTw',s."nameZhTw",'categoryId',s."categoryId")) ORDER BY s."businessKey")
            FROM "ProjectSupplier" ps JOIN "Supplier" s ON s.id=ps."supplierId" AND s."organizationId"=${organizationId}
            WHERE ps."projectId"=p.id AND ps."organizationId"=${organizationId}), '[]'::jsonb) AS "projectSuppliers",
          COALESCE((SELECT jsonb_agg(jsonb_build_object('relationship',pm.relationship,'material',jsonb_build_object(
              'businessKey',m."businessKey",'nameEn',m."nameEn",'nameZhTw',m."nameZhTw",'categoryId',m."categoryId")) ORDER BY m."businessKey")
            FROM "ProjectMaterial" pm JOIN "Material" m ON m.id=pm."materialId" AND m."organizationId"=${organizationId}
            WHERE pm."projectId"=p.id AND pm."organizationId"=${organizationId}), '[]'::jsonb) AS "projectMaterials"
        FROM "Project" p JOIN "Client" c ON c.id=p."clientId" AND c."organizationId"=${organizationId}
        WHERE p.id=${where.id} AND p."organizationId"=${organizationId} AND p."deletedAt" IS NULL
        LIMIT 1
      `;
      return row
        ? {
            ...row,
            areaQuantity:
              row.areaQuantity === null ? null : new Prisma.Decimal(row.areaQuantity.toString()),
            programmeWeeks:
              row.programmeWeeks === null
                ? null
                : new Prisma.Decimal(row.programmeWeeks.toString()),
          }
        : null;
    },
  };
  return new Proxy(db, {
    get(target, key) {
      return key === "project" ? project : Reflect.get(target, key);
    },
  }) as unknown as PrismaProjectWorkspaceDatabase;
}
