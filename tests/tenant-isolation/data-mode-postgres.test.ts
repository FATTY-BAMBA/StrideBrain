import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { Client } from "pg";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fixturePaths } from "../database/lifecycle";
import { getPrismaClient } from "../database/owner-prisma";
import { getIdentityPrismaClient } from "@/lib/server/identity-prisma";
import { PrismaRealIdentity } from "@/repositories/prisma/prisma-real-identity";
const test = process.env.DATABASE_URL ? it : it.skip;
test("real identities open only matching classifications, including firm selection", async () => {
  const owner = getPrismaClient(),
    db = getIdentityPrismaClient();
  await owner.organization.update({
    where: { id: "org_northern" },
    data: { dataClassification: "TENANT_PRIVATE" },
  });
  const user = await db.authUser.create({
    data: {
      id: "mode_user",
      name: "Synthetic",
      email: "mode@example.invalid",
      emailVerified: true,
    },
  });
  for (const [organizationId, personId] of [
    ["org_horizon", "person_horizon_admin"],
    ["org_northern", "person_northern_owner"],
  ])
    await db.identityLink.create({
      data: {
        id: `mode_${organizationId}`,
        organizationId: organizationId!,
        personId: personId!,
        authUserId: user.id,
      },
    });
  const session = {
    ...(await db.authSession.create({
      data: {
        id: "mode_session",
        token: "synthetic_mode",
        userId: user.id,
        expiresAt: new Date(Date.now() + 3600000),
      },
    })),
    emailVerified: true,
  };
  for (const [mode, firm, member, other] of [
    ["DEMO_SYNTHETIC", "org_horizon", "membership_horizon_admin", "membership_northern_owner"],
    ["TENANT_PRIVATE", "org_northern", "membership_northern_owner", "membership_horizon_admin"],
  ] as const) {
    const identity = new PrismaRealIdentity(db, mode);
    expect((await identity.choices(user.id)).map((row) => row.organizationId)).toEqual([firm]);
    expect(await identity.selectFirm(session, other)).toBe(false);
    expect(await identity.selectFirm(session, member)).toBe(true);
    expect((await identity.resolve(session))?.dataMode).toBe(mode);
    await db.authSession.update({
      where: { id: session.id },
      data: { selectedMembershipId: other },
    });
    expect(await identity.resolve(session)).toBeNull();
  }
});
test("every seed refuses any private firm; the CLI preflight also refuses restricted logins and private mode", async () => {
  const ownerUrl = process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL!;
  const db = new Client({ connectionString: ownerUrl });
  await db.connect();
  try {
    await db.query(
      `UPDATE "Organization" SET "dataClassification"='TENANT_PRIVATE' WHERE id='org_northern'`,
    );
    for (const path of fixturePaths("db:seed")) {
      await expect(db.query(readFileSync(path, "utf8")), path).rejects.toMatchObject({
        message: "SYNTHETIC_FIXTURE_RESET_REFUSED",
      });
      await db.query("ROLLBACK");
    }
    const run = (url: string, mode: string, compat = "false") =>
      spawnSync(process.execPath, ["scripts/assert-synthetic-database.mjs"], {
        env: {
          ...process.env,
          DATABASE_URL: url,
          STRIDEBRAIN_DATA_MODE: mode,
          STRIDEBRAIN_SYNTHETIC_LIBPQ_COMPAT: compat,
        },
        encoding: "utf8",
      });
    for (const [url, mode] of [
      [ownerUrl, "DEMO_SYNTHETIC"],
      [ownerUrl, "TENANT_PRIVATE"],
      [process.env.DATABASE_URL!, "DEMO_SYNTHETIC"],
    ]) {
      for (const compat of ["false", "true"]) {
        const outcome = run(url!, mode!, compat);
        expect(outcome.status).toBe(1);
        expect(outcome.stderr.trim()).toBe("SYNTHETIC_DATABASE_REQUIRED");
      }
    }
    await db.query(
      `UPDATE "Organization" SET "dataClassification"='DEMO_SYNTHETIC' WHERE id='org_northern'`,
    );
    for (const compat of ["false", "true"]) {
      expect(run(ownerUrl, "DEMO_SYNTHETIC", compat).status).toBe(0);
      const unreachable = run(
        "postgresql://synthetic:synthetic@127.0.0.1:1/unreachable?connect_timeout=1",
        "DEMO_SYNTHETIC",
        compat,
      );
      expect(unreachable.status).toBe(1);
      expect(unreachable.stderr.trim()).toBe("SYNTHETIC_DATABASE_REQUIRED");
    }
  } finally {
    await db.end();
  }
});
