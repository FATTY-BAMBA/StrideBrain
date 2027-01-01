import { isOrderStatus } from "@/modules/trade-templates/domain/template";
import { notFound } from "next/navigation";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { artworkServices } from "@/lib/server/artwork-services";
import { isSupportedLocale } from "@/modules/localization/config";
import { ProductionTicket } from "@/components/artwork/production-ticket";
export default async function TicketPage({
  params,
}: {
  params: Promise<{ locale: string; projectKey: string }>;
}) {
  await requirePageIdentity();
  const { locale, projectKey } = await params;
  if (!isSupportedLocale(locale)) notFound();
  const c = await resolveServerRuntimeContext();
  if (!c) notFound();
  const view = await artworkServices(c).read({ ...c, locale }, projectKey);
  if (!view) notFound();
  return (
    <ProductionTicket
      timezone={c.firmLists?.timezone ?? "Asia/Taipei"}
      view={{
        ...view,
        template: {
          ...view.template,
          fields: view.template.fields.filter((f) => !isOrderStatus(f.key)),
        },
        values: Object.fromEntries(
          Object.entries(view.values).filter(([key]) => !isOrderStatus(key)),
        ),
      }}
      locale={locale}
    />
  );
}
