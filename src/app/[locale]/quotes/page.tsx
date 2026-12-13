import { getCompanyWords } from "@/lib/server/company-copy";
import { withRequestTiming } from "@/lib/server/request-timing";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import Link from "next/link";
import type { Route } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Notice } from "@/components/ui/notice";
import { designSystemCopy } from "@/modules/localization/design-system";
import styles from "@/components/ui/ui.module.css";
import { QuoteListNav } from "@/components/quotes/quote-list-nav";
import { QuoteListTable } from "@/components/quotes/quote-list-table";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { createQuoteListService } from "@/lib/server/quote-list-services";
import { isSupportedLocale } from "@/modules/localization/config";
import { quoteListCopy } from "@/modules/localization/quote-list";
import { QUOTE_LIST_STATUSES } from "@/modules/quotes/domain/quote-list";
export default async function QuotesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return withRequestTiming("/[locale]/quotes", "page", async () => {
    await requirePageIdentity();
    const { locale } = await params;
    if (!isSupportedLocale(locale)) notFound();
    const words = await getCompanyWords();
    const search = await searchParams,
      context = await resolveServerRuntimeContext();
    if (search.status === "") {
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(search)) {
        if (key === "status" || value === undefined) continue;
        for (const item of Array.isArray(value) ? value : [value]) query.append(key, item);
      }
      redirect(`/${locale}/quotes${query.size ? `?${query}` : ""}`);
    }
    const c = words(quoteListCopy, locale);
    const emptyMessage = c.firstQuote;
    const status = search.status || null,
      page = search.page === undefined ? 1 : Number(search.page);
    const result = context
      ? await createQuoteListService(context).execute({ ...context, locale }, { status, page })
      : null;
    const href = (n: number) =>
      `/${locale}/quotes?${new URLSearchParams({ page: String(n), ...(typeof status === "string" ? { status } : {}) })}` as Route;
    return (
      <div className={`${styles.page} ${styles.listPage}`}>
        <PageHeader
          context={words(designSystemCopy, locale).workspace}
          title={c.title}
          description={c.description}
        />
        <QuoteListNav
          words={words}
          locale={locale}
          active="quotes"
          canReadPrices={context?.capabilities.has("quote:read") === true}
        />
        <ListToolbar loadingLabel={words(designSystemCopy, locale).loading}>
          <Field
            as="select"
            id="quote-status"
            label={c.status}
            hideLabel
            name="status"
            defaultValue={typeof status === "string" ? status : ""}
          >
            <option value="">{c.all}</option>
            {QUOTE_LIST_STATUSES.map((s) => (
              <option key={s} value={s}>
                {c[s]}
              </option>
            ))}
          </Field>
          <Button data-filter-submit type="submit" variant="secondary">
            {c.filter}
          </Button>
        </ListToolbar>
        {result?.kind === "AVAILABLE" ? (
          <>
            <QuoteListTable
              words={words}
              emptyAction={
                <Link
                  className={`${styles.button} ${styles.secondary}`}
                  href={(status ? `/${locale}/quotes` : `/${locale}/projects`) as Route}
                >
                  {words(designSystemCopy, locale)[status ? "clearFilters" : "openJobs"]}
                </Link>
              }
              rows={result.rows}
              locale={locale}
              jobLabel={c.job}
              emptyMessage={!status && page === 1 ? emptyMessage : c.empty}
            />
            <nav className={styles.pagination} aria-label={c.title}>
              {page > 1 && <Link href={href(page - 1)}>{c.previous}</Link>}
              {result.hasMore && <Link href={href(page + 1)}>{c.next}</Link>}
            </nav>
          </>
        ) : (
          <Notice tone="error">{c.unavailable}</Notice>
        )}
      </div>
    );
  });
}
