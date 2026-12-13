import { templateCatalog } from "@/modules/trade-templates/domain/template";
import { createHash } from "node:crypto";
import type { Prisma, PrismaClient } from "../../../.generated/prisma/client";
import type { FirmLists } from "@/modules/firm-lists/domain/contracts";
import type { FirmListSettingsReader } from "@/repositories/ports/firm-lists-repository";
import { canManageFirmLists } from "@/modules/firm-lists/application/manage-firm-lists";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";

export const firmEntrySelect = {
  key: true,
  nameEn: true,
  nameZhTw: true,
  sortOrder: true,
  active: true,
} as const;
const orderBy = [{ sortOrder: "asc" }, { key: "asc" }] as const;
type Database = PrismaClient | Prisma.TransactionClient;

export class PrismaFirmListsRepository implements FirmListSettingsReader {
  constructor(
    private readonly database: Database,
    private readonly useRequestLists = false,
  ) {}
  /** One protected catalog read after fresh identity; writing paths keep their own checks. */
  private async identityCatalog(organizationId: string, organization: { areaDisplayUnit: string }) {
    type Entry = {
      key: string;
      nameEn: string;
      nameZhTw: string;
      sortOrder: number;
      active: boolean;
    };
    type Job = Entry & { relatedTo: { toType: { key: string } }[] };
    type Category = Entry & {
      id: string;
      aliases: string[];
      scopeSelectable: boolean;
      pricedUnderId: string | null;
    };
    const [row] = await this.database.$queryRaw<
      {
        jobTypes: Job[];
        categories: Category[];
        quoteUnits: Entry[];
        clientTypes: Entry[];
        tradeTemplate: unknown;
        timezone: string;
      }[]
    >`
      SELECT (SELECT o.timezone FROM "Organization" o WHERE id=${organizationId}) AS timezone,
        (SELECT to_jsonb(o)->'tradeTemplate' FROM "Organization" o WHERE id=${organizationId}) AS "tradeTemplate",
        COALESCE((SELECT jsonb_agg(to_jsonb(j) ORDER BY j."sortOrder", j.key) FROM (
          SELECT j.key, j."nameEn", j."nameZhTw", j."sortOrder", j.active,
            COALESCE((SELECT jsonb_agg(jsonb_build_object('toType', jsonb_build_object('key', t.key)) ORDER BY t.key)
              FROM "FirmJobTypeRelation" r JOIN "FirmJobType" t ON t.id=r."toTypeId" AND t."organizationId"=${organizationId}
              WHERE r."fromTypeId"=j.id AND r."organizationId"=${organizationId}), '[]'::jsonb) AS "relatedTo"
          FROM "FirmJobType" j WHERE j."organizationId"=${organizationId} ORDER BY j."sortOrder", j.key LIMIT 501
        ) j), '[]'::jsonb) AS "jobTypes",
        COALESCE((SELECT jsonb_agg(to_jsonb(c) ORDER BY c."sortOrder", c.key) FROM (
          SELECT id, key, "nameEn", "nameZhTw", "sortOrder", active, aliases, "scopeSelectable", "pricedUnderId"
          FROM "FirmWorkCategory" WHERE "organizationId"=${organizationId} ORDER BY "sortOrder", key LIMIT 501
        ) c), '[]'::jsonb) AS categories,
        COALESCE((SELECT jsonb_agg(to_jsonb(u) ORDER BY u."sortOrder", u.key) FROM (
          SELECT key, "nameEn", "nameZhTw", "sortOrder", active
          FROM "FirmQuoteUnit" WHERE "organizationId"=${organizationId} ORDER BY "sortOrder", key LIMIT 501
        ) u), '[]'::jsonb) AS "quoteUnits",
        COALESCE((SELECT jsonb_agg(to_jsonb(c) ORDER BY c."sortOrder", c.key) FROM (
          SELECT key, "nameEn", "nameZhTw", "sortOrder", active
          FROM "FirmClientType" WHERE "organizationId"=${organizationId} ORDER BY "sortOrder", key
        ) c), '[]'::jsonb) AS "clientTypes"
    `;
    if (!row) throw new Error("FIRM_CATALOG_UNAVAILABLE");
    // Keep the catalog's canonical property order (and therefore its revision) unchanged.
    const entry = (e: Entry): Entry => ({
      key: e.key,
      nameEn: e.nameEn,
      nameZhTw: e.nameZhTw,
      sortOrder: e.sortOrder,
      active: e.active,
    });
    return [
      { ...organization, timezone: row.timezone, tradeTemplate: row.tradeTemplate ?? undefined },
      row.jobTypes.map((j) => ({ ...entry(j), relatedTo: j.relatedTo })),
      row.categories.map((c) => ({
        id: c.id,
        ...entry(c),
        aliases: c.aliases,
        scopeSelectable: c.scopeSelectable,
        pricedUnderId: c.pricedUnderId,
      })),
      row.quoteUnits.map(entry),
      row.clientTypes.map(entry),
    ] as const;
  }
  async referencedCategories(context: RuntimeContext): Promise<readonly string[] | null> {
    if (!canManageFirmLists(context)) return null;
    const organizationId = context.organizationId;
    if (
      !(await this.database.membership.findFirst({
        where: {
          id: context.membershipId,
          organizationId,
          personId: context.userId,
          role: "ORGANIZATION_ADMIN",
          active: true,
        },
        select: { id: true },
      }))
    )
      return null;
    // Deliberately no active, status, deletedAt, supersession or authority predicate.
    const rows = await this.database.$queryRaw<{ key: string }[]>`
      SELECT "categoryId" AS key FROM "ProjectScope" WHERE "organizationId"=${organizationId}
      UNION SELECT unnest("commercialCategoryIds") FROM "Project" WHERE "organizationId"=${organizationId}
      UNION SELECT "categoryId" FROM "QuoteItem" WHERE "organizationId"=${organizationId}
      UNION SELECT "categoryId" FROM "QuoteSection" WHERE "organizationId"=${organizationId}
      UNION SELECT "categoryId" FROM "ForecastCostLine" WHERE "organizationId"=${organizationId}
      UNION SELECT "categoryId" FROM "CostLine" WHERE "organizationId"=${organizationId}
      UNION SELECT "categoryId" FROM "SupplierOfferItem" WHERE "organizationId"=${organizationId}
      UNION SELECT "categoryId" FROM "Supplier" WHERE "organizationId"=${organizationId}
      UNION SELECT "categoryId" FROM "Material" WHERE "organizationId"=${organizationId}
      UNION SELECT "categoryId" FROM "ComparisonClaim" WHERE "organizationId"=${organizationId} AND "categoryId" IS NOT NULL
      UNION SELECT "categoryId" FROM "EconomicsObservationDecision" WHERE "organizationId"=${organizationId} AND "categoryId" IS NOT NULL
    `;
    const lists = await this.read(context);
    if (!lists) return null;
    const used = new Set(rows.map((row) => row.key));
    // A relationship in a used scope's pricing chain carries the same immutable meaning.
    for (const key of [...used]) {
      let parent = lists.workCategories.find((entry) => entry.key === key)?.pricedUnderKey;
      while (parent && !used.has(parent)) {
        used.add(parent);
        parent = lists.workCategories.find((entry) => entry.key === parent)?.pricedUnderKey;
      }
    }
    return [...used].sort();
  }
  async read(
    context: RuntimeContext,
    identityOrganization?: { id: string; areaDisplayUnit: string },
  ): Promise<FirmLists | null> {
    if (!context.capabilities.has("project:read") && !context.capabilities.has("firm-lists:manage"))
      return null;
    if (this.useRequestLists) return context.firmLists ?? null;
    const organizationId = context.organizationId;
    if (identityOrganization && identityOrganization.id !== organizationId) return null;
    const membership =
      identityOrganization ??
      (await this.database.membership.findFirst({
        where: { id: context.membershipId, organizationId, personId: context.userId, active: true },
        select: { id: true },
      }));
    if (!membership) return null;
    const load = () =>
      Promise.all([
        identityOrganization ??
          this.database.$queryRaw<
            { areaDisplayUnit: string; tradeTemplate: unknown; timezone: string }[]
          >`
            SELECT o."areaDisplayUnit", o.timezone, to_jsonb(o)->'tradeTemplate' AS "tradeTemplate"
            FROM "Organization" o WHERE o.id=${organizationId}
          `.then((rows) =>
            rows[0] ? { ...rows[0], tradeTemplate: rows[0].tradeTemplate ?? undefined } : null,
          ),
        this.database.firmJobType.findMany({
          where: { organizationId },
          orderBy: [...orderBy],
          take: 501,
          select: {
            ...firmEntrySelect,
            relatedTo: {
              where: { organizationId, toType: { organizationId } },
              orderBy: { toType: { key: "asc" } },
              select: { toType: { select: { key: true } } },
            },
          },
        }),
        this.database.firmWorkCategory.findMany({
          where: { organizationId },
          orderBy: [...orderBy],
          take: 501,
          select: {
            id: true,
            ...firmEntrySelect,
            aliases: true,
            scopeSelectable: true,
            pricedUnderId: true,
          },
        }),
        this.database.firmQuoteUnit.findMany({
          where: { organizationId },
          orderBy: [...orderBy],
          take: 501,
          select: firmEntrySelect,
        }),
        this.database.firmClientType.findMany({
          where: { organizationId },
          orderBy: [...orderBy],
          select: firmEntrySelect,
        }),
      ]);
    const [organization, jobTypes, categories, quoteUnits, clientTypes] = identityOrganization
      ? await this.identityCatalog(organizationId, identityOrganization)
      : await load();
    if (
      !organization ||
      !["m2", "ping"].includes(organization.areaDisplayUnit) ||
      [jobTypes, categories, quoteUnits].some((rows) => rows.length > 500)
    )
      return null;
    const data: Omit<FirmLists, "revision"> = {
      areaDisplayUnit: organization.areaDisplayUnit as FirmLists["areaDisplayUnit"],
      jobTypes: jobTypes.map(({ relatedTo, ...entry }) => ({
        ...entry,
        relatedKeys: relatedTo.map((relation) => relation.toType.key),
      })),
      workCategories: categories.map(
        ({
          key,
          nameEn,
          nameZhTw,
          sortOrder,
          active,
          aliases,
          scopeSelectable,
          pricedUnderId,
        }) => ({
          key,
          nameEn,
          nameZhTw,
          sortOrder,
          active,
          aliases,
          scopeSelectable,
          pricedUnderKey: categories.find((parent) => parent.id === pricedUnderId)?.key ?? null,
        }),
      ),
      quoteUnits,
      clientTypes,
      ...templateCatalog("tradeTemplate" in organization ? organization.tradeTemplate : undefined),
    };
    return {
      ...data,
      ...("timezone" in organization && organization.timezone
        ? { timezone: organization.timezone }
        : {}),
      revision: createHash("sha256").update(JSON.stringify(data)).digest("hex"),
    };
  }
}
