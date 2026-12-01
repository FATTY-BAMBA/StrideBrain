import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../../../.generated/prisma/client";
import type { RuntimeContext } from "@/modules/runtime-context/contracts";
const globalPrisma = globalThis as typeof globalThis & { __stridebrainPrisma?: PrismaClient };
function database(): PrismaClient {
  const value = process.env.DATABASE_URL;
  if (!value) throw new Error("DATABASE_CONFIGURATION_REQUIRED");
  return (globalPrisma.__stridebrainPrisma ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString: value }),
  }));
}
const operation = Symbol("firm-operation");
type Work = (tx: Prisma.TransactionClient) => Promise<unknown>;
type Pending = PromiseLike<unknown> & { [operation]: Work };
/** Every delegate/raw operation is lazy so batch transactions keep one firm setting. */
export function getFirmPrismaClient(context: RuntimeContext): PrismaClient {
  const firm = context.organizationId;
  if (!firm) throw new Error("FIRM_CONTEXT_REQUIRED");
  const db = database();
  const transaction = async (work: Work, options?: object) =>
    db.$transaction(async (tx) => {
      const roles = await tx.$queryRaw<{ allowed: boolean }[]>`
        SELECT set_config('stridebrain.organization_id', ${firm}, true),
          (NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb AND
           NOT pg_has_role(current_user, 'stridebrain_identity', 'MEMBER') AND
           pg_has_role(current_user, 'stridebrain_app', 'MEMBER')) AS allowed
        FROM pg_roles WHERE rolname=current_user`;
      if (!roles[0]?.allowed) throw new Error("APPLICATION_DATABASE_ROLE_INVALID");
      return work(tx);
    }, options);
  const pending = (work: Work): Pending => ({
    [operation]: work,
    then: (resolve, reject) => transaction(work).then(resolve, reject),
  });
  return new Proxy(db, {
    get(_target, key) {
      if (key === "$transaction")
        return (work: Work | Pending[], options?: object) =>
          transaction(
            typeof work === "function"
              ? work
              : async (tx) => {
                  const results = [];
                  for (const item of work) {
                    if (!item[operation]) throw new Error("FIRM_TRANSACTION_OPERATION_REQUIRED");
                    results.push(await item[operation](tx));
                  }
                  return results;
                },
            options,
          );
      if (typeof key !== "string") return undefined;
      if (["$queryRaw", "$executeRaw", "$queryRawUnsafe", "$executeRawUnsafe"].includes(key))
        return (...args: unknown[]) =>
          pending((tx) => Reflect.apply(Reflect.get(tx, key), tx, args));
      if (key.startsWith("$")) throw new Error("UNSUPPORTED_FIRM_CLIENT_OPERATION");
      return new Proxy(
        {},
        {
          get(_delegate, method) {
            return (...args: unknown[]) =>
              pending((tx) => {
                const delegate = Reflect.get(tx, key);
                return Reflect.apply(Reflect.get(delegate, method), delegate, args);
              });
          },
        },
      );
    },
  });
}
export async function disconnectPrismaClientForTests(): Promise<void> {
  const client = globalPrisma.__stridebrainPrisma;
  delete globalPrisma.__stridebrainPrisma;
  await client?.$disconnect();
}
