import templates from "../../trade-templates/domain/starters.json" with { type: "json" };
import lists from "../../trade-templates/domain/starter-lists.json" with { type: "json" };
import { normalizeSignInEmail } from "../../sign-in/domain/policy.ts";
export type CompanyInput = {
  nameEn: string;
  nameZhTw: string;
  businessKey: string;
  templateKey: string;
  ownerName: string;
  ownerEmail: string;
};
export function companyInput(value: CompanyInput): CompanyInput | null {
  const names = [value.nameEn, value.nameZhTw, value.ownerName];
  if (
    names.some(
      (v) => typeof v !== "string" || !v.trim() || v.length > 160 || /[\x00-\x1f\x7f]/.test(v),
    )
  )
    return null;
  if (!/^[a-z][a-z0-9-]{1,47}$/.test(value.businessKey) || !companyStarter(value.templateKey))
    return null;
  const ownerEmail = normalizeSignInEmail(value.ownerEmail);
  if (!ownerEmail || /[\x00-\x1f\x7f]/.test(ownerEmail)) return null;
  return {
    ...value,
    nameEn: value.nameEn.trim(),
    nameZhTw: value.nameZhTw.trim(),
    ownerName: value.ownerName.trim(),
    ownerEmail,
  };
}
export function companyStarter(key: string) {
  const template = templates.find((t) => t.key === key);
  const defaults = Object.hasOwn(lists, key) ? lists[key as keyof typeof lists] : undefined;
  return template && defaults ? { template, lists: defaults } : null;
}
export type CompanyStarter = NonNullable<ReturnType<typeof companyStarter>>;
