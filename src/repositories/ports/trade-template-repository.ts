import type { RuntimeContext } from "@/modules/runtime-context/contracts";
export type TemplateSaveResult = { kind: "SAVED" | "INVALID" | "CONFLICT" | "UNAVAILABLE" };
export interface TradeTemplateRepositoryPort {
  save(
    context: RuntimeContext,
    input: unknown,
    idempotencyKey: string,
  ): Promise<TemplateSaveResult>;
}
