import {
  organizationComparisonLibraryClassifications,
  hasOrganizationWidePrivateHistory,
} from "@/repositories/ports/comparable-project-repository";
import {
  AuthorizationService,
  type CommercialKind,
} from "@/modules/authorization/authorization-service";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";

export type SavedResultProjectReader = {
  project: {
    findMany(args: unknown): Promise<
      readonly {
        id: string;
        organizationId: string;
        businessKey: string;
        dataClassification: string;
        status: string;
      }[]
    >;
  };
};
/** Resolve saved public references again: neither a snapshot nor its author grants access. */
export async function canReadSavedProjects(
  database: SavedResultProjectReader,
  context: RuntimeContext,
  references: readonly string[],
  commercialKinds: readonly CommercialKind[] = [],
): Promise<boolean> {
  const keys = [...new Set(references)];
  if (!keys.length) return true;
  const rows = await database.project.findMany({
    where: { organizationId: context.organizationId, businessKey: { in: keys }, deletedAt: null },
    select: {
      id: true,
      organizationId: true,
      businessKey: true,
      dataClassification: true,
      status: true,
    },
  });
  return canReadSavedProjectRows(rows, context, keys, commercialKinds);
}

export type SavedResultProjectRow = Awaited<
  ReturnType<SavedResultProjectReader["project"]["findMany"]>
>[number];

export function canReadSavedProjectRows(
  rows: readonly SavedResultProjectRow[],
  context: RuntimeContext,
  keys: readonly string[],
  commercialKinds: readonly CommercialKind[] = [],
): boolean {
  if (keys.some((key) => typeof key !== "string")) throw Error("INVALID_SAVED_REFERENCE");
  const authorization = new AuthorizationService();
  return keys.every((key) => {
    const row = rows.find(
      (row) => row.businessKey === key && row.organizationId === context.organizationId,
    );
    if (!row || !context.capabilities.has("project:read")) return false;
    const historical = ["COMPLETED", "CLOSED", "ARCHIVED"].includes(row.status);
    if (!historical)
      return (
        authorization.canReadProject(context, row.id).allowed &&
        commercialKinds.every(
          (kind) => authorization.canReadCommercial(context, row.id, kind).allowed,
        )
      );
    const library = organizationComparisonLibraryClassifications().some(
      (value) => value === row.dataClassification,
    );
    const wide = hasOrganizationWidePrivateHistory(context);
    if (
      !library &&
      (row.dataClassification !== "TENANT_PRIVATE" ||
        (!wide && !context.assignedProjectIds?.has(row.id)))
    )
      return false;
    return commercialKinds.every((kind) => {
      if (kind === "ACTUAL")
        return (
          context.capabilities.has("commercial:actual-read") &&
          (library || wide || context.projectAssignments?.get(row.id)?.canReadActuals === true)
        );
      return context.capabilities.has(kind === "QUOTE" ? "quote:read" : "commercial:forecast-read");
    });
  });
}
