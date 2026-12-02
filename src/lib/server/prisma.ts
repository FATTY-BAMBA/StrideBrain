import { readUnits } from "./read-unit-scope";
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
type Pending = Promise<unknown> & { [operation]: Work };
export async function withFirmReadUnit<T>(
  context: RuntimeContext,
  work: () => Promise<T>,
): Promise<T> {
  if (readUnits.getStore()) throw new Error("NESTED_READ_UNIT");
  if (!context.organizationId) throw new Error("FIRM_CONTEXT_REQUIRED");
  return database().$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ allowed: boolean }[]>`
      SELECT set_config('stridebrain.organization_id', ${context.organizationId}, true),
        set_config('transaction_read_only','on',true),
        (NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb AND
         NOT pg_has_role(current_user,'stridebrain_identity','MEMBER') AND
         pg_has_role(current_user,'stridebrain_app','MEMBER')) AS allowed
      FROM pg_roles WHERE rolname=current_user`;
    if (!rows[0]?.allowed) throw new Error("APPLICATION_DATABASE_ROLE_INVALID");
    const unit = { firm: context.organizationId, tx, failed: false };
    const result = await readUnits.run(unit, work);
    if (unit.failed) throw new Error("READ_UNIT_FAILED");
    return result;
  });
}
/** Implementation of the application read port; nested pure loaders reuse a unit. */
export function runFirmReads<T>(context: RuntimeContext, work: () => Promise<T>): Promise<T> {
  const unit = readUnits.getStore();
  if (!unit) return withFirmReadUnit(context, work);
  if (unit.firm !== context.organizationId) {
    unit.failed = true;
    throw new Error("READ_UNIT_FIRM_MISMATCH");
  }
  return work();
}
/** Nested pure loaders share the existing unit; they never start a transaction. */
export function readLoader<T extends object>(
  context: RuntimeContext,
  target: T,
  methods: readonly string[] = ["execute"],
): T {
  return new Proxy(target, {
    get(object, key) {
      const value = Reflect.get(object, key);
      if (typeof value !== "function" || typeof key !== "string" || !methods.includes(key))
        return typeof value === "function" ? value.bind(object) : value;
      return (...args: unknown[]) => {
        const unit = readUnits.getStore();
        if (unit) {
          if (unit.firm !== context.organizationId) throw new Error("READ_UNIT_FIRM_MISMATCH");
          return Reflect.apply(value, object, args);
        }
        return withFirmReadUnit(context, async () => Reflect.apply(value, object, args));
      };
    },
  });
}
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
  const pending = (work: Work): Pending => {
    let result: Promise<unknown> | undefined;
    const run = (tx?: Prisma.TransactionClient) =>
      (result ??= (async () => {
        const unit = readUnits.getStore();
        if (unit) {
          try {
            if (unit.firm !== firm) throw new Error("READ_UNIT_FIRM_MISMATCH");
            return await work(unit.tx);
          } catch (error) {
            unit.failed = true;
            throw error;
          }
        }
        return tx ? work(tx) : transaction(work);
      })());
    return {
      [operation]: (tx) => run(tx),
      [Symbol.toStringTag]: "Promise",
      then: (resolve, reject) => run().then(resolve, reject),
      catch: (reject) => run().catch(reject),
      finally: (done) => run().finally(done),
    };
  };
  return new Proxy(db, {
    get(_target, key) {
      if (key === "$transaction")
        return (work: Work | Pending[], options?: object) => {
          const unit = readUnits.getStore();
          if (unit) {
            unit.failed = true;
            throw new Error("TRANSACTION_IN_READ_UNIT");
          }
          return transaction(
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
        };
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
