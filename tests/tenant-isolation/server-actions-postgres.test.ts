import { expect, it, vi } from "vitest";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
const state = vi.hoisted(() => ({ context: null as RuntimeContext | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/runtime-context", () => ({
  resolveServerRuntimeContext: async () => state.context,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { assistantDatabase } from "../assistant/database-fixture";
import { updateProjectStageAction } from "@/app/[locale]/projects/actions";
import {
  prepareQuoteIssueAction,
  quoteIssueMutationAction,
} from "@/app/[locale]/projects/[projectKey]/quote/issue-actions";
import { updateClientAction } from "@/app/[locale]/clients/actions";
const test = process.env.DATABASE_URL ? it : it.skip;
test("server actions keep foreign identifiers indistinguishable from missing identifiers", async () => {
  const db = await assistantDatabase();
  try {
    state.context = await db.actor("membership_horizon_admin");
    for (const locale of ["en", "zh-TW"]) {
      const stages = [];
      for (const key of ["PRJ-NORTH-002", "MISSING-JOB"]) {
        const form = new FormData();
        for (const [name, value] of Object.entries({
          locale,
          businessKey: key,
          expectedStage: "QUOTE_REVIEW",
          stage: "APPROVED",
          idempotencyKey: "00000000-0000-4000-8000-000000000001",
        }))
          form.set(name, value);
        stages.push(await updateProjectStageAction({}, form));
      }
      expect(stages[0]).toEqual(stages[1]);
      expect(stages[0]).toEqual({ message: "unavailable" });
      for (const operation of ["revise", "accept", "resolve"] as const) {
        const invoke = (projectKey: string) =>
          quoteIssueMutationAction(locale, operation, {
            projectKey,
            idempotencyKey: "00000000-0000-4000-8000-000000000001",
            ...(operation === "resolve"
              ? { conflictKey: "foreign-conflict", status: "RESOLVED", note: "Synthetic" }
              : {
                  versionId: "foreign-version",
                  ...(operation === "accept" ? { date: "2026-11-30", note: "" } : {}),
                }),
          });
        expect(await invoke("PRJ-NORTH-002")).toEqual({ kind: "UNAVAILABLE" });
        expect(await invoke("PRJ-NORTH-002")).toEqual(await invoke("MISSING-JOB"));
      }
      expect(
        await prepareQuoteIssueAction(locale, {
          projectKey: "PRJ-NORTH-002",
          versionId: "foreign-version",
          options: { language: locale, attention: "" },
        }),
      ).toEqual(
        await prepareQuoteIssueAction(locale, {
          projectKey: "MISSING-JOB",
          versionId: "foreign-version",
          options: { language: locale, attention: "" },
        }),
      );
      const clients = [];
      for (const businessKey of ["CLIENT-NORTH-01", "MISSING-CLIENT"])
        clients.push(
          await updateClientAction(locale, {
            businessKey,
            nameEn: "Synthetic",
            nameZhTw: "範例",
            clientType: "RETAIL",
            taxId: "",
            contactPerson: "",
            email: "",
            phone: "",
            address: "",
            note: "",
            expectedUpdatedAt: "2026-11-01T00:00:00.000Z",
            idempotencyKey: "00000000-0000-4000-8000-000000000001",
          }),
        );
      expect(clients[0]).toEqual(clients[1]);
      expect(clients[0]).toEqual({ kind: "UNAVAILABLE" });
    }
  } finally {
    state.context = null;
    await db.close();
  }
});
