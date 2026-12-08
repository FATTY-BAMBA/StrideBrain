"use server";
import { tradeTemplateServices } from "@/lib/server/trade-template-services";
import { revalidatePath } from "next/cache";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { isSupportedLocale } from "@/modules/localization/config";
export async function saveTemplateAction(locale: unknown, input: unknown, key: unknown) {
  if (
    typeof locale !== "string" ||
    !isSupportedLocale(locale) ||
    typeof key !== "string" ||
    JSON.stringify(input)?.length > 32000
  )
    return { kind: "INVALID" as const };
  const context = await resolveServerRuntimeContext();
  if (!context) return { kind: "UNAVAILABLE" as const };
  try {
    const result = await tradeTemplateServices(context).manage.execute(context, input, key);
    if (result.kind === "SAVED") revalidatePath("/", "layout");
    return result;
  } catch {
    return { kind: "UNAVAILABLE" as const };
  }
}
