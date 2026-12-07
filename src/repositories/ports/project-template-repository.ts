import type { RuntimeContext } from "@/modules/runtime-context/contracts";
export type FieldSave = Readonly<{ kind: "SAVED" | "UNAVAILABLE" | "INVALID" | "CONFLICT" }>;
export interface ProjectTemplateRepository {
  save(
    context: RuntimeContext,
    key: string,
    values: unknown,
    revision: number,
    idempotencyKey: string,
  ): Promise<FieldSave>;
}
