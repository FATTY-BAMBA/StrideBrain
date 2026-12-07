import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { ProjectListQuery } from "@/modules/projects/domain/project-list-query";
import type { ProjectStage } from "@/modules/projects/domain/job-input";
import type { ProjectListRecord } from "./project-list-repository";
export type PagedProjectRecord = ProjectListRecord & {
  templateValues?: unknown;
  templateSnapshot?: unknown;
  clientName: string | null;
  completedAt: Date | null;
};
export interface PagedProjectsRepository {
  readPage(
    context: RuntimeContext,
    query: ProjectListQuery,
    now: Date,
  ): Promise<{
    counts: readonly { stage: ProjectStage; count: number; matched: number }[];
    rows: readonly PagedProjectRecord[];
  }>;
}
