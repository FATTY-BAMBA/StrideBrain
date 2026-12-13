import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import { Panel } from "@/components/ui/panel";
import { getCompanyWords } from "@/lib/server/company-copy";
import { withRequestTiming } from "@/lib/server/request-timing";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import Link from "next/link";
import type { Route } from "next";
import { notFound } from "next/navigation";
import { FoundationPage } from "@/components/ui/foundation-page";
import { ClientDetailsForm } from "@/components/clients/client-details-form";
import { QuoteListTable } from "@/components/quotes/quote-list-table";
import { createClientServices } from "@/lib/server/client-services";
import { createQuoteListService } from "@/lib/server/quote-list-services";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { isSupportedLocale } from "@/modules/localization/config";
import { clientRecordsCopy } from "@/modules/localization/client-records";
import { PROJECT_STAGES } from "@/modules/projects/domain/job-input";
import { stageGroup, templateStageGroups } from "@/modules/projects/domain/stage-groups";
export default async function ClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; clientKey: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return withRequestTiming("/[locale]/clients/[clientKey]", "page", async () => {
    await requirePageIdentity();
    const { locale, clientKey } = await params;
    if (!isSupportedLocale(locale)) notFound();
    const words = await getCompanyWords();
    const c = words(clientRecordsCopy, locale),
      context = await resolveServerRuntimeContext();
    if (!context?.capabilities.has("client:read")) notFound();
    const service = createClientServices(context),
      runtime = { ...context, locale },
      result = await service.get.execute(runtime, clientKey);
    if (result.kind !== "AVAILABLE") notFound();
    const search = await searchParams,
      jobsPage = search.jobsPage === undefined ? 1 : Number(search.jobsPage),
      quotesPage = search.quotesPage === undefined ? 1 : Number(search.quotesPage);
    const [jobs, quotes] = await Promise.all([
      service.jobs.execute(runtime, clientKey, jobsPage),
      createQuoteListService(context).execute(runtime, {
        status: null,
        page: quotesPage,
        clientKey,
      }),
    ]);
    const href = (kind: "jobsPage" | "quotesPage", page: number) =>
      `/${locale}/clients/${encodeURIComponent(clientKey)}?${new URLSearchParams({ jobsPage: String(jobsPage), quotesPage: String(quotesPage), [kind]: String(page) })}` as Route;
    return (
      <FoundationPage
        wide
        eyebrow={<Link href={`/${locale}/clients` as Route}>{c.title}</Link>}
        title={locale === "zh-TW" ? result.client.nameZhTw : result.client.nameEn}
        description={result.client.businessKey}
      >
        <ClientDetailsForm
          client={result.client}
          canEdit={result.canEdit}
          locale={locale}
          clientTypes={context.firmLists?.clientTypes ?? []}
        />
        <section>
          <SectionHeading>{c.jobs}</SectionHeading>
          <Panel>
            {jobs.kind === "AVAILABLE" ? (
              <>
                {jobs.jobs.length ? (
                  <ul className="records-list">
                    {jobs.jobs.map((job) => (
                      <li key={job.businessKey}>
                        <Link
                          href={
                            `/${locale}/projects/${encodeURIComponent(job.businessKey)}` as Route
                          }
                        >
                          {job.name}
                        </Link>
                        <span>
                          {job.businessKey} ·{" "}
                          {PROJECT_STAGES.includes(job.stage as (typeof PROJECT_STAGES)[number])
                            ? templateStageGroups(context.firmLists).find(
                                (group) =>
                                  group.key ===
                                  stageGroup(job.stage as (typeof PROJECT_STAGES)[number]).key,
                              )![locale]
                            : job.stage}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState title={c.noJobs} />
                )}
                <nav className="records-pagination" aria-label={c.jobs}>
                  {jobsPage > 1 && <Link href={href("jobsPage", jobsPage - 1)}>{c.previous}</Link>}
                  {jobs.hasMore && <Link href={href("jobsPage", jobsPage + 1)}>{c.next}</Link>}
                </nav>
              </>
            ) : (
              <p>{c.FAILED}</p>
            )}
          </Panel>
        </section>
        <section>
          <SectionHeading>{c.quotes}</SectionHeading>
          <>
            {quotes.kind === "AVAILABLE" ? (
              <>
                <QuoteListTable words={words} rows={quotes.rows} locale={locale} />
                <nav className="records-pagination" aria-label={c.quotes}>
                  {quotesPage > 1 && (
                    <Link href={href("quotesPage", quotesPage - 1)}>{c.previous}</Link>
                  )}
                  {quotes.hasMore && (
                    <Link href={href("quotesPage", quotesPage + 1)}>{c.next}</Link>
                  )}
                </nav>
              </>
            ) : (
              <p>{c.FAILED}</p>
            )}
          </>
        </section>
      </FoundationPage>
    );
  });
}
