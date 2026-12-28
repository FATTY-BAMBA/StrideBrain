import type { PrismaClient } from "../../../.generated/prisma/client";
import type { ProjectHeaderRepositoryPort } from "@/repositories/ports/project-header-repository";
import type { HeaderAccess, HeaderRecords } from "@/modules/projects/domain/project-header";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
/** A single scoped metadata projection; no amounts, document bodies or financial line items. */
export class PrismaProjectHeaderRepository implements ProjectHeaderRepositoryPort {
  constructor(private db: Pick<PrismaClient, "$queryRaw">) {}
  async read(c: RuntimeContext, projectId: string, a: HeaderAccess): Promise<HeaderRecords | null> {
    const org = c.organizationId;
    const [row] = await this.db.$queryRaw<HeaderRecords[]>`
      WITH visible_evidence AS (
        SELECT e.id, e."staleAt" FROM "EvidenceReference" e
        WHERE ${a.evidence} AND e."organizationId"=${org}
          AND e."dataClassification"::text=ANY(${[...a.classifications]}::text[])
          AND ((e."subjectType"='PROJECT' AND e."subjectId"=${projectId}) OR EXISTS (
            SELECT 1 FROM "DocumentVersion" v JOIN "Document" d ON d.id=v."documentId" AND d."organizationId"=${org}
            WHERE v.id=e."documentVersionId" AND v."organizationId"=${org} AND d."projectId"=${projectId}))
        ORDER BY e."effectiveAt" DESC, e.id ASC LIMIT 100
      )
      SELECT p."businessKey", p."nameEn", p."nameZhTw", p.stage::text, p.status::text, p."templateSnapshot", p."templateValues"->>'deliveryDate' AS "deliveryDate",
        client."nameEn" AS "clientEn", client."nameZhTw" AS "clientZhTw",
        EXISTS (SELECT 1 FROM "ProjectAssignment" assignment
          JOIN "Membership" m ON m.id=assignment."membershipId" AND m."organizationId"=${org}
          JOIN "Person" person ON person.id=m."personId" AND person."organizationId"=${org}
          WHERE assignment."projectId"=p.id AND assignment."organizationId"=${org}
            AND m.active AND m.role='PROJECT_MANAGER_ESTIMATOR' AND person.active) AS manager,
        (SELECT count(*)::int FROM "ProjectScope" s WHERE s."projectId"=p.id AND s."organizationId"=${org}) AS scopes,
        (SELECT jsonb_build_object('authorityState',v."authorityState",'validUntil',v."validUntil")
          FROM "QuoteVersion" v JOIN "Quote" q ON q.id=v."quoteId" AND q."organizationId"=${org}
          WHERE ${a.quote} AND v."organizationId"=${org} AND q."projectId"=p.id
            AND v."supersededById" IS NULL AND v."authorityState"<>'SUPERSEDED'
          ORDER BY v."versionNumber" DESC, v."createdAt" DESC LIMIT 1) AS quote,
        (SELECT jsonb_build_object('authorityState',v."authorityState") FROM "ForecastCostVersion" v
          WHERE ${a.forecast} AND v."organizationId"=${org} AND v."projectId"=p.id
            AND v."supersededById" IS NULL AND v."authorityState"<>'SUPERSEDED'
          ORDER BY v."versionNumber" DESC, v."effectiveAt" DESC LIMIT 1) AS forecast,
        (SELECT jsonb_build_object('authorityState',v."authorityState") FROM "ProjectCostVersion" v
          WHERE ${a.actual} AND v."organizationId"=${org} AND v."projectId"=p.id
            AND v."supersededById" IS NULL AND v."authorityState" IN ('RECONCILED_ACTUAL','CONFLICTED')
          ORDER BY v."versionNumber" DESC, v."reconciledAt" DESC LIMIT 1) AS actual,
        COALESCE((SELECT jsonb_agg(jsonb_build_object('staleAt',e."staleAt")) FROM visible_evidence e),'[]'::jsonb) AS evidence,
        EXISTS (SELECT 1 FROM "EvidenceConflict" ec
          JOIN "EvidenceReference" pe ON pe.id=ec."primaryEvidenceId" AND pe."organizationId"=${org}
          JOIN "EvidenceReference" ce ON ce.id=ec."conflictingEvidenceId" AND ce."organizationId"=${org}
          WHERE ec."organizationId"=${org} AND ec.status='OPEN'
            AND (ec."primaryEvidenceId" IN (SELECT id FROM visible_evidence) OR ec."conflictingEvidenceId" IN (SELECT id FROM visible_evidence))) AS conflict,
        COALESCE((SELECT jsonb_agg(jsonb_build_object('offeredAt',o."offeredAt",'validUntil',o."validUntil")) FROM (
          SELECT v."offeredAt",v."validUntil" FROM "SupplierOffer" v WHERE ${a.forecast}
            AND v."organizationId"=${org} AND v."projectId"=p.id AND v."authorityState"<>'SUPERSEDED'
          ORDER BY v."offeredAt" DESC, v."businessKey" ASC LIMIT 25) o),'[]'::jsonb) AS offers
      FROM "Project" p JOIN "Client" client ON client.id=p."clientId" AND client."organizationId"=${org}
      WHERE p.id=${projectId} AND p."organizationId"=${org} AND p."deletedAt" IS NULL LIMIT 1
    `;
    return row ?? null;
  }
}
