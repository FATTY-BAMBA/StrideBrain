import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";
import { expect, it } from "vitest";
it("UI dictionary access cannot bypass the shared company wording boundary", () => {
  const failures: string[] = [];
  for (const root of ["src/components", "src/app"])
    for (const file of readdirSync(root, { recursive: true })
      .map(String)
      .filter((f) => f.endsWith(".tsx"))) {
      const path = `${root}/${file}`,
        text = readFileSync(path, "utf8"),
        tree = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const accessors = new Set<string>();
      tree.forEachChild((n) => {
        if (
          ts.isImportDeclaration(n) &&
          ts.isStringLiteral(n.moduleSpecifier) &&
          /modules\//.test(n.moduleSpecifier.text) &&
          !/trade-templates\/domain/.test(n.moduleSpecifier.text) &&
          n.importClause?.namedBindings &&
          ts.isNamedImports(n.importClause.namedBindings)
        )
          for (const e of n.importClause.namedBindings.elements)
            if (/Copy$|^getCatalog$/.test(e.name.text)) accessors.add(e.name.text);
      });
      function visit(n: ts.Node) {
        if (
          ts.isCallExpression(n) &&
          ts.isIdentifier(n.expression) &&
          accessors.has(n.expression.text)
        ) {
          // Metadata has no signed company UI; financial enum captions contain no job noun.
          const metadata =
            path === "src/app/[locale]/layout.tsx" && n.expression.text === "getCatalog";
          const financialEnums =
            path === "src/components/projects/project-workspace-overview.tsx" &&
            n.expression.text === "getFinancialCopy";
          if (!metadata && !financialEnums) failures.push(`${path}:${n.expression.text}`);
        }
        ts.forEachChild(n, visit);
      }
      visit(tree);
    }
  expect(failures).toEqual([]);
});
