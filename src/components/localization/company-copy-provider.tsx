"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { companyWords, type CopyCompany } from "@/modules/localization/company-copy";
const CompanyCopyContext = createContext<CopyCompany>(undefined);
export function CompanyCopyProvider({
  company,
  children,
}: {
  company: CopyCompany;
  children?: ReactNode;
}) {
  return <CompanyCopyContext.Provider value={company}>{children}</CompanyCopyContext.Provider>;
}
export function useCompanyWords(fallback?: CopyCompany) {
  const company = useContext(CompanyCopyContext) ?? fallback;
  return useMemo(() => companyWords(company), [company]);
}
