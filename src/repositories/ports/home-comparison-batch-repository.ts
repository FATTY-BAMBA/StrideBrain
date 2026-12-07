import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { ProjectListRecord } from "./project-list-repository";
import type { ProjectWorkspaceRecord } from "./project-repository";
import type { LatestProjectComparisonRepositoryPort } from "./latest-project-comparison-repository";
import type { ComparisonRunRepositoryPort } from "./comparison-run-repository";
import type { EconomicsEnrichmentRunRepositoryPort } from "./economics-enrichment-run-repository";

export type HomeComparisonReaders = Readonly<{
  projects: {
    getAuthorizedByBusinessKey(
      context: RuntimeContext,
      key: string,
    ): Promise<Pick<ProjectWorkspaceRecord, "id" | "organizationId" | "businessKey"> | null>;
  };
  latest: LatestProjectComparisonRepositoryPort;
  comparisons: Pick<ComparisonRunRepositoryPort, "getAuthorizedResult">;
  economics: Pick<EconomicsEnrichmentRunRepositoryPort, "getAuthorizedResult">;
  activeContext: {
    resolve(
      context: RuntimeContext,
      projectId: string,
    ): Promise<{
      context: { sourceFingerprint: string; relatedTypeFingerprint: string };
    } | null>;
  };
}>;
/** A request-local read set. No data survives the Home read unit. */
export interface HomeComparisonBatchRepositoryPort {
  load(
    context: RuntimeContext,
    projects: readonly ProjectListRecord[],
  ): Promise<{
    comparedProjectIds: ReadonlySet<string>;
    readers: HomeComparisonReaders;
  }>;
}
