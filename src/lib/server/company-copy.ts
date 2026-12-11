import { companyWords } from "@/modules/localization/company-copy";
import { resolveServerRuntimeContext } from "./runtime-context";
/** Uses the existing request-cached identity/catalog; never a process-wide company. */
export async function getCompanyWords() {
  // Optional wording must not bypass a page's existing non-disclosing failure state.
  const context = await resolveServerRuntimeContext().catch(() => null);
  return companyWords(context?.firmLists);
}
