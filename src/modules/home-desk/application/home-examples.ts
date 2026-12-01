import { isVisibleFinding } from "@/modules/economics/domain/claim-selection";
import type { HomeDesk } from "./get-home-desk";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { maySuggestFollowUp } from "@/modules/assistant/domain/follow-ups";
import { homeV2Copy } from "@/modules/localization/home-v2";

/** Uses only the authorized rows already assembled for this reader. */
export function homeExamples(
  desk: HomeDesk,
  context: RuntimeContext,
  excluded: ReadonlySet<string>,
): readonly string[] {
  if (!desk.assistantEnabled) return [];
  const copy = homeV2Copy(context.locale);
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
  return [
    desk.projects.some((job) => job.stage !== "COMPLETE") ? copy.general : null,
    finding ? copy.finding.replace("{job}", () => finding.project.name) : null,
    desk.decisions.some((row) => row.kind === "AWAITING_CLIENT") ? copy.awaiting : null,
    desk.closedJobs.some((row) => row.lesson) ? copy.lessons : null,
  ]
    .filter(
      (text): text is string =>
        !!text && text.length <= 280 && maySuggestFollowUp(text, context.capabilities),
    )
    .slice(0, 3);
}
