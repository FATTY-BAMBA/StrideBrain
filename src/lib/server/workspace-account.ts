import { resolveServerWorkspace } from "./runtime-context";
import { GetWorkspaceAccount } from "@/modules/runtime-context/get-workspace-account";
import type { Locale } from "@/modules/localization/config";
export async function loadWorkspaceAccount(locale: Locale) {
  const loaded = await resolveServerWorkspace().catch(() => null);
  return loaded
    ? new GetWorkspaceAccount({ getOwnAccount: async () => loaded.account }).execute({
        ...loaded.context,
        locale,
      })
    : null;
}
