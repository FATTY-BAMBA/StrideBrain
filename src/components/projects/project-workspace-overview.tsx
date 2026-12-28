import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { projectNextStep } from "@/modules/projects/presentation";
import { projectListCopy } from "@/modules/localization/project-list";
import { homeDeskCopy } from "@/modules/localization/home-desk";
import type { HomeDecision } from "@/modules/home-desk/application/decision-sources";
import { workspaceStateCopies } from "@/modules/localization/workspace-state-copy";
import type { CompanyWords } from "@/modules/localization/company-copy";
import { artworkApproval, fieldLabel } from "@/modules/trade-templates/domain/template";
import { formatMoney } from "@/modules/finance/format-money";
import { getValueCopy, warningLabel } from "@/modules/demo-value/copy";
import { getFinancialCopy } from "@/modules/localization/financial-copy";
import { projectLocationLabel } from "@/modules/localization/project-context";
import type { Route } from "next";
import Link from "next/link";

import { comparisonHref } from "@/modules/comparison-experience/route-state";
import type {
  CommercialObservationDTO,
  ProjectWorkspaceDTO,
} from "@/modules/projects/domain/project-workspace";
import type { Locale } from "@/modules/localization/config";
import { getInternalReviewCopy } from "@/modules/internal-review-experience/copy";
import { projectActionsHref } from "@/modules/internal-review-experience/route-state";

import { SectionHeading } from "@/components/ui/section-heading";
import { Table, NameCell } from "@/components/ui/table";
import { FactsList } from "@/components/ui/facts-list";
import ui from "@/components/ui/ui.module.css";
import styles from "./project-workspace-overview.module.css";

type ProjectWorkspaceOverviewProps = Readonly<{
  words: CompanyWords;
  locale: Locale;
  workspace: ProjectWorkspaceDTO;
  nextStep?: HomeDecision | null | undefined;
  canDraft?: boolean;
  editFields?: ReactNode;
}>;

const copy = {
  en: {
    eyebrow: "PROJECT INTELLIGENCE WORKSPACE",
    projectContext: "Project context",
    currentCommercial: "Current commercial position",
    noQuote: "No quote yet",
    quoteTitle: "Quote",
    quote: "Quotation before tax",
    forecast: "Forecast direct cost",
    actual: "Reconciled actual cost",
    evidence: "Evidence health",
    relatedKnowledge: "Related company knowledge",
    suppliers: "Suppliers",
    materials: "Materials",
    scope: "Scope categories",
    programme: "Programme",
    area: "Area",
    location: "Location",
    manager: "Project lead",
    unavailable: "Unavailable",
    restricted: "Restricted for this role",
    conflicted: "Conflicting records",
    stale: "Historical / stale",
    version: "Version",
    demo: "Synthetic demo data for {job}",
    warnings: "This project has data conditions that require attention.",
  },
  "zh-TW": {
    eyebrow: "專案智慧工作區",
    projectContext: "專案脈絡",
    currentCommercial: "目前商務狀況",
    noQuote: "尚無報價",
    quoteTitle: "報價",
    quote: "未稅報價",
    forecast: "預估直接成本",
    actual: "已核對實際成本",
    evidence: "資料依據狀態",
    relatedKnowledge: "相關公司知識",
    suppliers: "供應商",
    materials: "材料",
    scope: "工作範圍分類",
    programme: "工期",
    area: "面積",
    location: "地點",
    manager: "專案負責人",
    unavailable: "目前無法使用",
    restricted: "目前角色無權查看",
    conflicted: "資料紀錄不一致",
    stale: "歷史／已過期",
    version: "版本",
    demo: "{job}的虛構示範資料",
    warnings: "此專案有需要注意的資料狀態。",
  },
} as const;

function formatObservation(
  locale: Locale,
  observation: CommercialObservationDTO,
  labels: (typeof copy)[Locale],
) {
  if (observation.state === "RESTRICTED") {
    return <p className={styles.restricted}>{labels.restricted}</p>;
  }
  if (observation.state === "UNAVAILABLE") {
    return <p className={styles.unavailable}>{labels.unavailable}</p>;
  }
  if (observation.state === "CONFLICTED") {
    return <p className={styles.conflicted}>{labels.conflicted}</p>;
  }
  return (
    <div className={styles.metric}>
      <span>
        {getFinancialCopy(locale).observations[observation.observationType]} · {labels.version}{" "}
        {observation.versionNumber} ·{" "}
        {getFinancialCopy(locale).authorities[observation.authorityState]}
      </span>
      <strong>{formatMoney(observation.money.amount, observation.money.currency)}</strong>
      {observation.freshness === "STALE" ? <p className={styles.stale}>{labels.stale}</p> : null}
    </div>
  );
}

export function ProjectWorkspaceOverview({
  words,
  locale,
  workspace,
  nextStep,
  canDraft,
  editFields,
}: ProjectWorkspaceOverviewProps) {
  const labels = words((locale: Locale) => copy[locale], locale);
  const fieldName = (key: string, fallback: string) => {
    const f = workspace.project.template?.fields.find((f) => f.key === key);
    return f ? fieldLabel(f, locale) : fallback;
  };
  const printing = workspace.project.template && artworkApproval(workspace.project.template);
  const step = projectNextStep(
    nextStep,
    locale,
    workspace.project.template ? { tradeTemplate: workspace.project.template } : undefined,
  );
  const quoteUrl =
    `/${locale}/projects/${encodeURIComponent(workspace.project.businessKey)}/quote` as Route;
  const home = words(homeDeskCopy, locale);
  const openQuote = words(projectListCopy, locale).openQuote;
  const { activeQuote, quoteStatus } = workspace.commercial;
  const empty =
    quoteStatus === null || (quoteStatus === undefined && activeQuote.state === "UNAVAILABLE");
  const draft = empty && canDraft;
  const openDraft =
    !step &&
    quoteStatus === "DRAFT" &&
    workspace.permissions.canReadQuote &&
    workspace.project.status === "ACTIVE" &&
    workspace.project.stage !== "COMPLETE";
  const valueCopy = words(getValueCopy, locale);
  const actionCopy = words(getInternalReviewCopy, locale);
  const areaUnit =
    workspace.project.area.unit.toLowerCase() === "m2" ? "m²" : workspace.project.area.unit;
  const comparisonUrl = comparisonHref(locale, workspace.project.businessKey) as Route;

  return (
    <div className={styles.page}>
      {(step || openDraft || workspace.permissions.canRunComparison) && (
        <div className={styles.actions}>
          {step || openDraft ? (
            <Link
              className={`${ui.button} ${ui.primary}`}
              href={step ? (step.href as Route) : quoteUrl}
            >
              {nextStep?.kind === "ISSUE_QUOTE" ? home.ISSUE_QUOTE : (step?.label ?? openQuote)}
            </Link>
          ) : null}
          {workspace.permissions.canRunComparison ? (
            <Link className={`${ui.button} ${ui.secondary}`} href={comparisonUrl}>
              {valueCopy.compare} →
            </Link>
          ) : null}
        </div>
      )}
      <div className={styles.facts}>
        <FactsList
          rows={[
            ...(workspace.project.location.city
              ? [
                  {
                    key: "location",
                    label: fieldName("locationCity", labels.location),
                    value: projectLocationLabel(locale, workspace.project.location),
                  },
                ]
              : []),
            ...(workspace.project.area.value
              ? [
                  {
                    key: "area",
                    label: fieldName("areaQuantity", labels.area),
                    value: `${workspace.project.area.displayValue ?? workspace.project.area.value} ${workspace.project.area.displayUnit ?? areaUnit}`,
                    numeric: true,
                  },
                ]
              : []),
            ...(workspace.project.templateFields ?? []),
            ...(workspace.project.programmeWeeks
              ? [
                  {
                    key: "programme",
                    label: labels.programme,
                    value: `${workspace.project.programmeWeeks} ${locale === "en" ? "weeks" : "週"}`,
                    numeric: true,
                  },
                ]
              : []),
          ]}
        />
        {editFields}
      </div>
      {workspace.project.demoData ? (
        <p>{labels.demo.replace("{job}", workspace.project.name.display)}</p>
      ) : null}
      <section className={styles.panel} id="commercial-position" aria-labelledby="commercial-title">
        <SectionHeading id="commercial-title">
          {printing ? labels.quoteTitle : labels.currentCommercial}
        </SectionHeading>
        <div
          className={`${printing ? styles.single : styles.commercialSummary} ${ui.panel} ${ui.panelBody}`}
        >
          {activeQuote.state === "RESTRICTED" || !workspace.permissions.canReadQuote ? (
            <p className={styles.restricted}>{labels.restricted}</p>
          ) : empty ? (
            <EmptyState
              title={labels.noQuote}
              action={
                draft ? (
                  <Link className={`${ui.button} ${ui.secondary}`} href={quoteUrl}>
                    {home.DRAFT_QUOTE}
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <div className={styles.quote}>
              {quoteStatus && <Badge status={quoteStatus} locale={locale} words={words} />}
              {activeQuote.state === "VALUE" && (
                <p>
                  {labels.quote}{" "}
                  <strong>
                    {formatMoney(activeQuote.money.amount, activeQuote.money.currency)}
                  </strong>
                </p>
              )}
              {activeQuote.state === "VALUE" && activeQuote.freshness === "STALE" && (
                <p className={styles.stale}>{labels.stale}</p>
              )}
              {activeQuote.state !== "VALUE" && formatObservation(locale, activeQuote, labels)}
              <Link className={`${ui.button} ${ui.secondary}`} href={quoteUrl}>
                {openQuote}
              </Link>
            </div>
          )}
          {!printing && (
            <div>
              <p className={styles.eyebrow}>{labels.forecast}</p>
              {formatObservation(locale, workspace.commercial.activeForecast, labels)}
            </div>
          )}
        </div>
        {!printing && (
          <details>
            <summary>{labels.actual}</summary>
            {formatObservation(locale, workspace.commercial.reconciledActual, labels)}
          </details>
        )}
      </section>
      {!printing && (
        <section
          className={styles.attention}
          id="project-attention"
          aria-labelledby="project-attention-title"
        >
          <SectionHeading id="project-attention-title">{valueCopy.attention}</SectionHeading>
          {workspace.warnings.length ? (
            <ul>
              {workspace.warnings.map((warning) => (
                <li key={warning}>{words(warningLabel, locale, warning)}</li>
              ))}
            </ul>
          ) : (
            <p>{valueCopy.attentionEmpty}</p>
          )}
        </section>
      )}
      {!printing && (
        <section className={styles.grid}>
          <article className={styles.panel}>
            <SectionHeading
              actions={
                <span className={styles.status}>
                  {workspaceStateCopies[locale].evidence[workspace.evidenceHealth.state]}
                </span>
              }
            >
              {labels.evidence}
            </SectionHeading>
            <FactsList
              rows={[
                {
                  key: "fact-0",
                  label: locale === "zh-TW" ? "可存取資料來源" : "Accessible references",
                  value: <>{workspace.evidenceHealth.accessibleReferenceCount ?? "—"}</>,
                  numeric: true,
                },
                {
                  key: "fact-1",
                  label: locale === "zh-TW" ? "可存取文件" : "Accessible documents",
                  value: <>{workspace.evidenceHealth.accessibleDocumentCount ?? "—"}</>,
                  numeric: true,
                },
                {
                  key: "fact-2",
                  label: locale === "zh-TW" ? "過期資料" : "Stale records",
                  value: <>{workspace.evidenceHealth.staleCount ?? 0}</>,
                  numeric: true,
                },
                {
                  key: "fact-3",
                  label: locale === "zh-TW" ? "待處理衝突" : "Open conflicts",
                  value: <>{workspace.evidenceHealth.openConflictCount ?? 0}</>,
                  numeric: true,
                },
              ]}
            />
          </article>

          <article className={styles.panel}>
            <SectionHeading>{labels.projectContext}</SectionHeading>
            <FactsList
              rows={[
                ...(!workspace.project.template ||
                workspace.project.template.fields.some(
                  (f) => f.binding === "scopeCategoryIds" && !f.hidden,
                )
                  ? [
                      {
                        key: "fact-0",
                        label: fieldName("scopeCategoryIds", labels.scope),
                        value: (
                          <>
                            {workspace.project.scopeCategories
                              .map((category) => category.name.display)
                              .join(locale === "zh-TW" ? "、" : ", ")}
                          </>
                        ),
                        numeric: false,
                      },
                    ]
                  : []),
                {
                  key: "fact-1",
                  label: labels.suppliers,
                  value: <>{workspace.suppliers.length}</>,
                  numeric: true,
                },
                {
                  key: "fact-2",
                  label: labels.materials,
                  value: <>{workspace.materials.length}</>,
                  numeric: true,
                },
                {
                  key: "fact-3",
                  label: locale === "zh-TW" ? "未完成事項" : "Open actions",
                  value: <>{workspace.openActions.length}</>,
                  numeric: true,
                },
              ]}
            />
          </article>
        </section>
      )}

      {workspace.openActions.length > 0 ? (
        <section className={styles.panel} aria-labelledby="workspace-actions-title">
          <SectionHeading id="workspace-actions-title">{actionCopy.overviewActions}</SectionHeading>
          <Table
            caption={actionCopy.overviewActions}
            headings={[{ label: actionCopy.actionsTitle }, { label: actionCopy.dueDate }]}
          >
            {workspace.openActions.map((action) => (
              <tr key={action.actionKey}>
                <NameCell>
                  <Link
                    href={
                      projectActionsHref(
                        locale,
                        workspace.project.businessKey,
                        action.actionKey,
                      ) as Route
                    }
                  >
                    {action.title}
                  </Link>
                </NameCell>
                <td>{action.dueDate ?? actionCopy.noDueDate}</td>
              </tr>
            ))}
          </Table>
          <Link
            className={styles.questionLink}
            href={projectActionsHref(locale, workspace.project.businessKey) as Route}
          >
            {actionCopy.openActions}
          </Link>
        </section>
      ) : null}
    </div>
  );
}
