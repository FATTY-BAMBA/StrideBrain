import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type {
  ProjectTemplateRepository,
  FieldSave,
} from "@/repositories/ports/project-template-repository";
import { BUSINESS_KEY, IDEMPOTENCY_KEY } from "@/modules/projects/domain/job-input";
export class SaveProjectFields {
  constructor(private readonly repository: ProjectTemplateRepository) {}
  async execute(
    c: RuntimeContext,
    key: string,
    values: unknown,
    revision: number,
    idempotencyKey: string,
  ): Promise<FieldSave> {
    if (!c.capabilities.has("project:read") || !c.capabilities.has("project:update"))
      return { kind: "UNAVAILABLE" };
    if (
      !BUSINESS_KEY.test(key) ||
      !IDEMPOTENCY_KEY.test(idempotencyKey) ||
      !Number.isInteger(revision) ||
      JSON.stringify(values)?.length > 16000
    )
      return { kind: "INVALID" };
    return this.repository.save(c, key, values, revision, idempotencyKey);
  }
}
