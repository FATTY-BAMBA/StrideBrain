import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../../.generated/prisma/client";

const globalPrisma = globalThis as typeof globalThis & {
  __stridebrainOwnerPrisma?: PrismaClient;
};

function connectionString(): string {
  const value = process.env.STRIDEBRAIN_TEST_OWNER_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!value) {
    throw new Error("DATABASE_URL is required for the StrideBrain server runtime.");
  }
  return value;
}

function createPrismaClient(): PrismaClient {
  const adapter = new PrismaPg({ connectionString: connectionString() });
  return new PrismaClient({ adapter });
}

/**
 * Lazily creates the server-only Prisma client. Keeping construction behind a
 * function prevents build-time module evaluation from opening a database
 * connection and preserves one pool across development hot reloads.
 */
export function getPrismaClient(): PrismaClient {
  if (!globalPrisma.__stridebrainOwnerPrisma) {
    globalPrisma.__stridebrainOwnerPrisma = createPrismaClient();
  }
  return globalPrisma.__stridebrainOwnerPrisma;
}

export async function disconnectPrismaClientForTests(): Promise<void> {
  const client = globalPrisma.__stridebrainOwnerPrisma;
  delete globalPrisma.__stridebrainOwnerPrisma;
  if (client) await client.$disconnect();
}
