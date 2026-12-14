"use client";
import { useCompanyWords } from "@/components/localization/company-copy-provider";

import type { FirmLists } from "@/modules/firm-lists/domain/contracts";

import { Fragment, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { getCatalog } from "@/modules/localization/catalog";
import { projectListCopy } from "@/modules/localization/project-list";
import type { Locale } from "@/modules/localization/config";
import type { GetProjectListOutcome } from "@/modules/projects/application/get-project-list";
import {
  stageGroup,
  templateStageGroups,
  type StageGroupKey,
} from "@/modules/projects/domain/stage-groups";
import { projectNextStep } from "@/modules/projects/presentation";
import { ProjectStageForm } from "./project-stage-form";
import { Table, NameCell } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { designSystemCopy } from "@/modules/localization/design-system";
import { Notice } from "@/components/ui/notice";
import ui from "@/components/ui/ui.module.css";
import styles from "./project-list.module.css";

export function ProjectList({
  locale,
  outcome,
  canUpdate = false,
  firmLists,
}: {
  locale: Locale;
  outcome: GetProjectListOutcome;
  canUpdate?: boolean;
  firmLists?: FirmLists | undefined;
}) {
  const words = useCompanyWords(firmLists);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [success, setSuccess] = useState<{
    key: string;
    name: string;
    group: StageGroupKey;
  } | null>(null);
  const triggers = useRef(new Map<string, HTMLButtonElement>());
  const notice = useRef<HTMLDivElement>(null);
  const prefix = useId();
  const projects = outcome.kind === "AVAILABLE" ? outcome.projects : null;
  useEffect(() => {
    if (success) (triggers.current.get(success.key) ?? notice.current)?.focus();
  }, [success, projects]);
  const close = (key: string) => {
    setOpenKey(null);
    triggers.current.get(key)?.focus();
  };
  const stageGroups = templateStageGroups(firmLists);
  const catalog = words(getCatalog, locale);
  const copy = words(projectListCopy, locale);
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
      {success ? (
        <div ref={notice} tabIndex={-1} className={styles.success}>
          <Notice>
            {copy.moved
              .replace("{stage}", stageGroups.find((group) => group.key === success.group)![locale])
              .replace("{name}", () => success.name)}
          </Notice>
        </div>
      ) : null}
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
            const next = projectNextStep(project.nextStep, locale, firmLists);
            return (
              <Fragment key={project.businessKey}>
                <tr
                  role="row"
                  className={openKey === project.businessKey ? styles.openRow : undefined}
                >
                  <NameCell>
                    <Link
                      href={
                        `/${locale}/projects/${encodeURIComponent(project.businessKey)}` as Route
                      }
                    >
                      {project.name}
                    </Link>
                    <span className={ui.marker}>
                      {project.businessKey}
                      {project.clientName ? ` · ${project.clientName}` : ""}
                    </span>
                    {project.templateFields?.map((f) => (
                      <span className={ui.marker} key={f.key}>
                        {f.label}：{f.value}
                      </span>
                    ))}
                  </NameCell>
                  {closed ? (
                    <td role="cell">{project.completedAt ?? "—"}</td>
                  ) : (
                    <>
                      <td role="cell">
                        {canUpdate && project.stage !== "COMPLETE" ? (
                          <button
                            type="button"
                            className={styles.stageTrigger}
                            ref={(element) => {
                              if (element) triggers.current.set(project.businessKey, element);
                              else triggers.current.delete(project.businessKey);
                            }}
                            aria-label={copy.change.replace(
                              "{stage}",
                              project.templateStageLabel ??
                                stageGroups.find((g) => g.key === stageGroup(project.stage).key)![
                                  locale
                                ],
                            )}
                            aria-expanded={openKey === project.businessKey}
                            aria-controls={`${prefix}-${encodeURIComponent(project.businessKey)}`}
                            onKeyDown={(event) => {
                              if (event.key === "Escape" && openKey === project.businessKey) {
                                event.preventDefault();
                                close(project.businessKey);
                              }
                            }}
                            onClick={() =>
                              setOpenKey(
                                openKey === project.businessKey ? null : project.businessKey,
                              )
                            }
                          >
                            {project.templateStageLabel ??
                              stageGroups.find((g) => g.key === stageGroup(project.stage).key)![
                                locale
                              ]}
                            <svg
                              viewBox="0 0 24 24"
                              aria-hidden="true"
                              fill="none"
                              stroke="currentColor"
                            >
                              <path d="m6 9 6 6 6-6" />
                            </svg>
                          </button>
                        ) : (
                          (project.templateStageLabel ??
                          stageGroups.find((g) => g.key === stageGroup(project.stage).key)![locale])
                        )}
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
                          <Link className={`${ui.button} ${ui.outline}`} href={next.href as Route}>
                            {next.label}
                            <span aria-hidden="true"> →</span>
                          </Link>
                        ) : null}
                      </td>
                    </>
                  )}
                </tr>
                {openKey === project.businessKey &&
                canUpdate &&
                project.stage !== "COMPLETE" &&
                !closed ? (
                  <tr
                    role="row"
                    id={`${prefix}-${encodeURIComponent(project.businessKey)}`}
                    className={styles.openRow}
                  >
                    <td role="cell" colSpan={4}>
                      <ProjectStageForm
                        firmLists={firmLists}
                        key={`${project.businessKey}:${project.stage}`}
                        locale={locale}
                        businessKey={project.businessKey}
                        name={project.name}
                        stage={project.stage}
                        onCancel={() => close(project.businessKey)}
                        onSaved={(group) => {
                          setSuccess({ key: project.businessKey, name: project.name, group });
                          setOpenKey(null);
                        }}
                      />
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </Table>
      ) : !outcome.query.search ? (
        <EmptyState
          title={copy.emptyStage}
          action={
            <Link className={`${ui.button} ${ui.secondary}`} href={`/${locale}/projects`}>
              {words(designSystemCopy, locale).clearFilters}
            </Link>
          }
        />
      ) : null}
    </div>
  );
}
