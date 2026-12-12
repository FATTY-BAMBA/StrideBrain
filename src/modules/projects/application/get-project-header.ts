import { AuthorizationService } from "@/modules/authorization/authorization-service";
import { tradeTemplate } from "@/modules/trade-templates/domain/template";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import type { ProjectRepositoryPort } from "@/repositories/ports/project-repository";
import type { ProjectHeaderRepositoryPort } from "@/repositories/ports/project-header-repository";
import { projectHeaderState, type HeaderAccess } from "../domain/project-header";
export class GetProjectHeader {
  constructor(
    private projects: ProjectRepositoryPort,
    private headers: ProjectHeaderRepositoryPort,
    private authorization = new AuthorizationService(),
    private clock = () => new Date(),
  ) {}
  async execute(context: RuntimeContext, key: string) {
    if (!context.capabilities.has("project:read")) return null;
    const project = await this.projects.getAuthorizedByBusinessKey(context, key);
    if (!project || project.organizationId !== context.organizationId) return null;
    const a = this.authorization,
      decision = a.canReadProject(context, project.id);
    if (!decision.allowed || !context.firmLists) return null;
    const access: HeaderAccess = {
      quote: a.canReadCommercial(context, project.id, "QUOTE").allowed,
      forecast: a.canReadCommercial(context, project.id, "FORECAST").allowed,
      actual: a.canReadCommercial(context, project.id, "ACTUAL").allowed,
      evidence: a.canReadEvidence(context, project.id).allowed,
      restricted: false,
      classifications:
        decision.evidenceScope === "AUTHORIZED"
          ? [
              "DEMO_SYNTHETIC",
              "PUBLIC_REFERENCE",
              "TENANT_PRIVATE",
              "TENANT_RESTRICTED",
              "TENANT_APPROVED",
            ]
          : ["DEMO_SYNTHETIC", "PUBLIC_REFERENCE", "TENANT_APPROVED"],
      scopesRequired: tradeTemplate(context.firmLists).fields.some(
        (f) => f.binding === "scopeCategoryIds" && f.required && !f.hidden,
      ),
    };
    access.restricted =
      !access.quote ||
      !access.forecast ||
      !access.actual ||
      !access.evidence ||
      !a.canProposeInternalReview(context, project.id).allowed;
    const row = await this.headers.read(context, project.id, access);
    return row ? { ...row, state: projectHeaderState(row, access, this.clock()) } : null;
  }
}
