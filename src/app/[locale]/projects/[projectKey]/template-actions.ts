"use server";
import { tradeTemplateServices } from "@/lib/server/trade-template-services";
import { revalidatePath } from "next/cache";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { isSupportedLocale } from "@/modules/localization/config";
export async function saveProjectFields(
  locale: string,
  key: string,
  values: unknown,
  revision: number,
  idempotencyKey: string,
) {
  if (!isSupportedLocale(locale)) return { kind: "INVALID" as const };
  const c = await resolveServerRuntimeContext();
  if (!c) return { kind: "UNAVAILABLE" as const };
  try {
    const result = await tradeTemplateServices(c).fields.execute(
      c,
      key,
      values,
      revision,
      idempotencyKey,
    );
    if (result.kind === "SAVED") revalidatePath(`/${locale}/projects/${key}`);
    return result;
  } catch {
    return { kind: "UNAVAILABLE" as const };
  }
}
