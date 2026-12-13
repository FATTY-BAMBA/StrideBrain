import Link from "next/link";
import { getCompanyWords } from "@/lib/server/company-copy";
import { notFound } from "next/navigation";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { isSupportedLocale } from "@/modules/localization/config";
import { tradeTemplate } from "@/modules/trade-templates/domain/template";
import { canManageTemplate } from "@/modules/trade-templates/application/manage-template";
import { templateCopy } from "@/modules/localization/trade-template";
import { TemplateSettings } from "@/components/trade-templates/template-settings";
import { FoundationPage } from "@/components/ui/foundation-page";
export default async function TemplatePage({ params }: { params: Promise<{ locale: string }> }) {
  await requirePageIdentity();
  const { locale } = await params;
  if (!isSupportedLocale(locale)) notFound();
  const context = await resolveServerRuntimeContext();
  if (!context?.capabilities.has("project:read")) notFound();
  const words = await getCompanyWords();
  const copy = words(templateCopy, locale);
  return (
    <FoundationPage
      eyebrow={<Link href={`/${locale}/settings`}>{locale === "zh-TW" ? "設定" : "Settings"}</Link>}
      title={copy.title}
      description={copy.description}
    >
      <TemplateSettings
        locale={locale}
        initial={tradeTemplate(context.firmLists)}
        editable={canManageTemplate(context)}
      />
    </FoundationPage>
  );
}
