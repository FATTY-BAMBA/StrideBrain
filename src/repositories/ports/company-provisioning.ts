import type {
  CompanyInput,
  CompanyStarter,
} from "../../modules/organizations/domain/company-input.ts";

import type { CompanyRefusal } from "../../modules/organizations/domain/company-refusal.ts";

export interface CompanyProvisioningPort {
  create(input: CompanyInput, starter: CompanyStarter): Promise<CompanyRefusal | null>;
}
