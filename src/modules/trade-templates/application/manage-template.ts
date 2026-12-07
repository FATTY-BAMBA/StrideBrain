import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type {
  TradeTemplateRepositoryPort,
  TemplateSaveResult,
} from "@/repositories/ports/trade-template-repository";
import { IDEMPOTENCY_KEY } from "@/modules/projects/domain/job-input";
export function canManageTemplate(context: RuntimeContext) {
  return context.role === "ORGANIZATION_ADMIN" && context.capabilities.has("settings:manage");
}
export class ManageTradeTemplate {
  constructor(private readonly repository: TradeTemplateRepositoryPort) {}
  async execute(
    context: RuntimeContext,
    input: unknown,
    idempotencyKey: string,
  ): Promise<TemplateSaveResult> {
    if (!canManageTemplate(context)) return { kind: "UNAVAILABLE" };
    if (!IDEMPOTENCY_KEY.test(idempotencyKey)) return { kind: "INVALID" };
    return this.repository.save(context, input, idempotencyKey);
  }
}
