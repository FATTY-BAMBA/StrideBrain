import Link from "next/link";
import { randomUUID } from "node:crypto";
import type { Route } from "next";
import { getCatalog } from "@/modules/localization/catalog";
import { projectListCopy } from "@/modules/localization/project-list";
import type { Locale } from "@/modules/localization/config";
import type { GetProjectListOutcome } from "@/modules/projects/application/get-project-list";
import { stageGroup } from "@/modules/projects/domain/stage-groups";
import { projectNextStep } from "@/modules/projects/presentation";
import { ProjectStageForm } from "./project-stage-form";
import { Table, NameCell } from "@/components/ui/table";
import { Notice } from "@/components/ui/notice";
import { Icon } from "@/components/ui/icons";
import ui from "@/components/ui/ui.module.css";
import styles from "./project-list.module.css";

export function ProjectList({
  locale,
  outcome,
  canUpdate = false,
}: {
  locale: Locale;
  outcome: GetProjectListOutcome;
  canUpdate?: boolean;
}) {
  const catalog = getCatalog(locale);
  const copy = projectListCopy(locale);
  if (outcome.kind !== "AVAILABLE")
    return (
      <section className="empty-state" role="status">
        <div>
          <h2>{catalog["projects.unavailableTitle"]}</h2>
          <p>{catalog["projects.unavailableDescription"]}</p>
        </div>
      </section>
    );
  const closed = outcome.query.group === "closed" && !outcome.query.search;
  return (
    <div className={styles.groups}>
      {outcome.nextStepsUnavailable ? <Notice>{copy.unavailable}</Notice> : null}
      {outcome.projects.length ? (
        <Table
          stacked
          caption={catalog["nav.projects"]}
          headings={
            closed
              ? [{ label: copy.job }, { label: copy.closedOn }]
              : [
                  { label: copy.job },
                  { label: copy.stage },
                  { label: copy.next },
                  { label: copy.action, action: true, hidden: true },
                ]
          }
        >
          {outcome.projects.map((project) => {
            const next = projectNextStep(project.nextStep, locale);
            return (
              <tr key={project.businessKey} role="row">
                <NameCell>
                  <Link
                    href={`/${locale}/projects/${encodeURIComponent(project.businessKey)}` as Route}
                  >
                    {project.name}
                  </Link>
                  <span className={ui.marker}>
                    {project.businessKey}
                    {project.clientName ? ` · ${project.clientName}` : ""}
                  </span>
                </NameCell>
                {closed ? (
                  <td role="cell">
                    {project.completedAt
                      ? new Intl.DateTimeFormat(locale, {
                          timeZone: outcome.timezone,
                          year: "numeric",
                          month: "2-digit",
                          day: "2-digit",
                        }).format(new Date(project.completedAt))
                      : "—"}
                  </td>
                ) : (
                  <>
                    <td role="cell">
                      {stageGroup(project.stage)[locale]}
                      {canUpdate && project.stage !== "COMPLETE" ? (
                        <ProjectStageForm
                          key={`${project.businessKey}:${project.stage}`}
                          locale={locale}
                          businessKey={project.businessKey}
                          stage={project.stage}
                          idempotencyKey={randomUUID()}
                        />
                      ) : null}
                    </td>
                    <td role="cell">
                      {next?.sentence ?? (
                        <>
                          <span aria-hidden="true">—</span>
                          <span className={ui.srOnly}>{copy.nothing}</span>
                        </>
                      )}
                    </td>
                    <td role="cell" className={styles.nextAction}>
                      {next ? (
                        <Link href={next.href as Route}>
                          {next.label}
                          <Icon name="open" decorative />
                        </Link>
                      ) : null}
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </Table>
      ) : !outcome.query.search ? (
        <Notice>{copy.emptyStage}</Notice>
      ) : null}
    </div>
  );
}
