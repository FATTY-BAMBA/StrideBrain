import { getCompanyWords } from "@/lib/server/company-copy";
import { withRequestTiming } from "@/lib/server/request-timing";
import { assistantConfigured } from "@/lib/server/assistant-availability";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import { notFound, redirect } from "next/navigation";
import { HomeDeskScreen } from "@/components/home-desk/home-desk";
import { createHomeDeskService } from "@/lib/server/home-desk-services";
import { isSupportedLocale } from "@/modules/localization/config";
import { previewSessionOrigin } from "@/modules/preview-session/config";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { jobDraftAvailable } from "@/lib/server/job-draft-services";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ project?: string | string[] }>;
}) {
  return withRequestTiming("/[locale]", "page", async () => {
    await requirePageIdentity();
    const { locale } = await params;
    if (!isSupportedLocale(locale)) notFound();
    const words = await getCompanyWords();
    if (
      previewSessionOrigin(process.env) &&
      !(await resolveServerRuntimeContext().catch(() => null))
    ) {
      redirect(`/${locale}/preview`);
    }
    const identity = await resolveServerRuntimeContext().catch(() => null);
    const outcome = identity
      ? await createHomeDeskService(identity).execute({ ...identity, locale })
      : { kind: "UNAVAILABLE" as const };
    const requested = (await searchParams)?.project;
    return (
      <HomeDeskScreen
        words={words}
        locale={locale}
        outcome={outcome}
        assistantConfigured={assistantConfigured()}
        canDraftJob={await jobDraftAvailable(identity)}
        requestedProject={typeof requested === "string" ? requested : undefined}
      />
    );
  });
}
