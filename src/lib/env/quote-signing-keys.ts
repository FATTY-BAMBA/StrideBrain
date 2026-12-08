import { parseDemoSessionSecret } from "./demo-session-secret";

export function quoteSigningKey(
  kind: "DRAFT" | "ISSUE",
  env: Record<string, string | undefined> = process.env,
): string {
  const key = env[`STRIDEBRAIN_QUOTE_${kind}_SECRET`];
  // Existing synthetic deployments keep working until the Director sets both keys.
  if (!key && env.NEXT_PUBLIC_STRIDEBRAIN_ENV !== "production") return parseDemoSessionSecret(env);
  if (!key || Buffer.byteLength(key) < 32) throw new Error("QUOTE_SIGNING_KEY_REQUIRED");
  if (
    [
      env.STRIDEBRAIN_DEMO_SESSION_SECRET,
      env.STRIDEBRAIN_AUTH_SECRET,
      env[`STRIDEBRAIN_QUOTE_${kind === "DRAFT" ? "ISSUE" : "DRAFT"}_SECRET`],
    ].includes(key)
  )
    throw new Error("QUOTE_SIGNING_KEYS_MUST_DIFFER");
  return key;
}
