"use server";
import {
  artworkStorageOperation,
  reportArtworkStorageFailure,
} from "@/lib/storage/artwork-storage-failure";
import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { artworkServices } from "@/lib/server/artwork-services";
import { revalidatePath } from "next/cache";
import { isSupportedLocale } from "@/modules/localization/config";
export async function artworkAction(locale: string, key: string, input: unknown) {
  if (!isSupportedLocale(locale)) return { kind: "INVALID" as const };
  const context = await resolveServerRuntimeContext();
  if (!context) return { kind: "UNAVAILABLE" as const };
  try {
    const result = await artworkServices(context).execute({ ...context, locale }, key, input);
    if (result.kind === "SAVED") {
      revalidatePath(`/${locale}/projects/${key}`);
      revalidatePath(`/${locale}/projects/${key}/ticket`);
      revalidatePath(`/${locale}/projects`);
      revalidatePath(`/${locale}`);
    }
    return result;
  } catch (error) {
    const operation = artworkStorageOperation(input);
    if (operation) await reportArtworkStorageFailure(error, operation, context.requestId);
    return { kind: "UNAVAILABLE" as const };
  }
}
