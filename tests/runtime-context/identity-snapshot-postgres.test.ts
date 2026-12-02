import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { serializeSignedCookie } from "better-call";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "../../.generated/prisma/client";
import { getPrismaClient } from "../database/owner-prisma";
import { resetWorkerDatabase } from "../database/worker";
import {
  PrismaDemoSessionRepository,
  type PrismaDemoSessionDatabase,
} from "@/repositories/prisma/prisma-demo-session-repository";
import { PrismaRealIdentity } from "@/repositories/prisma/prisma-real-identity";
import { SignedDemoIdentityContext } from "@/modules/runtime-context/signed-demo-identity-context";
import { issueSignedSessionToken } from "@/modules/runtime-context/session-token";
import { DEMO_SESSION_COOKIE_NAME } from "@/modules/runtime-context/session-cookie";
import { GetWorkspaceAccount } from "@/modules/runtime-context/get-workspace-account";
import { ListAuthorizedProjects } from "@/modules/projects/application/list-authorized-projects";
import { createRealAuth } from "@/lib/server/better-auth";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const env = {
  STRIDEBRAIN_SIGN_IN_MODE: "both",
  STRIDEBRAIN_AUTH_SECRET: "synthetic-identity-snapshot-secret-only-90",
  STRIDEBRAIN_APP_ORIGIN: "https://signin.example.invalid",
  STRIDEBRAIN_GOOGLE_CLIENT_ID: "synthetic-google",
  STRIDEBRAIN_GOOGLE_CLIENT_SECRET: "synthetic-google-secret",
  STRIDEBRAIN_RESEND_API_KEY: "synthetic-no-network",
  STRIDEBRAIN_MAIL_FROM: "sender@example.invalid",
  STRIDEBRAIN_MAIL_REPLY_TO: "reply@example.invalid",
};
function reader() {
  const queries: string[] = [];
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.STRIDEBRAIN_IDENTITY_DATABASE_URL! }),
    log: [{ emit: "event", level: "query" }],
  });
  db.$on("query", (event) => queries.push(event.query));
  return { db, queries };
}
suite("one-request identity snapshot", () => {
  beforeEach(() => resetWorkerDatabase());
  it.each(["demo", "real"] as const)(
    "%s keeps two firms' shell names separate and refreshes authority",
    async (mode) => {
      const owner = getPrismaClient();
      const { db, queries } = reader();
      try {
        const members = await owner.membership.findMany({
          where: {
            organizationId: { in: ["org_horizon", "org_northern"] },
            role: "ORGANIZATION_ADMIN",
            active: true,
          },
          include: { person: true, organization: true },
          orderBy: { organizationId: "asc" },
        });
        expect(members).toHaveLength(2);
        for (const member of members) {
          const token = issueSignedSessionToken(env.STRIDEBRAIN_AUTH_SECRET);
          await owner.demoSession.create({
            data: {
              id: token.sessionId,
              organizationId: member.organizationId,
              membershipId: member.id,
              tokenHash: token.tokenHash,
              expiresAt: new Date(Date.now() + 3600_000),
            },
          });
          const user = await owner.authUser.create({
            data: {
              id: randomUUID(),
              name: "Synthetic identity",
              email: `${randomUUID()}@example.invalid`,
              emailVerified: true,
            },
          });
          await owner.identityLink.upsert({
            where: {
              organizationId_personId: {
                organizationId: member.organizationId,
                personId: member.personId,
              },
            },
            create: {
              id: randomUUID(),
              organizationId: member.organizationId,
              personId: member.personId,
              authUserId: user.id,
            },
            update: { authUserId: user.id },
          });
          const session = {
            ...(await owner.authSession.create({
              data: {
                id: randomUUID(),
                userId: user.id,
                token: randomUUID(),
                expiresAt: new Date(Date.now() + 3600_000),
              },
            })),
            emailVerified: true,
          };
          async function resolve() {
            queries.length = 0;
            if (mode === "real") {
              const state = await new PrismaRealIdentity(db).loadIdentity(session);
              expect(queries).toHaveLength(1);
              expect(queries[0]).not.toContain('"email"');
              return { context: state.context, workspace: state.workspaceIdentity };
            }
            const repository = new PrismaDemoSessionRepository(
              db as unknown as PrismaDemoSessionDatabase,
            );
            const context = await new SignedDemoIdentityContext(
              repository,
              env.STRIDEBRAIN_AUTH_SECRET,
            ).resolve(
              new Request("https://local.invalid", {
                headers: { cookie: `${DEMO_SESSION_COOKIE_NAME}=${token.token}` },
              }),
            );
            expect(queries).toHaveLength(1);
            expect(queries[0]).not.toContain('"email"');
            return { context, workspace: context ? repository.getWorkspaceIdentity() : null };
          }
          const first = await resolve();
          expect(first.context?.capabilities.has("project:read")).toBe(true);
          expect(Object.keys(first.context!).sort()).toEqual([
            "assignedProjectIds",
            "capabilities",
            "dataMode",
            ...(mode === "real" ? ["identityKind"] : []),
            "locale",
            "membershipId",
            "organizationId",
            "projectAssignments",
            "requestId",
            "role",
            "sessionId",
            "userId",
          ]);
          for (const locale of ["en", "zh-TW"] as const) {
            const names = await new GetWorkspaceAccount({
              getOwnAccount: async () => first.workspace?.account ?? null,
            }).execute({ ...first.context!, locale });
            expect(names).toEqual({
              person: locale === "en" ? member.person.nameEn : member.person.nameZhTw,
              organization:
                locale === "en" ? member.organization.nameEn : member.organization.nameZhTw,
            });
          }
          expect(queries).toHaveLength(1); // The account does not issue another read.
          await owner.membershipCapabilityGrant.upsert({
            where: {
              organizationId_membershipId_capability: {
                organizationId: member.organizationId,
                membershipId: member.id,
                capability: "project:read",
              },
            },
            create: {
              id: randomUUID(),
              organizationId: member.organizationId,
              membershipId: member.id,
              capability: "project:read",
              effect: "DENY",
            },
            update: { effect: "DENY" },
          });
          const next = await resolve();
          const listReadableProjects = vi.fn();
          expect(
            await new ListAuthorizedProjects({ listReadableProjects }).execute(next.context!),
          ).toEqual({ kind: "UNAVAILABLE" });
          expect(listReadableProjects).not.toHaveBeenCalled();
          await owner.person.update({ where: { id: member.personId }, data: { active: false } });
          expect(await resolve()).toEqual({ context: null, workspace: null });
        }
      } finally {
        await db.$disconnect();
      }
    },
  );
  it("real sign-in uses exactly three reads including the library session lookup", async () => {
    const owner = getPrismaClient();
    const { db, queries } = reader();
    try {
      const user = await owner.authUser.create({
        data: {
          id: randomUUID(),
          name: "Synthetic identity",
          email: `${randomUUID()}@example.invalid`,
          emailVerified: true,
        },
      });
      await owner.identityLink.upsert({
        where: {
          organizationId_personId: {
            organizationId: "org_horizon",
            personId: "person_horizon_admin",
          },
        },
        create: {
          id: randomUUID(),
          organizationId: "org_horizon",
          personId: "person_horizon_admin",
          authUserId: user.id,
        },
        update: { authUserId: user.id },
      });
      const session = await owner.authSession.create({
        data: {
          id: randomUUID(),
          userId: user.id,
          token: randomUUID(),
          expiresAt: new Date(Date.now() + 3600_000),
        },
      });
      const auth = createRealAuth(db, env, {
        mail: {
          send: async () => {
            throw Error("No mail in identity read");
          },
        },
      });
      const settings = await auth.$context;
      const cookie = await serializeSignedCookie(
        settings.authCookies.sessionToken.name,
        session.token,
        env.STRIDEBRAIN_AUTH_SECRET,
        settings.authCookies.sessionToken.attributes,
      );
      queries.length = 0;
      const signedIn = await auth.api.getSession({
        headers: new Headers({ cookie: cookie.split(";")[0]! }),
      });
      expect(signedIn).not.toBeNull();
      const result = await new PrismaRealIdentity(db).loadIdentity({
        ...signedIn!.session,
        emailVerified: signedIn!.user.emailVerified,
      });
      expect(result.context?.membershipId).toBe("membership_horizon_admin");
      expect(queries).toHaveLength(3);
    } finally {
      await db.$disconnect();
    }
  });
});
