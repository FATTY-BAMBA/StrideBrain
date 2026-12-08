import {
  tradeTemplate,
  finishedTemplate,
  visibleTemplateValues,
} from "@/modules/trade-templates/domain/template";
import { AuthorizationService } from "@/modules/authorization/authorization-service";
import {
  decisionsFromSources,
  decisionPriority,
  type HomeDecision,
} from "@/modules/home-desk/application/decision-sources";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { PagedProjectsRepository } from "@/repositories/ports/paged-projects-repository";
import type { HomeDeskRepositoryPort } from "@/repositories/ports/home-desk-repository";
import { directReads, type ReadUnitPort } from "@/repositories/ports/read-unit";
import { PROJECT_PAGE_SIZE, type ProjectListQuery } from "../domain/project-list-query";
import { stageGroups, inStageGroup } from "../domain/stage-groups";
import type { ProjectEntryDTO } from "./list-authorized-projects";

export type ProjectListPage = {
  kind: "AVAILABLE";
  query: ProjectListQuery;
  projects: readonly (ProjectEntryDTO & {
    nameEn: string;
    nameZhTw: string;
    templateFields?: readonly { key: string; label: string; value: string }[];
    templateStageLabel?: string;
    clientName: string | null;
    completedAt: string | null;
    nextStep: HomeDecision | null;
  })[];
  counts: { key: (typeof stageGroups)[number]["key"]; count: number }[];
  total: number;
  open: number;
  closed: number;
  matched: number;
  hasMore: boolean;
  nextStepsUnavailable: boolean;
};
export type GetProjectListOutcome = ProjectListPage | { kind: "UNAVAILABLE" };
export class GetProjectList {
  constructor(
    private readonly repository: PagedProjectsRepository,
    private readonly decisions: Pick<HomeDeskRepositoryPort, "listDecisionSources">,
    private readonly units: ReadUnitPort = directReads,
    private readonly authorization = new AuthorizationService(),
    private readonly clock: () => Date = () => new Date(),
  ) {}
  async execute(context: RuntimeContext, query: ProjectListQuery): Promise<GetProjectListOutcome> {
    if (!context.capabilities.has("project:read")) return { kind: "UNAVAILABLE" };
    const now = this.clock();
    let page;
    try {
      page = await this.units.run(context, () => this.repository.readPage(context, query, now));
    } catch {
      return { kind: "UNAVAILABLE" };
    }
    const rows = page.rows.filter(
      (row) =>
        row.organizationId === context.organizationId &&
        this.authorization.canReadProject(context, row.id).allowed,
    );
    const openRows = rows.filter((row) => row.stage !== "COMPLETE");
    let nextStepsUnavailable = false;
    let decisions: HomeDecision[] = [];
    if (openRows.length) {
      try {
        decisions = await this.units.run(context, async () =>
          decisionsFromSources(
            context,
            openRows,
            await this.decisions.listDecisionSources(
              context,
              openRows.map((row) => row.id),
              now,
            ),
            now,
            this.authorization,
          ),
        );
      } catch {
        nextStepsUnavailable = true;
      }
    }
    decisions.sort(
      (a, b) => decisionPriority[a.kind] - decisionPriority[b.kind] || a.key.localeCompare(b.key),
    );
    const counts = stageGroups.map((group) => ({
      key: group.key,
      count: page.counts
        .filter((row) => inStageGroup(row.stage, group.key))
        .reduce((total, row) => total + row.count, 0),
    }));
    const total = counts.reduce((sum, row) => sum + row.count, 0);
    const closed = counts.find((row) => row.key === "closed")!.count;
    const matched = query.search
      ? page.counts.reduce((sum, row) => sum + row.matched, 0)
      : query.group
        ? counts.find((row) => row.key === query.group)!.count
        : total - closed;
    return {
      kind: "AVAILABLE",
      query,
      counts,
      total,
      open: total - closed,
      closed,
      matched,
      hasMore: query.page * PROJECT_PAGE_SIZE < matched,
      nextStepsUnavailable,
      projects: rows.map((row) => ({
        ...(context.firmLists?.tradeTemplate
          ? {
              templateFields: visibleTemplateValues(
                finishedTemplate(
                  tradeTemplate(context.firmLists),
                  row.templateSnapshot,
                  row.status,
                  row.stage,
                ),
                row.templateValues,
                context.locale,
              ),
              templateStageLabel:
                finishedTemplate(
                  tradeTemplate(context.firmLists),
                  row.templateSnapshot,
                  row.status,
                  row.stage,
                ).stages.find((g) =>
                  inStageGroup(row.stage, g.key as (typeof stageGroups)[number]["key"]),
                )?.[context.locale === "zh-TW" ? "labelZhTw" : "labelEn"] ?? "",
            }
          : {}),
        businessKey: row.businessKey,
        nameEn: row.nameEn,
        nameZhTw: row.nameZhTw,
        name: context.locale === "zh-TW" ? row.nameZhTw : row.nameEn,
        active: row.status === "ACTIVE",
        stage: row.stage,
        clientName: context.capabilities.has("client:read") ? row.clientName : null,
        completedAt: row.completedAt?.toISOString().slice(0, 10) ?? null,
        nextStep: decisions.find((item) => item.project.businessKey === row.businessKey) ?? null,
      })),
    };
  }
}
