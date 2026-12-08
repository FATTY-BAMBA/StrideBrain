import { X509Certificate } from "node:crypto";

/** The test-site URL is untouched. Production always verifies chain and hostname. */
export function databaseConnection(
  connectionString: string,
  env: Record<string, string | undefined> = process.env,
) {
  if (env.NEXT_PUBLIC_STRIDEBRAIN_ENV !== "production") return { connectionString };
  const ca = env.STRIDEBRAIN_DATABASE_CA;
  if (!ca) throw new Error("DATABASE_CA_REQUIRED");
  new X509Certificate(ca);
  const url = new URL(connectionString);
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname)
    throw new Error("DATABASE_URL_INVALID");
  // pg URL SSL options otherwise override the explicit TLS object.
  for (const key of [...url.searchParams.keys()]) {
    if (key.toLowerCase().startsWith("ssl") || key === "uselibpqcompat")
      url.searchParams.delete(key);
  }
  return {
    connectionString: url.toString(),
    ssl: { ca, rejectUnauthorized: true, servername: url.hostname },
  };
}
