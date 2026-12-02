import { resolveServerRuntimeContext, resolveServerWorkspaceIdentity } from "./runtime-context";
import { GetWorkspaceAccount } from "@/modules/runtime-context/get-workspace-account";
import type { Locale } from "@/modules/localization/config";
export async function loadWorkspaceAccount(locale: Locale) {
  const [context, identity] = await Promise.all([
    resolveServerRuntimeContext().catch(() => null),
    resolveServerWorkspaceIdentity().catch(() => null),
  ]);
  if (!context || !identity) return null;
  return new GetWorkspaceAccount({ getOwnAccount: async () => identity.account }).execute({
    ...context,
    locale,
  });
}
