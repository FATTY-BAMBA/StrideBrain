import { Prisma } from "../../../.generated/prisma/client";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { AuthorizationService } from "@/modules/authorization/authorization-service";
import { profileFingerprint, sha256 } from "@/modules/comparisons/application/fingerprints";
import type { ProjectListRecord } from "@/repositories/ports/project-list-repository";
import type { HomeComparisonBatchRepositoryPort } from "@/repositories/ports/home-comparison-batch-repository";
import { allowedActiveProjectClassifications } from "@/repositories/ports/comparable-project-repository";
import { canReadComparisonProject } from "./prisma-project-repository";
import {
  authorizeComparisonResult,
  type ComparisonRunReadRow,
} from "./prisma-comparison-run-repository";
import {
  authorizeEconomicsResult,
  type EnrichmentReadRow,
} from "./prisma-economics-enrichment-run-repository";
import { canReadSavedProjectRows, type SavedResultProjectRow } from "./saved-result-access";
import { mapProfile, type ProfileProjectRow } from "./prisma-comparable-project-repository";

type SavedRow = {
  activeProjectId: string;
  comparison: ComparisonRunReadRow | null;
  economics: EnrichmentReadRow | null;
};
type ProfileRow = Omit<ProfileProjectRow, "quotes"> & {
  relatedSubtypeKeys: string[];
  quotes: {
    businessKey: string;
    versions: {
      id: string;
      versionNumber: number;
      createdAt: string;
      items: { id: string; categoryId: string | null }[];
    }[];
  }[];
};

/** Three set reads, including empty sets. Uses the caller's existing RLS read unit. */
export class PrismaHomeComparisonBatchRepository implements HomeComparisonBatchRepositoryPort {
  constructor(private readonly database: Pick<Prisma.TransactionClient, "$queryRaw">) {}
  async load(context: RuntimeContext, projects: readonly ProjectListRecord[]) {
    const authorization = new AuthorizationService();
    const jobs = projects.filter(
      (p) =>
        p.organizationId === context.organizationId &&
        authorization.canReadProject(context, p.id).allowed,
    );
    const ids = jobs.map((p) => p.id);
    const authorizedIds = jobs
      .filter(
        (p) =>
          canReadComparisonProject(context, p.id) &&
          authorization.canRunComparison(context, p.id).allowed,
      )
      .map((p) => p.id);
    if (!context.capabilities.has("project:compare")) throw Error("COMPARISON_READ_DENIED");
    const organization = context.organizationId;
    const saved = await this.database.$queryRaw<SavedRow[]>(Prisma.sql`
      WITH latest AS (
        SELECT DISTINCT ON (c."activeProjectId") c.* FROM "ComparisonRun" c
        WHERE c."organizationId" = ${organization} AND c."activeProjectId" = ANY(${ids}::text[]) AND c.status = 'COMPLETED'
        ORDER BY c."activeProjectId", c."createdAt" DESC, c.id DESC
      )
      SELECT c."activeProjectId",
        CASE WHEN c."activeProjectId" = ANY(${authorizedIds}::text[]) THEN
          jsonb_build_object('id', c.id, 'organizationId', c."organizationId", 'activeProjectId', c."activeProjectId", 'status', c.status, 'resultSnapshot', c."resultSnapshot") END AS comparison,
        e.result AS economics
      FROM latest c
      LEFT JOIN LATERAL (
        SELECT jsonb_build_object('id', e.id, 'organizationId', e."organizationId", 'activeProjectId', e."activeProjectId", 'status', e.status, 'accessScope', e."accessScope", 'resultSnapshot', e."resultSnapshot", 'claims',
          COALESCE((SELECT jsonb_agg(jsonb_build_object('claimKey', cc."claimKey", 'originalClaimKey', cc."originalClaimKey", 'categoryId', cc."categoryId")) FROM "ComparisonClaim" cc WHERE cc."organizationId" = ${organization} AND cc."enrichmentRunId" = e.id), '[]'::jsonb)) AS result
        FROM "EconomicsEnrichmentRun" e
        WHERE e."organizationId" = ${organization} AND e."comparisonRunId" = c.id AND e."activeProjectId" = c."activeProjectId" AND e.status = 'COMPLETED' AND c."activeProjectId" = ANY(${authorizedIds}::text[])
        ORDER BY e."createdAt" DESC, e.id DESC LIMIT 1
      ) e ON true
    `);
    const profiles = await this.database.$queryRaw<ProfileRow[]>(Prisma.sql`
      SELECT p.id, p."organizationId", p."businessKey", p."nameEn", p."nameZhTw", p."comparisonClass", p.subtype, p.status,
        p."locationCity", p."locationCityBeforeCanonicalization", p."locationDistrict", p."areaQuantity"::text AS "areaQuantity", p."areaUnit", p.currency,
        p."commercialCategoryIds", p."completedAt", p."metadataAuthority", p."dataClassification", p."updatedAt",
        COALESCE((SELECT jsonb_agg(jsonb_build_object('categoryId', s."categoryId")) FROM "ProjectScope" s WHERE s."organizationId" = ${organization} AND s."projectId" = p.id), '[]'::jsonb) AS scopes,
        COALESCE((SELECT jsonb_agg(jsonb_build_object('material', jsonb_build_object('businessKey', m."businessKey"))) FROM "ProjectMaterial" pm JOIN "Material" m ON m.id = pm."materialId" AND m."organizationId" = ${organization} AND m.active WHERE pm."organizationId" = ${organization} AND pm."projectId" = p.id), '[]'::jsonb) AS "projectMaterials",
        COALESCE((SELECT jsonb_agg(jsonb_build_object('supplier', jsonb_build_object('businessKey', s."businessKey"))) FROM "ProjectSupplier" ps JOIN "Supplier" s ON s.id = ps."supplierId" AND s."organizationId" = ${organization} AND s.active WHERE ps."organizationId" = ${organization} AND ps."projectId" = p.id), '[]'::jsonb) AS "projectSuppliers",
        COALESCE((SELECT jsonb_agg(jsonb_build_object('businessKey', q."businessKey", 'versions',
          COALESCE((SELECT jsonb_agg(jsonb_build_object('id', v.id, 'versionNumber', v."versionNumber", 'createdAt', to_char(v."createdAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'items',
            COALESCE((SELECT jsonb_agg(jsonb_build_object('id', i.id, 'categoryId', i."categoryId")) FROM "QuoteItem" i WHERE i."organizationId" = ${organization} AND i."quoteVersionId" = v.id), '[]'::jsonb)))
            FROM (SELECT v.id, v."versionNumber", v."createdAt" FROM "QuoteVersion" v WHERE v."organizationId" = ${organization} AND v."quoteId" = q.id AND v."supersededById" IS NULL AND v."authorityState" <> 'SUPERSEDED' ORDER BY v."versionNumber" DESC, v."createdAt" DESC LIMIT 1) v), '[]'::jsonb)))
          FROM (SELECT q.id, q."businessKey" FROM "Quote" q WHERE q."organizationId" = ${organization} AND q."projectId" = p.id ORDER BY q."createdAt" DESC LIMIT 10) q), '[]'::jsonb) AS quotes,
        '[]'::jsonb AS documents,
        ARRAY(SELECT t.key FROM "FirmJobTypeRelation" r JOIN "FirmJobType" t ON t.id = r."toTypeId" AND t."organizationId" = ${organization} WHERE r."organizationId" = ${organization} AND r."fromTypeId" = jt.id ORDER BY t.key) AS "relatedSubtypeKeys"
      FROM "Project" p JOIN "FirmJobType" jt ON jt."organizationId" = ${organization} AND jt.key = p.subtype
      WHERE p."organizationId" = ${organization} AND p.id = ANY(${authorizedIds}::text[]) AND p."deletedAt" IS NULL AND p."dataClassification"::text = ANY(${[...allowedActiveProjectClassifications()]}::text[])
    `);
    // Discover references through the same validators, without granting access. A malformed
    // job is evaluated again inside its isolated read, not allowed to abort other jobs.
    const references = new Set<string>();
    const collect = async (keys: readonly string[]) => {
      if (keys.some((key) => typeof key !== "string")) throw Error("INVALID_SAVED_REFERENCE");
      keys.forEach((key) => references.add(key));
      return false;
    };
    for (const row of saved) {
      try {
        await authorizeComparisonResult(context, row.comparison, collect);
      } catch {
        /* isolated below */
      }
      try {
        await authorizeEconomicsResult(context, row.economics, collect, async () => row.economics);
      } catch {
        /* isolated below */
      }
    }
    const sources = await this.database.$queryRaw<SavedResultProjectRow[]>(Prisma.sql`
      SELECT id, "organizationId", "businessKey", "dataClassification", status FROM "Project"
      WHERE "organizationId" = ${organization} AND "businessKey" = ANY(${[...references]}::text[]) AND "deletedAt" IS NULL
    `);
    const byProject = new Map(saved.map((row) => [row.activeProjectId, row]));
    const byComparison = new Map(
      saved.flatMap((row) =>
        row.comparison ? [[row.comparison.id, row.comparison] as const] : [],
      ),
    );
    const byEconomics = new Map(
      saved.flatMap((row) => (row.economics ? [[row.economics.id, row.economics] as const] : [])),
    );
    const current = new Map(profiles.map((row) => [row.id, row]));
    return {
      comparedProjectIds: new Set(byProject.keys()),
      readers: {
        projects: {
          getAuthorizedByBusinessKey: async (_context: RuntimeContext, key: string) => {
            const job = jobs.find((p) => p.businessKey === key);
            return job && canReadComparisonProject(context, job.id) ? job : null;
          },
        },
        latest: {
          findLatest: async (_context: RuntimeContext, id: string) => {
            const row = byProject.get(id);
            return row?.comparison
              ? {
                  comparisonRunId: row.comparison.id,
                  ...(row.economics ? { enrichmentRunId: row.economics.id } : {}),
                }
              : null;
          },
        },
        comparisons: {
          getAuthorizedResult: async (_context: RuntimeContext, id: string) =>
            authorizeComparisonResult(context, byComparison.get(id) ?? null, async (keys) =>
              canReadSavedProjectRows(sources, context, keys),
            ),
        },
        economics: {
          getAuthorizedResult: async (_context: RuntimeContext, id: string) =>
            authorizeEconomicsResult(
              context,
              byEconomics.get(id) ?? null,
              async (keys, kinds) => canReadSavedProjectRows(sources, context, keys, kinds),
              async () => byEconomics.get(id) ?? null,
            ),
        },
        activeContext: {
          resolve: async (_context: RuntimeContext, id: string) => {
            const row = current.get(id);
            if (!row) return null;
            // Evidence and document ids are deliberately absent: profileFingerprint does not
            // hash them. The shared mapper retains quote selection and all fingerprint inputs.
            const profile = mapProfile(
              {
                ...row,
                areaQuantity: new Prisma.Decimal(row.areaQuantity.toString()),
                quotes: row.quotes.map((q) => ({
                  ...q,
                  versions: q.versions.map((v) => ({ ...v, createdAt: new Date(v.createdAt) })),
                })),
              },
              new Map(),
            );
            return {
              context: {
                sourceFingerprint: profileFingerprint(profile),
                relatedTypeFingerprint: sha256({
                  relatedSubtypeKeys: [...new Set(row.relatedSubtypeKeys)].sort(),
                }),
              },
            };
          },
        },
      },
    };
  }
}
