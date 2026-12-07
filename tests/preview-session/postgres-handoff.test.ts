import { withFirmLists } from "../firm-lists/with-firm-lists";
import { createHash, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getPrismaClient } from "../database/owner-prisma";
import { createProjectWorkspaceService } from "../database/context-services";
import { createAttemptBudget, handlePreviewSession } from "@/modules/preview-session/handoff";
import { SignedDemoIdentityContext } from "@/modules/runtime-context/signed-demo-identity-context";
import {
  PrismaDemoSessionRepository,
  type PrismaDemoSessionDatabase,
} from "@/repositories/prisma/prisma-demo-session-repository";

const describeDatabase =
  (process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL ?? process.env.DATABASE_URL)
    ? describe
    : describe.skip;

describeDatabase("Preview handoff with existing PostgreSQL session and authorization", () => {
  it.each(
    (
      [
        [
          "owner",
          "horizon_admin",
          "ORGANIZATION_ADMIN",
          "org_horizon",
          "PRJ-XINYI-026",
          "CG-ORDER-001",
        ],
        [
          "project-manager",
          "horizon_mei",
          "PROJECT_MANAGER_ESTIMATOR",
          "org_horizon",
          "PRJ-XINYI-026",
          "CG-ORDER-001",
        ],
        [
          "finance",
          "horizon_finance",
          "FINANCIAL_REVIEWER",
          "org_horizon",
          "PRJ-XINYI-026",
          "CG-ORDER-001",
        ],
        ["viewer", "horizon_viewer", "VIEWER", "org_horizon", "PRJ-XINYI-026", "CG-ORDER-001"],
        [
          "print-owner",
          "chengguang_owner",
          "ORGANIZATION_ADMIN",
          "org_chengguang",
          "CG-ORDER-001",
          "PRJ-XINYI-026",
        ],
        [
          "print-staff",
          "chengguang_staff",
          "PROJECT_MANAGER_ESTIMATOR",
          "org_chengguang",
          "CG-ORDER-001",
          "PRJ-XINYI-026",
        ],
      ] as const
    ).flatMap(([person, suffix, role, organization, ownJob, otherJob]) =>
      (["en", "zh-TW"] as const).map((locale) => ({
        person,
        suffix,
        role,
        organization,
        ownJob,
        otherJob,
        locale,
      })),
    ),
  )(
    "$person enters, resolves its firm, denies cross-tenant access, and revokes in $locale",
    async ({ person, suffix, role, organization, ownJob, otherJob, locale }) => {
      const database = getPrismaClient();
      const repository = new PrismaDemoSessionRepository(
        database as unknown as PrismaDemoSessionDatabase,
      );
      const code = `STRIDEBRAIN2026-01-${randomBytes(2).toString("hex").toUpperCase()}`;
      const secret = randomBytes(32).toString("base64url");
      const origin = "https://sb034-preview.example.test";
      const dependencies = {
        env: {
          VERCEL_ENV: "preview",
          NEXT_PUBLIC_STRIDEBRAIN_ENV: "preview",
          STRIDEBRAIN_DATA_MODE: "DEMO_SYNTHETIC",
          STRIDEBRAIN_APP_ORIGIN: origin,
          STRIDEBRAIN_PREVIEW_HANDOFF_ENABLED: "true",
          STRIDEBRAIN_PREVIEW_INVITE_SHA256: createHash("sha256").update(code).digest("hex"),
          STRIDEBRAIN_PREVIEW_INVITE_EXPIRES_AT: new Date(Date.now() + 3_600_000).toISOString(),
        },
        repository: () => repository,
        signingSecret: () => secret,
        allowAttempt: createAttemptBudget(),
      };
      const result = await handlePreviewSession(
        new Request(`${origin}/api/preview-session`, {
          method: "POST",
          headers: { origin, "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ locale, invitation: code, person }),
        }),
        "enter",
        dependencies,
      );
      expect(result.headers.get("location")).toBe(`/${locale}`);
      const cookie = result.headers.get("set-cookie")!.split(";")[0]!;
      const identity = new SignedDemoIdentityContext(repository, secret);
      const protectedRequest = new Request(`${origin}/${locale}/projects/PRJ-XINYI-026`, {
        headers: { cookie, "x-organization-id": "org_northern", "x-role": "ORGANIZATION_ADMIN" },
      });
      const identityContext = await identity.resolve(protectedRequest);
      const context = identityContext ? await withFirmLists(identityContext) : null;
      expect(context?.organizationId).toBe(organization);
      expect(context?.role).toBe(role);
      expect(context?.membershipId).toBe(`membership_${suffix}`);
      expect(context?.userId).toBe(`person_${suffix}`);
      expect(context?.locale).toBe(locale);
      const sessionId = context!.sessionId;
      if (!sessionId) throw new Error("TRUSTED_SESSION_REQUIRED");
      try {
        const workspace = createProjectWorkspaceService();
        expect((await workspace.execute(context!, ownJob)).kind).toBe("AVAILABLE");
        expect((await workspace.execute(context!, otherJob)).kind).not.toBe("AVAILABLE");
        const foreign = await database.project.findFirstOrThrow({
          where: { organizationId: "org_northern" },
        });
        expect((await workspace.execute(context!, foreign.businessKey)).kind).not.toBe("AVAILABLE");
        expect(await identity.resolve(new Request(protectedRequest.url))).toBeNull();
        const leave = await handlePreviewSession(
          new Request(`${origin}/api/preview-session/logout`, {
            method: "POST",
            headers: { origin, cookie, "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ locale }),
          }),
          "leave",
          dependencies,
        );
        expect(leave.headers.get("location")).toBe(`/${locale}/preview`);
        expect(await identity.resolve(protectedRequest)).toBeNull();
        expect(
          (await database.demoSession.findUniqueOrThrow({ where: { id: sessionId } })).revokedAt,
        ).not.toBeNull();
      } finally {
        await repository.revokeSession(sessionId, new Date());
        await database.demoSession.delete({ where: { id: sessionId } });
      }
    },
  );
});
