import { getCompanyWords } from "@/lib/server/company-copy";
import { withRequestTiming } from "@/lib/server/request-timing";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FoundationPage } from "@/components/ui/foundation-page";
import { assistantCopy } from "@/modules/localization/assistant";
import { isSupportedLocale } from "@/modules/localization/config";
export default async function AiDataPage({ params }: { params: Promise<{ locale: string }> }) {
  return withRequestTiming("/[locale]/ai-data", "page", async () => {
    await requirePageIdentity();
    const { locale } = await params;
    if (!isSupportedLocale(locale)) notFound();
    const words = await getCompanyWords();
    const c = words(assistantCopy, locale);
    return (
      <FoundationPage
        eyebrow={<Link href={`/${locale}/settings`}>{locale === "en" ? "Settings" : "設定"}</Link>}
        title={c.data}
        description={c.dataIntro}
      >
        <div className="assistant-data">
          <p>{c.dataSent}</p>
          <p>{c.dataNever}</p>
          <p>
            {c.dataTraining} <a href="https://ai.google.dev/gemini-api/terms">{c.terms}</a>
          </p>
          <p>{c.dataOff}</p>
          <Link href={`/${locale}/settings`}>{c.title}</Link>
        </div>
      </FoundationPage>
    );
  });
}
