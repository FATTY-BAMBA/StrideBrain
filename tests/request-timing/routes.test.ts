import { expect, it } from "vitest";
import { actionTimingRoute } from "@/lib/server/request-timing-routes";
it.each([
  ["/en", "/[locale]"],
  ["/zh-TW/projects", "/[locale]/projects"],
  ["/en/projects/new", "/[locale]/projects/new"],
  [
    "/en/projects/PRIVATE-MARKER/quote?search=PRIVATE-MARKER",
    "/[locale]/projects/[projectKey]/quote",
  ],
  ["/zh-TW/projects/PRIVATE-MARKER", "/[locale]/projects/[projectKey]/[[...surface]]"],
  ["/en/settings", "/[locale]/settings"],
  ["/en/settings/people", "/[locale]/settings/people"],
  ["/en/PRIVATE-MARKER/deeper", "/[locale]/[...missing]"],
])("labels shared actions by static page pattern: %s", (path, expected) => {
  const result = actionTimingRoute(path, "/[locale]");
  expect(result).toBe(expected);
  expect(result).not.toContain("PRIVATE-MARKER");
});
it("falls back only to the supplied static pattern", () => {
  expect(actionTimingRoute(null, "/[locale]/projects")).toBe("/[locale]/projects");
  expect(actionTimingRoute("https://PRIVATE-MARKER", "/[locale]/projects")).toBe(
    "/[locale]/projects",
  );
});
