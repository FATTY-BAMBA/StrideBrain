import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
const { parse } = createRequire(import.meta.url)("yaml") as { parse(text: string): unknown };
type Step = { name: string; env?: Record<string, string>; run?: string };
const workflow = parse(readFileSync(".github/workflows/test-site.yml", "utf8")) as {
  jobs: Record<string, { steps: Step[] }>;
};
const scripts = JSON.parse(readFileSync("package.json", "utf8")).scripts as Record<string, string>;
function guardUrl(env: Record<string, string>) {
  return execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import { syntheticDatabaseUrl } from './scripts/assert-synthetic-database.mjs'; process.stdout.write(syntheticDatabaseUrl());`,
    ],
    { env: { ...process.env, ...env }, encoding: "utf8" },
  );
}
describe("test-site synthetic preflight TLS", () => {
  it("every direct or npm-script guard invocation receives libpq semantics or no sslmode", () => {
    let guards = 0;
    for (const { steps } of Object.values(workflow.jobs))
      for (const step of steps) {
        const run = step.run ?? "";
        const expanded = run.replace(
          /npm run ([\w:-]+)/g,
          (_, name: string) => scripts[name] ?? "",
        );
        if (!expanded.includes("scripts/assert-synthetic-database.mjs")) continue;
        guards++;
        const base = "postgresql://synthetic:synthetic@pooler.example.invalid:5432/postgres";
        const env: Record<string, string> = {
          ...step.env,
          STRIDEBRAIN_SYNTHETIC_LIBPQ_COMPAT:
            step.env?.STRIDEBRAIN_SYNTHETIC_LIBPQ_COMPAT ?? "false",
        };
        const exported = run.match(/export DATABASE_URL="([^"]+)"/);
        const raw = exported?.[1] ?? env.DATABASE_URL;
        expect(raw, step.name).toBeDefined();
        const databaseUrl = raw!.replace(
          /\$\{\{ secrets.TEST_SITE_DATABASE_URL \}\}|\$\{TEST_SITE_DATABASE_URL\}/g,
          base,
        );
        const pg = new URL(guardUrl({ ...env, DATABASE_URL: databaseUrl }));
        expect(
          !pg.searchParams.has("sslmode") || pg.searchParams.get("uselibpqcompat") === "true",
          step.name,
        ).toBe(true);
        expect(pg.origin + pg.pathname).toBe(
          new URL(databaseUrl).origin + new URL(databaseUrl).pathname,
        );
        if (exported)
          expect(databaseUrl).toBe(`${base}?sslmode=require&sslaccept=accept_invalid_certs`);
      }
    expect(guards).toBe(2);
  });
  it("keeps the default URL unchanged and opt-in preserves credentials, target and existing options", () => {
    const raw =
      "postgresql://synthetic:p%40ss@localhost:5432/synthetic?sslmode=require&sslaccept=accept_invalid_certs";
    expect(guardUrl({ DATABASE_URL: raw, STRIDEBRAIN_SYNTHETIC_LIBPQ_COMPAT: "false" })).toBe(raw);
    expect(guardUrl({ DATABASE_URL: raw, STRIDEBRAIN_SYNTHETIC_LIBPQ_COMPAT: "true" })).toBe(
      `${raw}&uselibpqcompat=true`,
    );
  });
});
