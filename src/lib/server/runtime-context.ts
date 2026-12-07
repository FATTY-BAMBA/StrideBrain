import { timePhase } from "./request-timing-collector";
import { registerRequestIdentity } from "./request-reads";
import type { WorkspaceAccountRecord } from "@/repositories/ports/workspace-account-repository";
import { signInMode } from "@/modules/sign-in/domain/policy";
import { realIdentityState } from "./real-identity";
import { cache } from "react";
import { headers } from "next/headers";

import { getDemoSessionSecret } from "@/lib/env/demo-session-secret";
import { getServerEnvironment } from "@/lib/env/server-env";
import { getIdentityPrismaClient } from "./identity-prisma";
import { getFirmPrismaClient, runFirmReads } from "@/lib/server/prisma";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { readCookieValue } from "@/modules/runtime-context/session-cookie";
import { SignedDemoIdentityContext } from "@/modules/runtime-context/signed-demo-identity-context";
import { PrismaFirmListsRepository } from "@/repositories/prisma/prisma-firm-lists-repository";
import {
  PrismaDemoSessionRepository,
  type PrismaDemoSessionDatabase,
} from "@/repositories/prisma/prisma-demo-session-repository";

/**
 * Resolves identity only from the signed HTTP-only demo-session cookie and
 * current server-side membership/grant/assignment records. URL parameters and
 * browser state never select organization, role, or capability.
 */
type ResolvedIdentity = {
  context: RuntimeContext;
  workspaceIdentity: {
    account: WorkspaceAccountRecord;
    organization: { id: string; areaDisplayUnit: string };
  } | null;
};
const resolveIdentity = cache(async (): Promise<ResolvedIdentity | null> =>
  timePhase("identity", async () => {
    const mode = signInMode(process.env);
    if (mode !== "demo") {
      const real = await realIdentityState();
      if (real) {
        if (!real.context) return null;
        return { context: real.context, workspaceIdentity: real.workspaceIdentity ?? null };
      }
      if (mode === "real") return null;
    }
    const requestHeaders = await headers();
    const cookieHeader = requestHeaders.get("cookie");
    if (!cookieHeader) return null;

    const request = new Request(
      new URL("/internal/runtime-context", getServerEnvironment().appOrigin),
      { headers: { cookie: cookieHeader } },
    );
    if (!readCookieValue(request)) return null;

    const database = getIdentityPrismaClient() as unknown as PrismaDemoSessionDatabase;
    const repository = new PrismaDemoSessionRepository(database);
    const identity = new SignedDemoIdentityContext(
      repository,
      getDemoSessionSecret(),
      undefined,
      getServerEnvironment().dataMode,
    );
    const context = await identity.resolve(request);
    if (!context) return null;
    return { context, workspaceIdentity: repository.getWorkspaceIdentity() };
  }),
);
export const resolveServerRuntimeContext = cache(async (): Promise<RuntimeContext | null> => {
  const identity = await resolveIdentity();
  if (!identity) return null;
  const { context } = identity;
  const lists = new PrismaFirmListsRepository(getFirmPrismaClient(context));
  // A catalog failure preserves identity; only catalog-dependent features become unavailable.
  const firmLists = await runFirmReads(context, () =>
    lists.read(context, identity.workspaceIdentity?.organization),
  ).catch(() => null);
  const result = Object.freeze({ ...context, firmLists: firmLists ?? undefined });
  registerRequestIdentity(result);
  return result;
});

/** Only the layout asks for names; they never enter RuntimeContext or its consumers. */
export const resolveServerWorkspaceIdentity = cache(
  async () => (await resolveIdentity())?.workspaceIdentity ?? null,
);
