import { withRequestTiming } from "@/lib/server/request-timing";
import { requirePageIdentity } from "@/lib/server/require-page-identity";
import { notFound } from "next/navigation";
/** Catch unknown addresses inside the localized shell; this exposes no product route. */
export default async function UnknownAddress() {
  return withRequestTiming("/[locale]/[...missing]", "page", async () => {
    await requirePageIdentity();
    notFound();
  });
}
