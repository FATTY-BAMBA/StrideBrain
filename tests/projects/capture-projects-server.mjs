// Disposable local evidence server. No hosted connection or provider traffic.
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { databaseUrl, restrictedDatabaseUrl } from "../database/lifecycle.ts";
import { issueSignedSessionToken } from "../../src/modules/runtime-context/session-token.ts";
const statePath = process.argv[2],
  port = Number(process.argv[3]);
const { run } = JSON.parse(readFileSync(statePath, "utf8"));
const origin = `http://127.0.0.1:${port}`;
const database = new Client({ connectionString: databaseUrl(run, run.template) });
await database.connect();
const secret = randomUUID() + randomUUID(),
  tokens = {};
for (const [role, membership] of Object.entries({
  owner: "membership_horizon_admin",
  manager: "membership_horizon_mei",
  viewer: "membership_horizon_viewer",
})) {
  const session = issueSignedSessionToken(secret);
  tokens[role] = session.token;
  await database.query(
    'INSERT INTO "DemoSession" (id,"organizationId","membershipId","tokenHash","expiresAt") VALUES ($1,$2,$3,$4,$5)',
    [
      session.sessionId,
      "org_horizon",
      membership,
      session.tokenHash,
      new Date(Date.now() + 3600000),
    ],
  );
}
await database.end();
Object.assign(process.env, {
  DATABASE_URL: restrictedDatabaseUrl(run, run.template, "app"),
  STRIDEBRAIN_IDENTITY_DATABASE_URL: restrictedDatabaseUrl(run, run.template, "identity"),
  STRIDEBRAIN_DATA_MODE: "DEMO_SYNTHETIC",
  NEXT_PUBLIC_STRIDEBRAIN_ENV: "development",
  STRIDEBRAIN_SIGN_IN_MODE: "both",
  STRIDEBRAIN_AUTH_SECRET: randomUUID() + randomUUID(),
  STRIDEBRAIN_GOOGLE_CLIENT_ID: "synthetic-local",
  STRIDEBRAIN_GOOGLE_CLIENT_SECRET: "synthetic-local",
  STRIDEBRAIN_RESEND_API_KEY: "synthetic-local",
  STRIDEBRAIN_MAIL_FROM: "test@example.invalid",
  STRIDEBRAIN_MAIL_REPLY_TO: "test@example.invalid",
  STRIDEBRAIN_APP_ORIGIN: origin,
  STRIDEBRAIN_DEMO_SESSION_SECRET: secret,
  STRIDEBRAIN_AI_ENABLED: "false",
  STRIDEBRAIN_AI_PAID_TIER_CONFIRMED: "false",
});
const original = globalThis.fetch;
globalThis.fetch = (input, options) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.startsWith(origin)) throw Error("LOCAL_EVIDENCE_EXTERNAL_REQUEST_REFUSED");
  return original(input, options);
};
writeFileSync(statePath, JSON.stringify({ run, tokens }), { mode: 0o600 });
const { default: next } = await import("next");
const app = next({ dev: false, hostname: "127.0.0.1", port });
await app.prepare();
const server = createServer(app.getRequestHandler());
server.listen(port, "127.0.0.1", () => process.send?.({ ready: true }));
