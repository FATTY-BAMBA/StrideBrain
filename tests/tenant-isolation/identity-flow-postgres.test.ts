import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { getPrismaClient } from "../database/owner-prisma";
import { getIdentityPrismaClient } from "@/lib/server/identity-prisma";
import { PrismaRealIdentity } from "@/repositories/prisma/prisma-real-identity";
const test = process.env.DATABASE_URL ? it : it.skip;
test("identity login accepts an invitation and selects its firm with only the allowed grants", async () => {
  const owner = getPrismaClient();
  const person = await owner.person.findUniqueOrThrow({ where: { id: "person_horizon_mei" } });
  await owner.membership.update({
    where: { id: "membership_horizon_mei" },
    data: { invitationStatus: "INVITED" },
  });
  const db = getIdentityPrismaClient();
  const user = await db.authUser.create({
    data: {
      id: "isolation_invitee",
      name: "Synthetic",
      email: person.email!,
      emailVerified: true,
      updatedAt: new Date(),
    },
  });
  const session = await db.authSession.create({
    data: {
      id: "isolation_session",
      userId: user.id,
      token: "synthetic-session",
      expiresAt: new Date(Date.now() + 3600000),
      updatedAt: new Date(),
    },
  });
  const identity = new PrismaRealIdentity(db);
  await identity.acceptInvitations(user.id);
  // The empty-update upsert works on an existing link without UPDATE permission.
  await db.identityLink.upsert({
    where: { organizationId_personId: { organizationId: "org_horizon", personId: person.id } },
    update: {},
    create: {
      id: "unused",
      organizationId: "org_horizon",
      personId: person.id,
      authUserId: user.id,
    },
  });
  await identity.acceptInvitations(user.id);
  const verified = { ...session, emailVerified: true };
  expect(await identity.selectFirm(verified, "membership_horizon_mei")).toBe(true);
  expect((await identity.resolve(verified))?.role).toBe("PROJECT_MANAGER_ESTIMATOR");
});
