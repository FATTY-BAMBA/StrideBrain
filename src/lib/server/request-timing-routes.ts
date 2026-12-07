// Static route patterns only. Never add a request-derived value.
export const timingRoutes = [
  "/",
  "/[locale]",
  "/[locale]/[...missing]",
  "/[locale]/ai-data",
  "/[locale]/choose-firm",
  "/[locale]/clients",
  "/[locale]/clients/[clientKey]",
  "/[locale]/customer-care",
  "/[locale]/decisions",
  "/[locale]/knowledge",
  "/[locale]/no-access",
  "/[locale]/preview",
  "/[locale]/projects",
  "/[locale]/projects/[projectKey]",
  "/[locale]/projects/[projectKey]/[[...surface]]",
  "/[locale]/projects/[projectKey]/compare",
  "/[locale]/projects/[projectKey]/quote",
  "/[locale]/projects/new",
  "/[locale]/quotes",
  "/[locale]/quotes/prices",
  "/[locale]/settings",
  "/[locale]/settings/people",
  "/[locale]/sign-in",
  "/[locale]/sign-in/complete",
  "/[locale]/stridebrain",
  "/api/actions/[actionKey]",
  "/api/actions/internal-review",
  "/api/actions/internal-review/proposals",
  "/api/actions/internal-review/proposals/[proposalKey]",
  "/api/auth/[...all]",
  "/api/diagnostics/ping",
  "/api/diagnostics/request",
  "/api/preview-session",
  "/api/preview-session/logout",
  "/api/projects/[projectKey]/quote-comparison",
  "/api/quotes/[versionId]/pdf",
  "/api/quotes/prices",
  "/api/sign-in/firm",
  "/api/sign-in/logout",
] as const;
export type TimingRoute = (typeof timingRoutes)[number];

// Shared actions can be posted from several pages. Match only to this allowlist;
// the actual path is transient input, never a collector value or log fallback.
const pagePatterns = timingRoutes
  .filter((route) => !route.startsWith("/api/"))
  .map((route) => {
    const parts = route.split("/").filter(Boolean);
    const pattern = parts
      .map((part) => {
        if (part.startsWith("[[...")) return "(?:/[^?#]*)?";
        if (part.startsWith("[...")) return "/[^?#]+";
        if (part.startsWith("[")) return "/[^/?#]+";
        return "/" + part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      })
      .join("");
    return {
      route,
      match: new RegExp(`^${pattern}/?$`),
      specificity: parts.filter((part) => !part.startsWith("[")).length,
    };
  })
  .sort((a, b) => b.specificity - a.specificity || b.route.length - a.route.length);
export function actionTimingRoute(pagePath: string | null, fallback: TimingRoute): TimingRoute {
  if (!pagePath) return fallback;
  const path = pagePath.split("?", 1)[0]!;
  return pagePatterns.find((entry) => entry.match.test(path))?.route ?? fallback;
}
