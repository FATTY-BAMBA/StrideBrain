import { expect, it, vi, afterEach } from "vitest";
import { quoteSigningKey } from "@/lib/env/quote-signing-keys";
import { parseServerEnvironment } from "@/lib/env/server-env";
import { previewInvitation, previewSessionOrigin } from "@/modules/preview-session/config";
import { requestTimingEnabled } from "@/lib/server/request-timing-collector";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { SignedDraftPreparationCodec } from "@/modules/quote-draft/application/preparation-codec";
import { SignedQuoteIssueCodec } from "@/modules/quote-issue/application/issue-codec";
const production = {
  NEXT_PUBLIC_STRIDEBRAIN_ENV: "production",
  STRIDEBRAIN_DATA_MODE: "TENANT_PRIVATE",
  STRIDEBRAIN_SIGN_IN_MODE: "real",
};
afterEach(() => vi.unstubAllEnvs());
it("requires separate production quote secrets; preview compatibility and rotation remain", () => {
  const env = {
    ...production,
    STRIDEBRAIN_QUOTE_DRAFT_SECRET: "d".repeat(32),
    STRIDEBRAIN_QUOTE_ISSUE_SECRET: "i".repeat(32),
    STRIDEBRAIN_DEMO_SESSION_SECRET: "s".repeat(32),
  };
  expect(quoteSigningKey("DRAFT", env)).toBe("d".repeat(32));
  expect(quoteSigningKey("ISSUE", env)).toBe("i".repeat(32));
  expect(() => quoteSigningKey("DRAFT", production)).toThrow();
  expect(() =>
    quoteSigningKey("DRAFT", {
      ...env,
      STRIDEBRAIN_QUOTE_DRAFT_SECRET: env.STRIDEBRAIN_QUOTE_ISSUE_SECRET,
    }),
  ).toThrow();
  expect(() =>
    quoteSigningKey("DRAFT", {
      ...env,
      STRIDEBRAIN_QUOTE_DRAFT_SECRET: env.STRIDEBRAIN_DEMO_SESSION_SECRET,
    }),
  ).toThrow();
  expect(quoteSigningKey("DRAFT", { STRIDEBRAIN_DEMO_SESSION_SECRET: "s".repeat(32) })).toBe(
    "s".repeat(32),
  );
  const draft = new SignedDraftPreparationCodec(quoteSigningKey("DRAFT", env));
  const issue = new SignedQuoteIssueCodec(quoteSigningKey("ISSUE", env));
  const draftValue = { calculatedAt: new Date().toISOString() } as Parameters<typeof draft.seal>[0];
  const token = draft.seal(draftValue);
  expect(draft.open(token)).toEqual(draftValue);
  expect(issue.open(token)).toBeNull();
  expect(new SignedDraftPreparationCodec("r".repeat(32)).open(token)).toBeNull();
});
it("production cannot select synthetic mode, a demo identity mode or preview invitation", () => {
  expect(parseServerEnvironment(production).dataMode).toBe("TENANT_PRIVATE");
  for (const mode of ["demo", "both"])
    expect(() =>
      parseServerEnvironment({ ...production, STRIDEBRAIN_SIGN_IN_MODE: mode }),
    ).toThrow();
  expect(() =>
    parseServerEnvironment({ ...production, STRIDEBRAIN_DATA_MODE: "DEMO_SYNTHETIC" }),
  ).toThrow();
  const env = {
    ...production,
    VERCEL_ENV: "preview",
    STRIDEBRAIN_PREVIEW_HANDOFF_ENABLED: "true",
    STRIDEBRAIN_APP_ORIGIN: "https://app.example.invalid",
    STRIDEBRAIN_PREVIEW_INVITE_SHA256: "a".repeat(64),
    STRIDEBRAIN_PREVIEW_INVITE_EXPIRES_AT: "2099-01-01",
  };
  expect(previewSessionOrigin(env)).toBeNull();
  expect(previewInvitation(env, new Date())).toBeNull();
  const seed = spawnSync(process.execPath, ["scripts/assert-synthetic-database.mjs"], {
    env: { ...process.env, ...production },
    encoding: "utf8",
  });
  expect(seed.status).toBe(1);
  expect(seed.stderr).toContain("SYNTHETIC_DATABASE_REQUIRED");
  vi.stubEnv("STRIDEBRAIN_REQUEST_TIMING", undefined);
  expect(requestTimingEnabled()).toBe(false);
});
it("production workflow is manual, main-only, approval-environment scoped and never seeds", () => {
  const file = readFileSync(".github/workflows/production-migrate.yml", "utf8");
  expect(file).toContain("workflow_dispatch:");
  expect(file).toContain("if: github.ref == 'refs/heads/main'");
  expect(file).toContain("environment: production");
  expect(file).not.toMatch(/db:seed|db:reset|db:verify|pull_request:|push:/);
  expect(file.indexOf("PRODUCTION_MIGRATION_DATABASE_URL")).toBeGreaterThan(
    file.indexOf("name: Apply migrations"),
  );
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  expect(pkg.scripts.build).toBe("next build");
  expect(pkg.scripts.start).toBe("next start");
});
