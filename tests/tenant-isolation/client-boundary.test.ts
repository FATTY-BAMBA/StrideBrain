import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [],
  );
}
it("constructs database clients only in the two factories and never exposes the old bare client", () => {
  const factories = new Set(["src/lib/server/prisma.ts", "src/lib/server/identity-prisma.ts"]);
  for (const file of files("src")) {
    if (factories.has(file)) continue;
    const text = readFileSync(file, "utf8");
    expect(text, file).not.toMatch(/new\s+PrismaClient\s*\(|getPrismaClient\s*\(/);
    for (const match of text.matchAll(
      /import\s+(?!type\b)([^;]*?)\s+from\s+["'][^"']*\.generated\/prisma\/client["']/g,
    ))
      expect(match[1]!.replace(/\btype\s+PrismaClient\b/g, ""), file).not.toMatch(
        /\bPrismaClient\b/,
      );
  }
});
