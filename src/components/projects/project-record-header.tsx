import Link from "next/link";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/ui/page-header";
import ui from "@/components/ui/ui.module.css";
import { templateStageGroups } from "@/modules/projects/domain/stage-groups";
import { stageLabel } from "@/modules/demo-value/copy";
import { workspaceStateCopies } from "@/modules/localization/workspace-state-copy";
import type { TradeTemplate } from "@/modules/trade-templates/domain/template";
import type { Locale } from "@/modules/localization/config";
import type { HeaderRecords } from "@/modules/projects/domain/project-header";
import type { ProjectWorkspaceDTO } from "@/modules/projects/domain/project-workspace";

/** One server-rendered identity header, owned by the record layout rather than any tab. */
export function ProjectRecordHeader({
  locale,
  record,
  template,
  parentLabel,
  actions,
}: {
  locale: Locale;
  record: Pick<
    HeaderRecords,
    "businessKey" | "nameEn" | "nameZhTw" | "stage" | "clientEn" | "clientZhTw"
  > & { state: ProjectWorkspaceDTO["state"] };
  template: TradeTemplate;
  parentLabel: string;
  actions: ReactNode;
}) {
  const groups = templateStageGroups({ tradeTemplate: template });
  return (
    <PageHeader
      context={<Link href={`/${locale}/projects`}>{parentLabel}</Link>}
      title={locale === "zh-TW" ? record.nameZhTw : record.nameEn}
      description={`${record.businessKey} · ${locale === "zh-TW" ? record.clientZhTw : record.clientEn}`}
      badge={
        <>
          <span className={`${ui.badge} ${ui.draft}`}>
            {groups.find((group) => (group.stages as readonly string[]).includes(record.stage))?.[
              locale
            ] ?? stageLabel(locale, record.stage)}
          </span>{" "}
          <span className={`${ui.badge} ${record.state === "STALE" ? ui.issued : ui.draft}`}>
            {workspaceStateCopies[locale].workspace[record.state]}
          </span>
        </>
      }
      actionRow
      actions={actions}
    />
  );
}
