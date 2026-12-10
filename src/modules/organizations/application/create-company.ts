import { companyInput, companyStarter, type CompanyInput } from "../domain/company-input.ts";
import type { CompanyProvisioningPort } from "../../../repositories/ports/company-provisioning.ts";
export async function createCompany(port: CompanyProvisioningPort, input: CompanyInput) {
  const validated = companyInput(input);
  if (!validated) return { kind: "INVALID" } as const;
  const saved = await port.create(validated, companyStarter(validated.templateKey)!);
  return saved
    ? ({ kind: "CREATED", businessKey: validated.businessKey } as const)
    : ({ kind: "REFUSED" } as const);
}
