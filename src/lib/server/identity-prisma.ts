import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../../.generated/prisma/client";
const globalIdentity = globalThis as typeof globalThis & {
  __stridebrainIdentityPrisma?: PrismaClient;
};
/** Separate identity login; never falls back to the business or migration connection. */
export function getIdentityPrismaClient(): PrismaClient {
  const value = process.env.STRIDEBRAIN_IDENTITY_DATABASE_URL;
  if (!value) throw new Error("IDENTITY_DATABASE_CONFIGURATION_REQUIRED");
  if (globalIdentity.__stridebrainIdentityPrisma) return globalIdentity.__stridebrainIdentityPrisma;
  const base = new PrismaClient({ adapter: new PrismaPg({ connectionString: value }) });
  let verification: Promise<void> | undefined;
  const verify = () =>
    (verification ??= base.$queryRaw<{ allowed: boolean }[]>`
    SELECT (NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb AND
      pg_has_role(current_user,'stridebrain_identity','MEMBER') AND
      NOT pg_has_role(current_user,'stridebrain_app','MEMBER')) AS allowed
    FROM pg_roles WHERE rolname=current_user`.then((rows) => {
      if (!rows[0]?.allowed) throw new Error("IDENTITY_DATABASE_ROLE_INVALID");
    }));
  const client = new Proxy(base, {
    get(target, key) {
      if (typeof key !== "string" || key.startsWith("_")) return Reflect.get(target, key);
      if (key === "$disconnect") return target.$disconnect.bind(target);
      if (key.startsWith("$"))
        return async (...args: unknown[]) => {
          await verify();
          return Reflect.apply(Reflect.get(target, key), target, args);
        };
      const delegate = Reflect.get(target, key);
      return new Proxy(delegate, {
        get(obj, method) {
          return async (...args: unknown[]) => {
            await verify();
            return Reflect.apply(Reflect.get(obj, method), obj, args);
          };
        },
      });
    },
  });
  globalIdentity.__stridebrainIdentityPrisma = client;
  return client;
}
