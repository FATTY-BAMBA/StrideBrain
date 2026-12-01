import { getIdentityPrismaClient } from "./identity-prisma";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { getFirmPrismaClient, readLoader } from "./prisma";
import { PrismaPeople } from "@/repositories/prisma/prisma-people";
import { PrismaSignInCounter } from "@/repositories/prisma/prisma-sign-in-counter";
import { realSignInSettings } from "@/lib/env/sign-in";
import { ResendSignInMail } from "@/modules/sign-in/infrastructure/resend-mail";
import { ManagePeople } from "@/modules/people/application/manage-people";
export function createPeopleServices(context: RuntimeContext) {
  const settings = realSignInSettings(process.env),
    db = getFirmPrismaClient(context);
  const repository = new PrismaPeople(db);
  return {
    read: readLoader(context, repository, ["read"]).read.bind(repository),
    change: new ManagePeople(
      repository,
      new PrismaSignInCounter(getIdentityPrismaClient()),
      new ResendSignInMail(settings.resendKey, settings.sender, settings.replyTo),
      settings,
    ),
  };
}
