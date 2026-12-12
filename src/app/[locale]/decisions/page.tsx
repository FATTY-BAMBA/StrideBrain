import { getCompanyWords } from "@/lib/server/company-copy";
import { withRequestTiming } from "@/lib/server/request-timing";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import { notFound, redirect } from "next/navigation";
import { HomeDeskScreen } from "@/components/home-desk/home-desk";
import { createHomeDeskService } from "@/lib/server/home-desk-services";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { isSupportedLocale } from "@/modules/localization/config";
import { previewSessionOrigin } from "@/modules/preview-session/config";

export default async function DecisionsPage({ params }: { params: Promise<{ locale: string }> }) {
  return withRequestTiming("/[locale]/decisions", "page", async () => {
    await requirePageIdentity();
    const { locale } = await params;
    if (!isSupportedLocale(locale)) notFound();
    const words = await getCompanyWords();
    const identity = await resolveServerRuntimeContext().catch(() => null);
    if (!identity && previewSessionOrigin(process.env)) redirect(`/${locale}/preview`);
    const outcome = identity
      ? await createHomeDeskService(identity).execute({ ...identity, locale })
      : { kind: "UNAVAILABLE" as const };
    return <HomeDeskScreen words={words} locale={locale} outcome={outcome} complete />;
  });
}
