import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { HeaderAccess, HeaderRecords } from "@/modules/projects/domain/project-header";
export interface ProjectHeaderRepositoryPort {
  read(
    context: RuntimeContext,
    projectId: string,
    access: HeaderAccess,
  ): Promise<HeaderRecords | null>;
}
