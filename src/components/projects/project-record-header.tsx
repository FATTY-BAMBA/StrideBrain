import { RecordContext, StageControl } from "./record-controls";
import { Badge } from "@/components/ui/badge";
import { visibleFields, fieldLabel } from "@/modules/trade-templates/domain/template";
import { EDITABLE_PROJECT_STAGES } from "@/modules/projects/domain/job-input";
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
  canUpdate = false,
}: {
  locale: Locale;
  record: Pick<
    HeaderRecords,
    "deliveryDate" | "businessKey" | "nameEn" | "nameZhTw" | "stage" | "clientEn" | "clientZhTw"
  > & { state: ProjectWorkspaceDTO["state"] };
  template: TradeTemplate;
  parentLabel: string;
  actions: ReactNode;
  canUpdate?: boolean;
}) {
  const groups = templateStageGroups({ tradeTemplate: template });
  const name = locale === "zh-TW" ? record.nameZhTw : record.nameEn;
  const stage =
    groups.find((g) => (g.stages as readonly string[]).includes(record.stage))?.[locale] ??
    stageLabel(locale, record.stage);
  const editable = canUpdate && EDITABLE_PROJECT_STAGES.find((s) => s === record.stage);
  const due = visibleFields(template).find((f) => f.key === "deliveryDate");
  return (
    <PageHeader
      context={
        <RecordContext locale={locale} parentLabel={parentLabel} businessKey={record.businessKey} />
      }
      title={name}
      description={locale === "zh-TW" ? record.clientZhTw : record.clientEn}
      besideTitle={
        <div className={ui.actions}>
          {editable ? (
            <StageControl
              locale={locale}
              stage={editable}
              label={stage}
              template={template}
              name={name}
              businessKey={record.businessKey}
            />
          ) : (
            <Badge tone="neutral" label={stage} />
          )}
          <Badge
            tone={record.state === "READY" ? "positive" : "warning"}
            label={workspaceStateCopies[locale].workspace[record.state]}
          />
        </div>
      }
      detail={
        due && (
          <p>
            {fieldLabel(due, locale)} <strong>{record.deliveryDate || "—"}</strong>
          </p>
        )
      }
      actionRow
      actions={actions}
    />
  );
}
