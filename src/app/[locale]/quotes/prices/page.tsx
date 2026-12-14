import { getCompanyWords } from "@/lib/server/company-copy";
import { withRequestTiming } from "@/lib/server/request-timing";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import Link from "next/link";
import type { Route } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Button } from "@/components/ui/button";
import { designSystemCopy } from "@/modules/localization/design-system";
import { Notice } from "@/components/ui/notice";
import { QuoteListNav } from "@/components/quotes/quote-list-nav";
import { PriceListTable } from "@/components/price-list/price-list-table";
import ui from "@/components/ui/ui.module.css";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { createPriceListService } from "@/lib/server/price-list-services";
import { isSupportedLocale } from "@/modules/localization/config";
import { priceListCopy } from "@/modules/localization/price-list";
export default async function PricesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return withRequestTiming("/[locale]/quotes/prices", "page", async () => {
    await requirePageIdentity();
    const { locale } = await params;
    if (!isSupportedLocale(locale)) notFound();
    const words = await getCompanyWords();
    const context = await resolveServerRuntimeContext();
    if (!context?.capabilities.has("quote:read") || !context.capabilities.has("project:read"))
      notFound();
    const c = words(priceListCopy, locale),
      search = await searchParams;
    const page =
      search.page === undefined
        ? 1
        : typeof search.page === "string" && /^\d{1,5}$/.test(search.page)
          ? Number(search.page)
          : 0;
    const term = search.search ?? "";
    const result = await createPriceListService(context).execute(
      { ...context, locale },
      { mode: "LIST", search: term, unit: "", page, projectKey: null },
    );
    const href = (page: number) =>
      `/${locale}/quotes/prices?${new URLSearchParams({ page: String(page), search: typeof term === "string" ? term : "" })}` as Route;
    return (
      <div className={`${ui.page} ${ui.listPage}`}>
        <PageHeader
          context={locale === "en" ? "Workspace" : "工作區"}
          title={c.title}
          description={c.description}
        />
        <QuoteListNav words={words} locale={locale} active="prices" canReadPrices />
        <ListToolbar
          role="search"
          loadingLabel={c.loading}
          search={{
            id: "price-search",
            label: c.search,
            placeholder: c.search,
            value: typeof term === "string" ? term : "",
            maxLength: 500,
          }}
        >
          <Button type="submit" variant="secondary">
            {c.searchAction}
          </Button>
        </ListToolbar>
        {result.kind === "AVAILABLE" ? (
          <>
            <PriceListTable
              words={words}
              rows={result.rows}
              locale={locale}
              emptyMessage={words(designSystemCopy, locale)[term ? "emptyFiltered" : "emptyList"]}
              emptyAction={
                <Link
                  className={`${ui.button} ${ui.secondary}`}
                  href={(term ? `/${locale}/quotes/prices` : `/${locale}/projects`) as Route}
                >
                  {words(designSystemCopy, locale)[term ? "clearFilters" : "openJobs"]}
                </Link>
              }
            />
            <nav className={ui.pagination} aria-label={c.title}>
              {page > 1 && <Link href={href(page - 1)}>{c.previous}</Link>}
              {result.hasMore && <Link href={href(page + 1)}>{c.next}</Link>}
            </nav>
          </>
        ) : (
          <Notice tone="error">{result.kind === "INVALID" ? c.invalid : c.unavailable}</Notice>
        )}
      </div>
    );
  });
}
