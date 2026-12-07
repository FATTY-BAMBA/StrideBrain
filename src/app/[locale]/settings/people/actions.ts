"use server";
import { withRequestTiming } from "@/lib/server/request-timing";

import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { createPeopleServices } from "@/lib/server/people-services";
export async function changePerson(value: unknown) {
  return withRequestTiming("/[locale]/settings/people", "action", async () => {
    try {
      const context = await resolveServerRuntimeContext();
      if (!context) return { kind: "SIGNED_OUT" };
      return await createPeopleServices(context).change.executeResult(context, value);
    } catch {
      return { kind: "UNAVAILABLE" };
    }
  });
}
