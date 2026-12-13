import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, relative, join } from "node:path";
import { compareCounts, countViolations, declarations } from "./design/css-policy.ts";
const root = fileURLToPath(new URL("../", import.meta.url));
const tokenFile = "src/styles/tokens.css";
export function checkDesignTokens(directory = root): string[] {
  const errors: string[] = [];
  function visit(path: string) {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const file = join(path, entry.name);
      if (entry.isDirectory()) visit(file);
      else if (entry.isFile() && file.endsWith(".css")) {
        const name = relative(directory, file).split("\\").join("/");
        const css = readFileSync(file, "utf8");
        if (
          declarations(css).some(
            ({ property, value }) => property.startsWith("--legacy-") || /--legacy-/.test(value),
          )
        )
          errors.push(`${name}: legacy custom properties are forbidden.`);
        for (const { property, value, line } of declarations(css)) {
          if (/var\(\s*--focus\s*[,)]/.test(value) && property !== "outline")
            errors.push(`${name}:${line}: --focus is allowed only in outline declarations.`);
        }
        if (name === tokenFile) {
          if (declarations(css).some(({ property }) => !property.startsWith("--")))
            errors.push(`${name}: only token declarations are allowed.`);
        } else errors.push(...compareCounts(name, countViolations(css)));
      }
    }
  }
  visit(join(directory, "src"));
  const tokens = new Map(
    declarations(readFileSync(join(directory, tokenFile), "utf8")).map(({ property, value }) => [
      property,
      value,
    ]),
  );
  for (const [name, value] of [
    ["--list-width", "1280px"],
    ["--form-width", "720px"],
    ["--identity-width", "480px"],
  ]) {
    if (tokens.get(name!) !== value) errors.push(`${tokenFile}: ${name} must be ${value}.`);
  }
  return errors;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const errors = checkDesignTokens();
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  } else console.log("Design tokens: no raw values or legacy custom properties.");
}
