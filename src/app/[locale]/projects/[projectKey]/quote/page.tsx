import { getCompanyWords } from "@/lib/server/company-copy";
import { withRequestTiming } from "@/lib/server/request-timing";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import { PageHeader } from "@/components/ui/page-header";
import ui from "@/components/ui/ui.module.css";
import { QuoteWorkspace } from "@/components/quote-issue/quote-workspace";
import { createQuoteIssueServices } from "@/lib/server/quote-issue-services";
import { notFound } from "next/navigation";
import { isSupportedLocale } from "@/modules/localization/config";
import { quoteDraftCopy } from "@/modules/localization/quote-draft";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { createQuoteDraftServices } from "@/lib/server/quote-draft-services";
export default async function QuotePage({
  params,
}: {
  params: Promise<{ locale: string; projectKey: string }>;
}) {
  return withRequestTiming("/[locale]/projects/[projectKey]/quote", "page", async () => {
    await requirePageIdentity();
    const { locale, projectKey } = await params;
    if (!isSupportedLocale(locale)) notFound();
    const words = await getCompanyWords();
    const context = await resolveServerRuntimeContext();
    const [view, issue] = context
      ? await Promise.all([
          Promise.resolve()
            .then(() =>
              createQuoteDraftServices(context).read.execute({ ...context, locale }, projectKey),
            )
            .catch(() => null),
          Promise.resolve()
            .then(() =>
              createQuoteIssueServices(context).read.execute({ ...context, locale }, projectKey),
            )
            .catch(() => null),
        ])
      : [null, null];
    return (
      <div data-quote-page className={`${ui.page} ${ui.quotePage}`}>
        {view?.kind === "AVAILABLE" ? (
          <QuoteWorkspace
            key={`${locale}:${projectKey}:${view.saved?.status ?? "DRAFT"}`}
            view={view}
            issue={issue?.kind === "AVAILABLE" ? issue : null}
            locale={locale}
          />
        ) : (
          <>
            <PageHeader context="StrideBrain" title={words(quoteDraftCopy, locale).title} />
            <p role="status">{words(quoteDraftCopy, locale).UNAVAILABLE}</p>
          </>
        )}
      </div>
    );
  });
}
