import type { RuntimeContext } from "@/modules/runtime-context/contracts";
import { getFirmPrismaClient } from "./prisma";
import { PrismaArtworkRepository } from "@/repositories/prisma/prisma-artwork-repository";
import { SupabaseArtworkStorage } from "@/lib/storage/supabase-artwork-storage";
import { ArtworkService } from "@/modules/artwork/application/artwork-service";
export function artworkServices(context: RuntimeContext) {
  return new ArtworkService(
    new PrismaArtworkRepository(getFirmPrismaClient(context)),
    () => new SupabaseArtworkStorage(process.env, context.requestId),
    (process.env.NEXT_PUBLIC_STRIDEBRAIN_ENV === "production" ? 500 : 50) * 1024 * 1024,
  );
}
