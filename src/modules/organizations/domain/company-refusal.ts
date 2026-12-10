export const COMPANY_REFUSALS = [
  "REFUSED_MODE",
  "REFUSED_SERVICE_FILE",
  "REFUSED_TLS",
  "REFUSED_CONNECTION",
  "REFUSED_TARGET",
  "REFUSED_INPUT",
  "REFUSED_BUSINESS_KEY_TAKEN",
  "REFUSED_TIMEOUT",
  "REFUSED_UNKNOWN",
] as const;
export type CompanyRefusal = (typeof COMPANY_REFUSALS)[number];
export class CompanyCreateError extends Error {
  readonly code: CompanyRefusal;
  constructor(code: CompanyRefusal) {
    super(code);
    this.code = code;
  }
}
export function companyRefusal(error: unknown): CompanyRefusal {
  return error instanceof CompanyCreateError && COMPANY_REFUSALS.includes(error.code)
    ? error.code
    : "REFUSED_UNKNOWN";
}
