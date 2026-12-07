import { timePhase } from "./request-timing-collector";
import type { VerifiedSession } from "@/repositories/ports/real-identity";
import { BetterAuthIdentityContext } from "@/modules/runtime-context/better-auth-identity-context";
import { cache } from "react";
import { headers } from "next/headers";
import { getRealAuth } from "./better-auth";
import { getIdentityPrismaClient } from "./identity-prisma";
import { PrismaRealIdentity } from "@/repositories/prisma/prisma-real-identity";
export const realIdentityState = cache(async () =>
  timePhase("identity", async () => {
    const result = await getRealAuth().api.getSession({ headers: await headers() });
    if (
      !result ||
      !result.user.emailVerified ||
      result.session.createdAt.getTime() + 30 * 86400_000 <= Date.now()
    )
      return null;
    const repository = new PrismaRealIdentity(getIdentityPrismaClient());
    const session = {
      id: result.session.id,
      userId: result.user.id,
      emailVerified: result.user.emailVerified,
      expiresAt: result.session.expiresAt,
      createdAt: result.session.createdAt,
    };
    const identity = await repository.loadIdentity(session);
    return {
      session,
      choices: identity.choices,
      workspaceIdentity: identity.workspaceIdentity,
      context: await new BetterAuthIdentityContext(
        { read: async () => session },
        { resolve: async () => identity.context },
      ).resolve(new Request("https://stridebrain.invalid/internal")),
    };
  }),
);

export async function selectRealFirm(session: VerifiedSession, membershipId: string) {
  return new PrismaRealIdentity(getIdentityPrismaClient()).selectFirm(session, membershipId);
}
