import { getCompanyWords } from "@/lib/server/company-copy";
import { withRequestTiming } from "@/lib/server/request-timing";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import { notFound } from "next/navigation";
import { FoundationPage } from "@/components/ui/foundation-page";
import { assistantCopy } from "@/modules/localization/assistant";
import { isSupportedLocale } from "@/modules/localization/config";
export default async function CustomerCarePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  return withRequestTiming("/[locale]/customer-care", "page", async () => {
    await requirePageIdentity();
    const { locale } = await params;
    if (!isSupportedLocale(locale)) notFound();
    const words = await getCompanyWords();
    const c = words(assistantCopy, locale);
    return (
      <FoundationPage
        eyebrow={locale === "en" ? "Workspace" : "工作區"}
        title={c.customerCare}
        description={c.careDescription}
      />
    );
  });
}
