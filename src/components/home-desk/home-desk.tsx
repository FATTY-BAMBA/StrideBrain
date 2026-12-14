import { EmptyState } from "@/components/ui/empty-state";
import type { CompanyWords } from "@/modules/localization/company-copy";
import { isVisibleFinding } from "@/modules/economics/domain/claim-selection";
import { homeContext, homeItemCount, homeV2Copy } from "@/modules/localization/home-v2";
import { formatMoney } from "@/modules/finance/format-money";
import Link from "next/link";
import type { Route } from "next";
import type { Locale } from "@/modules/localization/config";
import { homeDeskCopy } from "@/modules/localization/home-desk";
import { findingsCopy } from "@/modules/localization/economics-findings";
import { comparisonHref } from "@/modules/comparison-experience/route-state";
import type { HomeDeskOutcome, HomeDesk } from "@/modules/home-desk/application/get-home-desk";
import {
  closedDifferenceText,
  closedLessonText,
  decisionPresentation,
} from "@/modules/home-desk/presentation";
import { HomeChat } from "@/components/assistant/home-chat";
import { StageCounts } from "./stage-counts";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHeading } from "@/components/ui/section-heading";
import { RowList, RecordRow } from "@/components/ui/row-list";
import { FactsList } from "@/components/ui/facts-list";
import ui from "@/components/ui/ui.module.css";
import styles from "./home-desk.module.css";

export function DecisionList({
  words,
  locale,
  desk,
  complete = false,
}: {
  words: CompanyWords;
  locale: Locale;
  desk: HomeDesk;
  complete?: boolean;
}) {
  const copy = words(homeDeskCopy, locale);
  const items = complete ? desk.decisions : desk.decisions.slice(0, 5);
  return (
    <>
      {desk.decisionsUnavailable ? <p role="status">{copy.partial}</p> : null}
      {!items.length && !desk.decisionsUnavailable && !desk.findingsNotices.length ? (
        <EmptyState title={copy.noDecisions} />
      ) : null}
      {items.length || desk.findingsNotices.length ? (
        <RowList panel>
          {items.map((item) => {
            const view = decisionPresentation(
              item,
              locale,
              desk.catalog.workCategories,
              desk.catalog,
            );
            const hasFinding =
              !!item.claim &&
              isVisibleFinding(item.claim) &&
              (item.kind === "REVIEW_QUOTE" || item.kind === "ISSUE_QUOTE");
            return (
              <RecordRow
                key={item.key}
                name={
                  <>
                    {item.project.name}
                    {hasFinding ? (
                      <span className={`${ui.badge} ${styles.attention}`}>
                        {words(homeV2Copy, locale).attention}
                      </span>
                    ) : null}
                  </>
                }
                action={
                  <Link className={`${ui.button} ${ui.outline}`} href={view.href as Route}>
                    {view.label}
                    <span aria-hidden="true"> →</span>
                  </Link>
                }
              >
                <p>{view.sentence}</p>
                {view.moreFindings ? <p className={styles.muted}>{view.moreFindings}</p> : null}
                {item.kind === "ISSUE_QUOTE" && item.comparisonHint ? (
                  <p className={styles.muted}>
                    {item.comparisonHint === "NOT_RUN"
                      ? copy.comparisonNotRun
                      : copy.comparisonOutOfDate}{" "}
                    ·{" "}
                    <Link
                      href={
                        `/${locale}/projects/${encodeURIComponent(item.project.businessKey)}/quote#quote-comparison` as Route
                      }
                    >
                      {copy.openComparison}
                    </Link>
                  </p>
                ) : null}
              </RecordRow>
            );
          })}
          {desk.findingsNotices.map((notice) => (
            <RecordRow key={notice.project.businessKey} name={notice.project.name}>
              <Link href={comparisonHref(locale, notice.project.businessKey) as Route}>
                {
                  words(findingsCopy, locale)[
                    notice.kind === "OUT_OF_DATE" ? "outOfDate" : "unavailable"
                  ]
                }
              </Link>
            </RecordRow>
          ))}
        </RowList>
      ) : null}
      {!complete && desk.decisions.length > 5 ? (
        <Link className={styles.more} href={`/${locale}/decisions` as Route}>
          {copy.all.replace("{count}", String(desk.decisions.length))} →
        </Link>
      ) : null}
    </>
  );
}

export function HomeDeskScreen({
  words,
  locale,
  outcome,
  complete = false,
  requestedProject,
  canDraftJob = false,
  assistantConfigured = false,
}: {
  words: CompanyWords;
  locale: Locale;
  outcome: HomeDeskOutcome;
  complete?: boolean;
  requestedProject?: string | undefined;
  canDraftJob?: boolean;
  assistantConfigured?: boolean;
}) {
  const copy = words(homeDeskCopy, locale);
  if (outcome.kind !== "AVAILABLE")
    return (
      <section className={styles.page}>
        <PageHeader
          context={
            complete ? (
              <Link href={`/${locale}` as Route}>{locale === "en" ? "Home" : "首頁"}</Link>
            ) : locale === "en" ? (
              "Workspace"
            ) : (
              "工作區"
            )
          }
          title={complete ? copy.decisions : copy.title}
        />
        <p role="status">{copy.unavailable}</p>
      </section>
    );
  const desk = outcome;
  const projectKey = requestedProject
    ? desk.projects.find((job) => job.businessKey === requestedProject)?.businessKey
    : undefined;
  if (complete)
    return (
      <section className={styles.page}>
        <PageHeader
          context={<Link href={`/${locale}` as Route}>{locale === "en" ? "Home" : "首頁"}</Link>}
          title={copy.decisions}
        />
        <SectionHeading rule={false}>
          {copy.needs}
          {desk.decisions.length > 0 ? (
            <span className={`${ui.badge} ${ui.draft} ${styles.countBadge}`}>
              {homeItemCount(desk.decisions.length, locale)}
            </span>
          ) : null}
        </SectionHeading>
        <DecisionList words={words} locale={locale} desk={desk} complete />
      </section>
    );
  return (
    <div className={styles.page}>
      <PageHeader
        context={locale === "en" ? "Workspace" : "工作區"}
        description={homeContext(desk.today, desk.decisions.length, locale)}
        display
        title={copy.title}
        actions={
          desk.canCreate ? (
            <Link
              className={`${ui.button} ${ui.outline}`}
              href={`/${locale}/projects/new` as Route}
            >
              + {copy.newJob}
            </Link>
          ) : undefined
        }
      />
      {!desk.projects.length ? (
        <>
          <EmptyState
            title={copy.empty}
            action={
              desk.canCreate ? (
                <Link className={`${ui.button} ${ui.secondary}`} href={`/${locale}/projects/new`}>
                  {copy.newJob}
                </Link>
              ) : undefined
            }
          />
          {desk.canCreate && canDraftJob ? (
            <HomeChat
              template={desk.catalog.tradeTemplate}
              locale={locale}
              variant="home"
              canDraftJob
              canReadQuote={desk.canReadQuote}
            />
          ) : null}
        </>
      ) : (
        <>
          <HomeChat
            template={desk.catalog.tradeTemplate}
            locale={locale}
            variant="home"
            canReadQuote={desk.canReadQuote}
            examples={
              !projectKey && assistantConfigured && desk.assistantEnabled ? desk.examples : []
            }
            canDraftJob={desk.canCreate && canDraftJob}
            projectKey={projectKey}
          />
          <div className={styles.columns}>
            <section className={styles.section} aria-labelledby="needs-title">
              <SectionHeading id="needs-title" rule={false}>
                {copy.needs}
                {desk.decisions.length > 0 ? (
                  <span className={`${ui.badge} ${ui.draft} ${styles.countBadge}`}>
                    {homeItemCount(desk.decisions.length, locale)}
                  </span>
                ) : null}
              </SectionHeading>
              <DecisionList words={words} locale={locale} desk={desk} />
            </section>
            <div className={styles.aside}>
              <section className={styles.section} aria-labelledby="stages-title">
                <SectionHeading id="stages-title" rule={false}>
                  {copy.stages}
                </SectionHeading>
                <StageCounts
                  catalog={desk.catalog}
                  locale={locale}
                  counts={desk.stageCounts}
                  variant="strip"
                />
              </section>

              {desk.closedJobs.length > 0 || desk.closedJobsUnavailable ? (
                <section className={styles.section} aria-labelledby="learned-title">
                  <SectionHeading id="learned-title" rule={false}>
                    {copy.learned}
                  </SectionHeading>
                  {desk.closedJobsUnavailable ? (
                    <p role="status">{copy.lessonsUnavailable}</p>
                  ) : !desk.closedJobs.length ? (
                    <p className={styles.muted}>{copy.noLessons}</p>
                  ) : null}
                  {desk.closedJobs.length ? (
                    <RowList panel>
                      {desk.closedJobs.map(
                        ({ project, lesson, costDifference, financialState }) => (
                          <RecordRow
                            key={project.businessKey}
                            name={
                              <Link
                                href={
                                  `/${locale}/projects/${encodeURIComponent(project.businessKey)}` as Route
                                }
                              >
                                {project.name}
                              </Link>
                            }
                          >
                            {lesson ? (
                              <>
                                {costDifference ? (
                                  <p
                                    className={styles.costDifference}
                                    data-direction={costDifference.direction}
                                  >
                                    {closedDifferenceText(costDifference, lesson.currency, locale)}
                                  </p>
                                ) : null}
                              </>
                            ) : null}
                            {lesson ? (
                              <div className={`${ui.factsWidth} ${styles.lessonFacts}`}>
                                <FactsList
                                  rows={[
                                    {
                                      key: "quote",
                                      label: copy.quote,
                                      value: formatMoney(lesson.quoteBeforeTax, lesson.currency),
                                      numeric: true,
                                    },
                                    {
                                      key: "actual",
                                      label: copy.actual,
                                      value: formatMoney(lesson.actualCost, lesson.currency),
                                      numeric: true,
                                    },
                                  ]}
                                />
                              </div>
                            ) : null}
                            {lesson ? (
                              <>
                                <p className={styles.lesson}>
                                  {closedLessonText(lesson, locale, outcome.catalog.workCategories)}
                                </p>
                              </>
                            ) : financialState === "UNAVAILABLE" ? (
                              copy.figuresUnavailable
                            ) : (
                              "—"
                            )}
                          </RecordRow>
                        ),
                      )}
                    </RowList>
                  ) : null}
                </section>
              ) : null}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
