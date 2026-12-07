import { templateCopy } from "@/modules/trade-templates/domain/template";
import { isVisibleFinding } from "@/modules/economics/domain/claim-selection";
import type { HomeDesk } from "./get-home-desk";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { maySuggestFollowUp } from "@/modules/assistant/domain/follow-ups";
import { templateStageGroups, inStageGroup } from "@/modules/projects/domain/stage-groups";
import { homeV2Copy } from "@/modules/localization/home-v2";

/** Uses only the authorized rows already assembled for this reader. */
export function homeExamples(
  desk: HomeDesk,
  context: RuntimeContext,
  excluded: ReadonlySet<string>,
): readonly string[] {
  if (!desk.assistantEnabled) return [];
  const copy = templateCopy(homeV2Copy(context.locale), context.locale, context.firmLists);
  const finding = desk.decisions
    .slice(0, 5)
    .find(
      (row) =>
        (row.kind === "REVIEW_QUOTE" || row.kind === "ISSUE_QUOTE") &&
        row.claim &&
        isVisibleFinding(row.claim) &&
        !excluded.has(row.project.businessKey) &&
        desk.projects.some((job) => job.businessKey === row.project.businessKey),
    );
  const allowed = (text: string): boolean =>
    text.length <= 280 && maySuggestFollowUp(text, context.capabilities);
  const stage = templateStageGroups(context.firmLists)
    .filter((group) => group.key !== "closed")
    .map((group, order) => ({
      group,
      order,
      count: desk.projects.filter((job) => inStageGroup(job.stage, group.key)).length,
    }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count || a.order - b.order)
    .map(({ group }) => copy.stage.replace("{stage}", group[context.locale]))
    .find(allowed);
  return [
    desk.decisions.some((row) => row.kind === "AWAITING_CLIENT") ? copy.awaiting : null,
    finding ? copy.finding.replace("{job}", () => finding.project.name) : null,
    desk.closedJobs.some((row) => row.lesson) ? copy.lessons : null,
    stage,
  ]
    .filter((text): text is string => !!text && allowed(text))
    .slice(0, 3);
}
