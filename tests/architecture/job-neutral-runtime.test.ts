import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, it } from "vitest";
function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(directory, entry.name)) : [join(directory, entry.name)],
  );
}
it("keeps runtime findings independent of a named fixture or favored category", () => {
  const violations: string[] = [];
  for (const path of files("src")) {
    const name = relative("src", path).replaceAll("\\", "/");
    if (name.startsWith("fixtures/")) continue;
    if (name.startsWith("modules/preview-session/")) continue; // Temporary exemption until SB-042.
    const text = readFileSync(path, "utf8");
    if (/XINYI_|Xinyi Flagship|Horizon Atelier/.test(text)) violations.push(name);
    // #105 explicitly approves category keys in this data-only provisioning catalogue.
    if (
      name !== "modules/trade-templates/domain/starter-lists.json" &&
      /["'](?:IMPORTED_STONE|LIGHTING_ELECTRICAL)["']/.test(text)
    )
      violations.push(name);
  }
  expect(violations).toEqual([]);
});

it("keeps seeded job types and work-category keys out of production readers", async () => {
  const { seededFirmLists } = await import("@/fixtures/firm-lists");
  const keys = [...seededFirmLists.jobTypes, ...seededFirmLists.workCategories].map(
    (entry) => entry.key,
  );
  const violations: string[] = [];
  for (const path of files("src")) {
    const name = relative("src", path).replaceAll("\\", "/");
    if (name.startsWith("fixtures/")) continue;
    const text = readFileSync(path, "utf8");
    if (
      (name !== "modules/trade-templates/domain/starter-lists.json" &&
        keys.some((key) => text.includes(`"${key}"`) || text.includes(`'${key}'`))) ||
      /from ["']@\/fixtures\//.test(text)
    )
      violations.push(name);
  }
  expect(violations).toEqual([]);
});

it("only company provisioning imports the starter list data; runtime readers use firm lists", () => {
  const importers = files("src")
    .filter((path) => path.endsWith(".ts") || path.endsWith(".tsx"))
    .filter((path) => readFileSync(path, "utf8").includes("starter-lists.json"));
  expect(importers).toEqual([join("src", "modules/organizations/domain/company-input.ts")]);
});
