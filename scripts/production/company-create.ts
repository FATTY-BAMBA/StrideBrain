import {
  CompanyCreateError,
  companyRefusal,
} from "../../src/modules/organizations/domain/company-refusal.ts";
import { pathToFileURL } from "node:url";
import { companyInput } from "../../src/modules/organizations/domain/company-input.ts";
import { createCompany } from "../../src/modules/organizations/application/create-company.ts";
import type { CompanyProvisioningPort } from "../../src/repositories/ports/company-provisioning.ts";
import { LibpqCompanyProvisioning, companyConnection } from "./company-database.ts";
import { privatePrompt } from "./company-prompt.ts";
export async function runCompanyCreate(
  io: { ask: (label: string, hidden?: boolean) => Promise<string>; write: (text: string) => void },
  port: CompanyProvisioningPort,
) {
  try {
    const raw = {
      nameZhTw: await io.ask("Company name (繁中): "),
      nameEn: await io.ask("Company name (English): "),
      businessKey: await io.ask("Business key: "),
      templateKey: await io.ask("Template (interior-design / print-shop / industrial-print): "),
      ownerName: await io.ask("Owner name: "),
      ownerEmail: await io.ask("Owner email (hidden): ", true),
    };
    const repeatedEmail = await io.ask("Repeat owner email (hidden): ", true);
    if (raw.ownerEmail !== repeatedEmail) throw new CompanyCreateError("REFUSED_INPUT");
    const input = companyInput(raw);
    if (!input) throw new CompanyCreateError("REFUSED_INPUT");
    const safeName = (s: string) => s.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[hidden]");
    io.write(
      `${safeName(input.nameZhTw)} / ${safeName(input.nameEn)}\n${input.businessKey}\n${input.templateKey}\n`,
    );
    if ((await io.ask("Create this company? Type CREATE to confirm: ")) !== "CREATE") {
      io.write("COMPANY_CREATE_CANCELLED\n");
      return false;
    }
    const result = await createCompany(port, input);
    if (result.kind !== "CREATED") throw new CompanyCreateError(result.reason);
    io.write(`${result.businessKey}\nCOMPANY_CREATED\n`);
    return true;
  } catch (error) {
    io.write(`${companyRefusal(error)}\n`);
    return false;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 2) throw new CompanyCreateError("REFUSED_INPUT");
    if (!process.stdin.isTTY || !process.stdout.isTTY) throw new CompanyCreateError("REFUSED_MODE");
    companyConnection();
    const ok = await runCompanyCreate(
      {
        ask: (label, hidden = false) =>
          privatePrompt(process.stdin, process.stdout, label, 254, hidden),
        write: (text) => process.stdout.write(text),
      },
      new LibpqCompanyProvisioning(),
    );
    if (!ok) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`${companyRefusal(error)}\n`);
    process.exitCode = 1;
  }
}
