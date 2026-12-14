import { projectListCopy } from "@/modules/localization/project-list";
import { getCompanyWords } from "@/lib/server/company-copy";
import { withRequestTiming } from "@/lib/server/request-timing";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import Link from "next/link";
import { Table, NameCell } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import type { Route } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Notice } from "@/components/ui/notice";
import { designSystemCopy } from "@/modules/localization/design-system";
import styles from "@/components/ui/ui.module.css";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { createClientServices } from "@/lib/server/client-services";
import { isSupportedLocale } from "@/modules/localization/config";
import { clientRecordsCopy } from "@/modules/localization/client-records";
export default async function ClientsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return withRequestTiming("/[locale]/clients", "page", async () => {
    await requirePageIdentity();
    const { locale } = await params;
    if (!isSupportedLocale(locale)) notFound();
    const words = await getCompanyWords();
    const c = words(clientRecordsCopy, locale),
      query = await searchParams,
      context = await resolveServerRuntimeContext();
    if (!context?.capabilities.has("client:read")) notFound();
    const search = query.search ?? "",
      page = query.page === undefined ? 1 : Number(query.page);
    const result = await createClientServices(context).list.execute(
      { ...context, locale },
      { search, page },
    );
    const href = (n: number) =>
      `/${locale}/clients?${new URLSearchParams({ page: String(n), search: typeof search === "string" ? search : "" })}` as Route;
    return (
      <div className={`${styles.page} ${styles.listPage}`}>
        <PageHeader
          context={words(designSystemCopy, locale).workspace}
          title={c.title}
          description={c.description}
        />
        <ListToolbar
          role="search"
          loadingLabel={words(designSystemCopy, locale).loading}
          search={{
            id: "client-search",
            label: c.search,
            placeholder: c.search,
            value: typeof search === "string" ? search : "",
            maxLength: 100,
          }}
        >
          <Button type="submit" variant="secondary">
            {c.searchButton}
          </Button>
        </ListToolbar>
        {result.kind === "AVAILABLE" ? (
          <>
            {result.clients.length ? (
              <Table
                caption={c.title}
                headings={[{ label: words(designSystemCopy, locale).name }, { label: c.reference }]}
              >
                {result.clients.map((client) => {
                  const name = locale === "zh-TW" ? client.nameZhTw : client.nameEn;
                  return (
                    <tr key={client.businessKey}>
                      <NameCell>
                        <Link
                          href={
                            `/${locale}/clients/${encodeURIComponent(client.businessKey)}` as Route
                          }
                        >
                          {name}
                        </Link>
                        {!client.active ? (
                          <small className={styles.marker}>{c.retired}</small>
                        ) : null}
                      </NameCell>
                      <td>{client.businessKey}</td>
                    </tr>
                  );
                })}
              </Table>
            ) : (
              <EmptyState
                title={search ? words(designSystemCopy, locale).emptyFiltered : c.empty}
                description={search ? undefined : c.emptyDescription}
                action={
                  search ? (
                    <Link
                      className={`${styles.button} ${styles.secondary}`}
                      href={`/${locale}/clients`}
                    >
                      {words(designSystemCopy, locale).clearFilters}
                    </Link>
                  ) : context.capabilities.has("project:create") ? (
                    <Link
                      className={`${styles.button} ${styles.secondary}`}
                      href={`/${locale}/projects/new`}
                    >
                      {words(projectListCopy, locale).newJob}
                    </Link>
                  ) : undefined
                }
              />
            )}
            <nav className={styles.pagination} aria-label={c.title}>
              {page > 1 && <Link href={href(page - 1)}>{c.previous}</Link>}
              {result.hasMore && <Link href={href(page + 1)}>{c.next}</Link>}
            </nav>
          </>
        ) : (
          <Notice tone="error">{c.FAILED}</Notice>
        )}
      </div>
    );
  });
}
