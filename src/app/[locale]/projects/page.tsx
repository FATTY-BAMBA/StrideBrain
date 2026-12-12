import { getCompanyWords } from "@/lib/server/company-copy";
import type { FirmLists } from "@/modules/firm-lists/domain/contracts";
import { withRequestTiming } from "@/lib/server/request-timing";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import { templateStageGroups } from "@/modules/projects/domain/stage-groups";
import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { FilterNav } from "@/components/ui/filter-nav";
import { FilterForm } from "@/components/ui/filter-form";
import { Notice } from "@/components/ui/notice";
import { ProjectList } from "@/components/projects/project-list";
import { createPagedProjectListService } from "@/lib/server/project-list-services";
import { projectListQuery } from "@/modules/projects/domain/project-list-query";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import type { GetProjectListOutcome } from "@/modules/projects/application/get-project-list";
import { getCatalog } from "@/modules/localization/catalog";
import { projectListCopy } from "@/modules/localization/project-list";
import { isSupportedLocale } from "@/modules/localization/config";
import ui from "@/components/ui/ui.module.css";
import styles from "@/components/projects/project-list.module.css";

export default async function ProjectsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  return withRequestTiming("/[locale]/projects", "page", async () => {
    await requirePageIdentity();
    const { locale } = await params;
    if (!isSupportedLocale(locale)) notFound();
    const words = await getCompanyWords();
    let firmLists: FirmLists | undefined;

    const query = projectListQuery((await searchParams) ?? {});
    let outcome: GetProjectListOutcome = { kind: "UNAVAILABLE" };
    let canCreate = false,
      canUpdate = false;
    try {
      const identity = await resolveServerRuntimeContext();
      if (identity) {
        firmLists = identity.firmLists;
        outcome = await createPagedProjectListService(identity).execute(
          { ...identity, locale },
          query,
        );
        canCreate =
          identity.capabilities.has("project:read") && identity.capabilities.has("project:create");
        canUpdate =
          identity.capabilities.has("project:read") && identity.capabilities.has("project:update");
      }
    } catch {
      /* Identity/list failures remain non-disclosing. */
    }
    const catalog = words(getCatalog, locale),
      copy = words(projectListCopy, locale);
    const stageGroups = templateStageGroups(firmLists);
    const base = `/${locale}/projects`;
    const newJob = (
      <Link className={`${ui.button} ${ui.primary}`} href={`${base}/new` as Route}>
        {copy.newJob}
      </Link>
    );
    const empty = outcome.kind === "AVAILABLE" && outcome.total === 0;
    const href = (page: number) => {
      const search = new URLSearchParams();
      if (query.search) search.set("search", query.search);
      else if (query.group) search.set("group", query.group);
      search.set("page", String(page));
      return `${base}?${search}` as Route;
    };
    return (
      <div className={`${ui.page} ${ui.listPage} ${styles.page}`}>
        <PageHeader
          context={locale === "en" ? "Workspace" : "工作區"}
          description={
            outcome.kind === "AVAILABLE"
              ? copy.context
                  .replace("{open}", String(outcome.open))
                  .replace("{closed}", String(outcome.closed))
              : catalog["projects.eyebrow"]
          }
          title={catalog["projects.title"]}
          actions={canCreate && !empty ? newJob : undefined}
        />
        {empty ? (
          <section className={styles.emptyState} role="status">
            <h2>{canCreate ? copy.empty : copy.noAccess}</h2>
            {canCreate ? (
              <>
                <p>{copy.first}</p>
                {newJob}
              </>
            ) : null}
          </section>
        ) : (
          <>
            {outcome.kind === "AVAILABLE" ? (
              <>
                <div className={`${styles.filters} ${ui.panel} ${ui.panelBody}`}>
                  <FilterNav
                    label={copy.filter}
                    items={[
                      {
                        href: base,
                        label: copy.open,
                        count: outcome.open,
                        active: !query.search && !query.group,
                      },
                      ...stageGroups.map((group) => ({
                        href: `${base}?group=${group.key}`,
                        label: group[locale],
                        count: outcome.counts.find((row) => row.key === group.key)?.count ?? 0,
                        active: !query.search && query.group === group.key,
                        divider: group.key === "closed",
                      })),
                    ]}
                  />
                  <div className={styles.search}>
                    <FilterForm sheet={false} role="search" loadingLabel={copy.loading}>
                      <div className={styles.searchField}>
                        <label className={ui.srOnly} htmlFor="project-search">
                          {copy.search}
                        </label>
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                        >
                          <circle cx="10" cy="10" r="7" />
                          <path d="m15 15 6 6" />
                        </svg>
                        <input
                          key={query.search}
                          id="project-search"
                          name="search"
                          type="search"
                          maxLength={100}
                          defaultValue={query.search}
                          placeholder={copy.placeholder}
                        />
                      </div>
                      <button className={`${ui.button} ${ui.secondary}`} type="submit">
                        {copy.searchButton}
                      </button>
                    </FilterForm>
                  </div>
                </div>
                {query.invalidGroup ? <Notice>{copy.invalidGroup}</Notice> : null}
                {query.search ? (
                  <>
                    <p>
                      {(outcome.matched === 1 ? copy.oneResult : copy.results)
                        .replace("{n}", String(outcome.matched))
                        .replace("{q}", () => query.search)}
                    </p>
                    {outcome.matched ? (
                      <Link className={styles.clearSearch} href={base as Route}>
                        {copy.clear}
                      </Link>
                    ) : (
                      <section className={styles.emptyState} role="status">
                        <h2>{copy.noMatch.replace("{q}", () => query.search)}</h2>
                        <p>{copy.searchHint}</p>
                        <Link className={`${ui.button} ${ui.secondary}`} href={base as Route}>
                          {copy.clear}
                        </Link>
                      </section>
                    )}
                  </>
                ) : null}
              </>
            ) : null}
            <ProjectList
              firmLists={firmLists}
              key={`${query.group ?? "open"}:${query.search}:${query.page}`}
              locale={locale}
              outcome={outcome}
              canUpdate={canUpdate}
            />
            {outcome.kind === "AVAILABLE" && (query.page > 1 || outcome.hasMore) ? (
              <nav className={ui.actions} aria-label={copy.job}>
                {query.page > 1 ? (
                  <Link className={ui.button} href={href(query.page - 1)}>
                    {copy.previous}
                  </Link>
                ) : null}
                {outcome.hasMore ? (
                  <Link className={ui.button} href={href(query.page + 1)}>
                    {copy.nextPage}
                  </Link>
                ) : null}
              </nav>
            ) : null}
          </>
        )}
      </div>
    );
  });
}
