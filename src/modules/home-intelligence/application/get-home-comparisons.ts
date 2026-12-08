import { tradeTemplate } from "@/modules/trade-templates/domain/template";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { ProjectListRecord } from "@/repositories/ports/project-list-repository";
import type { HomeComparisonBatchRepositoryPort } from "@/repositories/ports/home-comparison-batch-repository";
import { readHomeComparison, type HomeComparisonOutcome } from "./get-home-comparison";

export class GetHomeComparisons {
  constructor(private readonly repository: HomeComparisonBatchRepositoryPort) {}
  async execute(
    context: RuntimeContext,
    projects: readonly ProjectListRecord[],
  ): Promise<ReadonlyMap<string, HomeComparisonOutcome | null>> {
    if (
      !tradeTemplate(context.firmLists).comparisonType ||
      !context.capabilities.has("project:compare")
    )
      return new Map();
    // Database failures propagate to Home's existing outer catch.
    const batch = await this.repository.load(context, projects);
    const outcomes = new Map<string, HomeComparisonOutcome | null>();
    for (const job of projects) {
      if (!batch.comparedProjectIds.has(job.id)) continue;
      try {
        outcomes.set(job.id, await readHomeComparison(context, job.businessKey, batch.readers));
      } catch {
        outcomes.set(job.id, { kind: "UNAVAILABLE" });
      }
    }
    return outcomes;
  }
}
