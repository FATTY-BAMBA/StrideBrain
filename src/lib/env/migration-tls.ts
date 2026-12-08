import { readFileSync } from "node:fs";
import { X509Certificate } from "node:crypto";

/** Prisma's schema engine uses strict TLS plus sslcert (pg uses an explicit TLS object). */
export function checkedMigrationUrl(value: string, env = process.env): string {
  if (env.NEXT_PUBLIC_STRIDEBRAIN_ENV !== "production") return value;
  const url = new URL(value);
  const certificate = url.searchParams.get("sslcert");
  if (
    url.searchParams.get("sslmode") !== "require" ||
    url.searchParams.get("sslaccept") !== "strict" ||
    !certificate
  )
    throw new Error("MIGRATION_VERIFIED_TLS_REQUIRED");
  if (
    !env.STRIDEBRAIN_DATABASE_CA ||
    readFileSync(certificate, "utf8") !== env.STRIDEBRAIN_DATABASE_CA
  )
    throw new Error("MIGRATION_CA_MISMATCH");
  new X509Certificate(env.STRIDEBRAIN_DATABASE_CA);
  return value;
}
