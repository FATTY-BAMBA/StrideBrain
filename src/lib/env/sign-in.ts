import { signInMode } from "@/modules/sign-in/domain/policy";

/** One mailbox only: no lists, display names or header control characters. */
function plainAddress(value: string) {
  if (value.length > 254 || /[\s\x00-\x1f\x7f]/.test(value)) return false;
  const parts = value.split("@");
  if (parts.length !== 2) return false;
  const [local, domain] = parts as [string, string];
  return (
    local.length <= 64 &&
    /^[a-z0-9!#$%&'*+\/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+\/=?^_`{|}~-]+)*$/i.test(local) &&
    domain.length <= 253 &&
    domain.split(".").length >= 2 &&
    domain.split(".").every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
  );
}
function senderSetting(value: string) {
  if (plainAddress(value)) return `StrideBrain <${value}>`;
  const match =
    value.length <= 512 && !/[\x00-\x1f\x7f]/.test(value) ? /^(.+) <([^<>]+)>$/.exec(value) : null;
  const name = match?.[1];
  const validName =
    name &&
    name === name.trim() &&
    (/^[^\x00-\x1f\x7f<>,;:@()[\]\\"]+$/.test(name) || /^"[^"\\\x00-\x1f\x7f]+"$/.test(name));
  if (match && validName && plainAddress(match[2]!)) return value;
  throw new Error("STRIDEBRAIN_MAIL_FROM must be one address or Name <address>.");
}

export function realSignInSettings(env: Record<string, string | undefined>) {
  if (signInMode(env) === "demo") throw new Error("Real sign-in is disabled.");
  const required = (key: string) => {
    const value = env[key];
    if (!value) throw new Error(`${key} is required for real sign-in.`);
    return value;
  };
  const secret = required("STRIDEBRAIN_AUTH_SECRET");
  if (Buffer.byteLength(secret) < 32 || secret === env.STRIDEBRAIN_DEMO_SESSION_SECRET) {
    throw new Error("Sign-in requires its own secret of at least 32 bytes.");
  }
  if (
    Object.keys(env).some(
      (key) =>
        key.startsWith("NEXT_PUBLIC_") &&
        /AUTH_SECRET|GOOGLE_CLIENT_SECRET|RESEND_API_KEY/.test(key),
    )
  ) {
    throw new Error("Sign-in secrets must be server-only.");
  }
  const origin = new URL(required("STRIDEBRAIN_APP_ORIGIN"));
  if (
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash ||
    origin.username ||
    origin.password ||
    (origin.protocol !== "https:" &&
      !(origin.protocol === "http:" && ["localhost", "127.0.0.1"].includes(origin.hostname)))
  ) {
    throw new Error("Sign-in requires an HTTPS origin (HTTP loopback only for local testing).");
  }
  const sender = senderSetting(required("STRIDEBRAIN_MAIL_FROM"));
  const replyTo = required("STRIDEBRAIN_MAIL_REPLY_TO");
  if (!plainAddress(replyTo))
    throw new Error("STRIDEBRAIN_MAIL_REPLY_TO must be one plain address.");
  return {
    secret,
    origin: origin.origin,
    googleClientId: required("STRIDEBRAIN_GOOGLE_CLIENT_ID"),
    googleClientSecret: required("STRIDEBRAIN_GOOGLE_CLIENT_SECRET"),
    resendKey: required("STRIDEBRAIN_RESEND_API_KEY"),
    sender,
    replyTo,
  };
}
