import { determineProjectWorkspaceState } from "./project-workspace";
export type HeaderAccess = {
  quote: boolean;
  forecast: boolean;
  actual: boolean;
  evidence: boolean;
  restricted: boolean;
  classifications: readonly string[];
  scopesRequired: boolean;
};
export type HeaderRecords = {
  businessKey: string;
  nameEn: string;
  nameZhTw: string;
  stage: string;
  status: string;
  clientEn: string;
  clientZhTw: string;
  templateSnapshot: unknown;
  deliveryDate?: string | null;
  manager: boolean;
  scopes: number;
  quote: { authorityState: string; validUntil: string | null } | null;
  forecast: { authorityState: string } | null;
  actual: { authorityState: string } | null;
  evidence: { staleAt: string | null }[];
  conflict: boolean;
  offers: { offeredAt: string; validUntil: string | null }[];
};
/** Same precedence and freshness boundaries as the Overview workspace read. No amounts. */
export function projectHeaderState(row: HeaderRecords, access: HeaderAccess, now: Date) {
  const time = now.getTime();
  return determineProjectWorkspaceState({
    hasConflict:
      row.conflict ||
      [row.quote, row.forecast, row.actual].some((v) => v?.authorityState === "CONFLICTED"),
    hasStaleEvidence:
      row.evidence.some((e) => e.staleAt !== null && new Date(e.staleAt).getTime() <= time) ||
      (row.quote?.authorityState !== "CONFLICTED" &&
        !!row.quote?.validUntil &&
        new Date(row.quote.validUntil).getTime() < time) ||
      row.offers.some((o) =>
        o.validUntil
          ? new Date(o.validUntil).getTime() < time
          : time - new Date(o.offeredAt).getTime() > 90 * 86_400_000,
      ),
    hasPartialData:
      !row.manager ||
      (access.scopesRequired && row.scopes === 0) ||
      (row.stage === "QUOTE_REVIEW" &&
        ((access.quote && row.quote === null) || (access.forecast && row.forecast === null))) ||
      (access.evidence && row.evidence.length === 0),
    hasRestrictedSections: access.restricted,
  });
}
