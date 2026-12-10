import type {
  CompanyInput,
  CompanyStarter,
} from "../../modules/organizations/domain/company-input.ts";

export interface CompanyProvisioningPort {
  create(input: CompanyInput, starter: CompanyStarter): Promise<boolean>;
}
