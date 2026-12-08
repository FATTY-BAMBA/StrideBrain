import { tradeTemplate } from "@/modules/trade-templates/domain/template";
import type { GetHomeComparisons } from "@/modules/home-intelligence/application/get-home-comparisons";
import { decisionsFromSources, decisionPriority, type HomeDecision } from "./decision-sources";
export type { HomeDecision } from "./decision-sources";
import { directReads, type ReadUnitPort } from "@/repositories/ports/read-unit";
import { calendarDate } from "@/modules/localization/calendar-date";
import { homeExamples } from "./home-examples";
import type { FirmLists } from "@/modules/firm-lists/domain/contracts";
import { AuthorizationService } from "@/modules/authorization/authorization-service";
import {
  ClosedJobEconomicsService,
  type ClosedJobLesson,
  type ClosedJobDifference,
} from "@/modules/economics/domain/closed-job-economics-service";
import { quoteReviewFinding } from "../domain/quote-review-finding";
import type { GetHomeComparison } from "@/modules/home-intelligence/application/get-home-comparison";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { ProjectEntryDTO } from "@/modules/projects/application/list-authorized-projects";
import {
  inStageGroup,
  stageGroups,
  type StageGroupKey,
} from "@/modules/projects/domain/stage-groups";
import type { HomeDeskRepositoryPort } from "@/repositories/ports/home-desk-repository";

export type HomeDesk = Readonly<{
  catalog: FirmLists;
  today: string;
  assistantEnabled: boolean;
  canReadQuote: boolean;
  examples: readonly string[];
  kind: "AVAILABLE";
  projects: readonly ProjectEntryDTO[];
  canCreate: boolean;
  stageCounts: readonly Readonly<{ key: StageGroupKey; count: number }>[];
  decisions: readonly HomeDecision[];
  findingsNotices: readonly Readonly<{
    project: ProjectEntryDTO;
    kind: "OUT_OF_DATE" | "UNAVAILABLE";
  }>[];
  decisionsUnavailable: boolean;
  closedJobsUnavailable: boolean;
  closedJobs: readonly Readonly<{
    project: ProjectEntryDTO;
    lesson: ClosedJobLesson | null;
    costDifference: ClosedJobDifference | null;
    financialState: "AVAILABLE" | "RESTRICTED" | "UNAVAILABLE";
  }>[];
}>;
export type HomeDeskOutcome = HomeDesk | Readonly<{ kind: "UNAVAILABLE" }>;

export class GetHomeDesk {
  constructor(
    private readonly repository: HomeDeskRepositoryPort,
    private readonly comparisons: Pick<GetHomeComparison, "execute">,
    private readonly clock = () => new Date(),
    private readonly authorization = new AuthorizationService(),
    private readonly economics = new ClosedJobEconomicsService(),
    private readonly reads: ReadUnitPort = directReads,
    private readonly batchComparisons?: Pick<GetHomeComparisons, "execute">,
  ) {}
  async execute(context: RuntimeContext): Promise<HomeDeskOutcome> {
    let loaded;
    try {
      loaded = await this.reads.run(context, () => this.loadOpen(context));
    } catch {
      return { kind: "UNAVAILABLE" };
    }
    if (!loaded.desk || !loaded.records || !loaded.entry) return { kind: "UNAVAILABLE" };
    const { desk, records, entry } = loaded;
    const today = desk.today;
    const closedJobs: HomeDesk["closedJobs"][number][] = [];
    let closedJobsUnavailable = false;
    try {
      const rows = await this.repository.listClosedJobs(
        context,
        records.map((row) => row.id),
      );
      for (const row of rows
        .filter(
          (row) =>
            row.organizationId === context.organizationId &&
            records.some((job) => job.id === row.id) &&
            row.stage === "COMPLETE",
        )
        .sort(
          (a, b) =>
            b.completedAt.localeCompare(a.completedAt) ||
            a.businessKey.localeCompare(b.businessKey),
        )
        .slice(0, 3)) {
        const authorized =
          this.authorization.canReadCommercial(context, row.id, "QUOTE").allowed &&
          this.authorization.canReadCommercial(context, row.id, "ACTUAL").allowed &&
          this.authorization.canReadEvidence(context, row.id).allowed;
        const lesson =
          authorized && row.financials ? this.economics.calculate(row.financials, today) : null;
        closedJobs.push({
          project: entry(row),
          lesson,
          costDifference: lesson ? this.economics.jobDifference(lesson) : null,
          financialState: !authorized ? "RESTRICTED" : lesson ? "AVAILABLE" : "UNAVAILABLE",
        });
      }
    } catch {
      closedJobsUnavailable = true;
    }

    const complete = { ...desk, closedJobs, closedJobsUnavailable };
    return {
      ...complete,
      examples: homeExamples(
        complete,
        context,
        new Set(records.filter((row) => row.aiExcluded).map((row) => row.businessKey)),
      ),
    };
  }
  private async loadOpen(context: RuntimeContext) {
    if (!context.capabilities.has("project:read") || !context.firmLists)
      return { kind: "UNAVAILABLE" };
    let records;
    let settings;
    try {
      settings = await this.repository.readHomeSettings(context);
      if (!settings) return { kind: "UNAVAILABLE" };
      records = (await this.repository.listReadableProjects(context)).filter(
        (row) =>
          row.organizationId === context.organizationId &&
          this.authorization.canReadProject(context, row.id).allowed,
      );
    } catch {
      return { kind: "UNAVAILABLE" };
    }
    const entry = (row: (typeof records)[number]): ProjectEntryDTO => ({
      businessKey: row.businessKey,
      name: context.locale === "zh-TW" ? row.nameZhTw : row.nameEn,
      stage: row.stage,
      active: row.status === "ACTIVE",
    });
    const projects = records.map(entry);
    const decisions: HomeDecision[] = [];
    const findingsNotices: { project: ProjectEntryDTO; kind: "OUT_OF_DATE" | "UNAVAILABLE" }[] = [];
    const closedJobs: HomeDesk["closedJobs"][number][] = [];
    let decisionsUnavailable = false;
    const closedJobsUnavailable = false;
    const now = this.clock();
    const today = calendarDate(now, settings.timezone);
    const active = records.filter((row) => row.status === "ACTIVE");
    try {
      const proposals = await this.repository.listDecisionSources(
        context,
        active.map((row) => row.id),
        now,
      );
      decisions.push(...decisionsFromSources(context, active, proposals, now, this.authorization));
    } catch {
      decisionsUnavailable = true;
    }
    if (
      tradeTemplate(context.firmLists).comparisonType &&
      context.capabilities.has("project:compare")
    ) {
      try {
        const outcomes = await this.batchComparisons?.execute(context, active);
        const compared = outcomes
          ? new Set(outcomes.keys())
          : new Set(
              await this.repository.listComparedProjectIds(
                context,
                active.map((row) => row.id),
              ),
            );
        // Decisions retain their existing order; production reads all saved outcomes together.
        for (const job of active) {
          const project = entry(job);
          if (
            decisions.some(
              (decision) =>
                decision.kind === "DRAFT_QUOTE" && decision.project.businessKey === job.businessKey,
            )
          )
            continue;
          const issueIndex = decisions.findIndex(
            (decision) =>
              decision.kind === "ISSUE_QUOTE" && decision.project.businessKey === job.businessKey,
          );
          const canShowHint =
            issueIndex >= 0 &&
            this.authorization.canRunComparison(context, job.id).allowed &&
            this.authorization.canReadCommercial(context, job.id, "QUOTE").allowed;
          if (!compared.has(job.id)) {
            if (canShowHint)
              decisions[issueIndex] = { ...decisions[issueIndex]!, comparisonHint: "NOT_RUN" };
            continue;
          }
          try {
            // Reuse the strict saved-result read already needed for findings. Home never
            // prepares the panel's reference suggestions or runs a comparison.
            const saved = outcomes
              ? (outcomes.get(job.id) ?? null)
              : await this.comparisons.execute(context, job.businessKey);
            if (!saved || saved.kind !== "AVAILABLE") {
              if (canShowHint && (!saved || saved.kind === "OUT_OF_DATE"))
                decisions[issueIndex] = {
                  ...decisions[issueIndex]!,
                  comparisonHint: saved ? "OUT_OF_DATE" : "NOT_RUN",
                };
              else findingsNotices.push({ project, kind: saved?.kind ?? "UNAVAILABLE" });
              continue;
            }
            if (job.stage !== "QUOTE_REVIEW" && issueIndex < 0) continue;
            const commercial =
              this.authorization.canReadProject(context, job.id).commercialScope !== "NONE";
            if (!commercial || saved.economics?.accessScope === "STRUCTURAL_ONLY") continue;
            if (!saved.economics) {
              findingsNotices.push({ project, kind: "UNAVAILABLE" });
              continue;
            }
            const finding = quoteReviewFinding(saved.economics.claims);
            if (finding && issueIndex >= 0) {
              decisions[issueIndex] = { ...decisions[issueIndex]!, ...finding };
            } else if (finding && !context.capabilities.has("quote:issue"))
              decisions.push({
                key: `review:${job.businessKey}`,
                kind: "REVIEW_QUOTE",
                project,
                ...finding,
                comparisonRunId: saved.comparison.run.id,
                enrichmentRunId: saved.economics?.run.id,
                selectedProjectKeys: saved.economics?.selectedProjectKeys,
              });
          } catch {
            findingsNotices.push({ project, kind: "UNAVAILABLE" });
          }
        }
      } catch {
        decisionsUnavailable = true;
      }
    }
    decisions.sort(
      (a, b) =>
        decisionPriority[a.kind] - decisionPriority[b.kind] ||
        a.project.businessKey.localeCompare(b.project.businessKey) ||
        a.key.localeCompare(b.key),
    );
    const desk: HomeDesk = {
      kind: "AVAILABLE",
      today,
      assistantEnabled: settings.assistantEnabled,
      canReadQuote: context.capabilities.has("quote:read"),
      examples: [],
      catalog: context.firmLists,
      projects,
      canCreate: context.capabilities.has("project:create"),
      stageCounts: stageGroups.map((group) => ({
        key: group.key,
        count: projects.filter((job) => inStageGroup(job.stage, group.key)).length,
      })),
      // A job occupies its highest-priority row only.
      decisions: decisions.filter(
        (decision, index) =>
          decisions.findIndex(
            (item) => item.project.businessKey === decision.project.businessKey,
          ) === index,
      ),
      findingsNotices,
      decisionsUnavailable,
      closedJobsUnavailable,
      closedJobs,
    };
    return { desk, records, entry };
  }
}
