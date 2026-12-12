import Link from "next/link";
import { getCatalog } from "@/modules/localization/catalog";
import { getCompanyWords } from "@/lib/server/company-copy";
import { withRequestTiming } from "@/lib/server/request-timing";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { FoundationPage } from "@/components/ui/foundation-page";
import { DraftableNewJob } from "@/components/projects/draftable-new-job";
import { jobDraftAvailable } from "@/lib/server/job-draft-services";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { createProjectWriteServices } from "@/lib/server/project-write-services";
import { generateJobReference, generateClientReference } from "@/lib/server/job-reference";
import { isSupportedLocale } from "@/modules/localization/config";
import { jobsCopy } from "@/modules/localization/jobs";

export default async function NewProjectPage({ params }: { params: Promise<{ locale: string }> }) {
  return withRequestTiming("/[locale]/projects/new", "page", async () => {
    await requirePageIdentity();
    const { locale } = await params;
    if (!isSupportedLocale(locale)) notFound();
    const words = await getCompanyWords();
    const context = await resolveServerRuntimeContext().catch(() => null);
    const copy = words(jobsCopy, locale, context?.firmLists);
    const allowed =
      context &&
      context.firmLists &&
      context.capabilities.has("project:create") &&
      context.capabilities.has("project:read");
    if (!allowed) notFound();
    const clients = allowed
      ? await createProjectWriteServices(context).listClients.execute({ ...context, locale })
      : null;
    return (
      <FoundationPage
        eyebrow={
          <Link href={`/${locale}/projects`}>{words(getCatalog, locale)["nav.projects"]}</Link>
        }
        title={copy.newJob}
        description={copy.description}
      >
        {allowed && clients?.kind === "AVAILABLE" ? (
          <DraftableNewJob
            locale={locale}
            enabled={await jobDraftAvailable(context)}
            initialForm={{
              idempotencyKey: randomUUID(),
              businessKey: generateJobReference(),
              clientBusinessKey: generateClientReference(),
              catalog: context.firmLists!,
              clients: clients.clients,
            }}
          />
        ) : (
          <p role="status">{copy.clientsUnavailable}</p>
        )}
      </FoundationPage>
    );
  });
}
