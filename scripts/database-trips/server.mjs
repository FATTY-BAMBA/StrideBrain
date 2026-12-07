import { seedComparedHomeJobs, setComparedHomeJobs } from "./home-fixture.mjs";
import { safeError } from "./safety.mjs";
// Next may log database errors itself. Never forward their messages, SQL or values.
console.error = (...args) => {
  const error = args.find((arg) => arg && typeof arg === "object");
  process.send?.(safeError(error));
};
process.on("uncaughtExceptionMonitor", (error) => process.send?.(safeError(error)));
import { createRequire } from "node:module";
import { writeFileSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
let requestTimings = [];
const originalInfo = console.info;
console.info = (...args) => {
  if (process.env.STRIDEBRAIN_REQUEST_TIMING === "on" && typeof args[0] === "string") {
    try {
      const record = JSON.parse(args[0]);
      if (record.event === "REQUEST_TIMING") requestTimings.push(record);
    } catch {
      /* Other framework messages are not timing records. */
    }
  }
  originalInfo(...args);
};
const root = process.cwd();
const statePath = process.argv[2];
const port = Number(process.argv[3]);
const origin = `http://127.0.0.1:${port}`;
const require = createRequire(root + "/package.json");
const { databaseUrl, restrictedDatabaseUrl } = await import("../../tests/database/lifecycle.ts");
const { issueSignedSessionToken } = await import(
  root + "/src/modules/runtime-context/session-token.ts"
);
const run = JSON.parse(readFileSync(statePath, "utf8")).run;
const dbUrl = databaseUrl(run, run.template);
const { Client } = require("pg");
const db = new Client({ connectionString: dbUrl });
await db.connect();
await db.query(`
INSERT INTO "Project" SELECT (jsonb_populate_record(NULL::"Project",to_jsonb(p)||jsonb_build_object('id','prj_trip_draft','businessKey','PRJ-TRIP-DRAFT','nameEn','Synthetic trip draft','nameZhTw','合成測試報價'))).* FROM "Project" p WHERE id='prj_xinyi_026' ON CONFLICT DO NOTHING;
INSERT INTO "ProjectScope" SELECT (jsonb_populate_record(NULL::"ProjectScope",to_jsonb(s)||jsonb_build_object('id','trip_'||id,'projectId','prj_trip_draft'))).* FROM "ProjectScope" s WHERE "projectId"='prj_xinyi_026' ON CONFLICT DO NOTHING;
INSERT INTO "Quote" (id,"organizationId","businessKey","projectId") VALUES ('quote_trip_draft','org_horizon','QUOTE-TRIP-DRAFT','prj_trip_draft') ON CONFLICT DO NOTHING;
INSERT INTO "QuoteVersion" (id,"organizationId","quoteId","versionNumber",status,"observationType","authorityState",currency,"amountBeforeTax","taxAmount","totalAmount") SELECT 'qv_trip_draft','org_horizon','quote_trip_draft',1,'DRAFT','QUOTED_PRICE','HUMAN_REVIEWED',currency,"amountBeforeTax","taxAmount","totalAmount" FROM "QuoteVersion" v JOIN "Quote" q ON q.id=v."quoteId" WHERE q."projectId"='prj_xinyi_026' AND v."supersededById" IS NULL ORDER BY v."versionNumber" DESC LIMIT 1 ON CONFLICT DO NOTHING;
INSERT INTO "QuoteItem" (id,"organizationId","quoteVersionId","lineNumber","categoryId","descriptionEn","descriptionZhTw",quantity,unit,"unitPrice",amount,"authorityState") SELECT 'trip_'||i.id,i."organizationId",'qv_trip_draft',i."lineNumber",i."categoryId",i."descriptionEn",i."descriptionZhTw",i.quantity,i.unit,i."unitPrice",i.amount,i."authorityState" FROM "QuoteItem" i JOIN "QuoteVersion" v ON v.id=i."quoteVersionId" JOIN "Quote" q ON q.id=v."quoteId" WHERE q."projectId"='prj_xinyi_026' AND v."supersededById" IS NULL ON CONFLICT DO NOTHING;
UPDATE "Project" SET stage='DESIGN' WHERE "businessKey"='PRJ-ACTIVE-001';
`);
await seedComparedHomeJobs(db);
const secret = randomUUID() + randomUUID();
const tokens = {};
for (const [role, membership] of Object.entries({
  owner: "membership_horizon_admin",
  viewer: "membership_horizon_viewer",
  manager: "membership_horizon_mei",
  finance: "membership_horizon_finance",
})) {
  const t = issueSignedSessionToken(secret);
  tokens[role] = t.token;
  await db.query(
    'INSERT INTO "DemoSession" (id,"organizationId","membershipId","tokenHash","expiresAt") VALUES ($1,$2,$3,$4,$5)',
    [t.sessionId, "org_horizon", membership, t.tokenHash, new Date(Date.now() + 86400000)],
  );
}
await db.query('UPDATE "Organization" SET "assistantEnabled"=true WHERE id=$1', ["org_horizon"]);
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
  STRIDEBRAIN_AI_ENABLED: "true",
  STRIDEBRAIN_AI_PAID_TIER_CONFIRMED: "true",
  STRIDEBRAIN_GEMINI_API_KEY: "synthetic-local-not-a-provider-key",
});
writeFileSync(statePath, JSON.stringify({ run, dbUrl, tokens }), { mode: 0o600 });
let modelCalls = 0;
const original = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.startsWith("https://generativelanguage.googleapis.com/")) {
    modelCalls++;
    const body = JSON.parse(options.body);
    const data = body.contents[0].parts
      .map((p) => JSON.parse(p.text))
      .filter((p) => p.kind === "UNTRUSTED_RECORD_DATA")
      .map((p) => JSON.parse(p.content))
      .find((p) => p.tool === "get_quote_status");
    const call = data
      ? {
          name: "submit_answer",
          args: {
            parts: [
              { say: "RECORDS_SHOW" },
              ...data.sources
                .flatMap((s) => s.facts)
                .filter((f) =>
                  /\.(status|amounts\.(amountBeforeTax|taxAmount|totalAmount))$/.test(f.ref),
                )
                .map((f) => ({ show: f.ref })),
            ],
            followUps: [],
          },
        }
      : { name: "get_quote_status", args: { projectKey: "PRJ-XINYI-026" } };
    return Response.json({
      candidates: [{ finishReason: "STOP", content: { parts: [{ functionCall: call }] } }],
      usageMetadata: { promptTokenCount: 0, candidatesTokenCount: 0 },
    });
  }
  if (!url.startsWith(origin) && !url.startsWith("http://127.0.0.1"))
    throw Error("TRIP_COUNTER_EXTERNAL_REQUEST_REFUSED");
  return original(input, options);
};
let pendingQueries = 0;
let pendingResponses = 0;
let lastQueryAt = 0;
let queryCount = 0;
let trace = [];
let nextTx = 0;
const transactions = new WeakMap();
const originalQuery = Client.prototype.query;
Client.prototype.query = function (...args) {
  queryCount++;
  pendingQueries++;
  lastQueryAt = Date.now();
  const sql = typeof args[0] === "string" ? args[0] : (args[0]?.text ?? "");
  const command = sql.trim().split(/\s+/)[0]?.toUpperCase() ?? "OTHER";
  if (command === "BEGIN") {
    const tx = { id: ++nextTx, trips: 0, statements: [] };
    transactions.set(this, tx);
    trace.push(tx);
  }
  const tx = transactions.get(this);
  const tables = [
    ...new Set(
      [
        ...sql.matchAll(
          /(?:FROM|JOIN|UPDATE|INTO|TABLE)\s+(?:"public"\.)?"([A-Za-z_][A-Za-z_0-9]*)"/gi,
        ),
      ].map((m) => m[1]),
    ),
  ];
  const statement = {
    command,
    ...(sql.includes("stridebrain.organization_id") ? { firmSetup: true } : {}),
    tables,
  };
  if (tx) {
    tx.trips++;
    tx.statements.push(statement);
  } else trace.push({ id: null, trips: 1, statements: [statement] });
  if (command === "COMMIT" || command === "ROLLBACK") transactions.delete(this);
  const done = () => {
    pendingQueries--;
    lastQueryAt = Date.now();
  };
  const callback = args.at(-1);
  if (typeof callback === "function")
    args[args.length - 1] = function (...values) {
      done();
      return callback.apply(this, values);
    };
  const result = originalQuery.apply(this, args);
  if (result?.then) result.then(done, done);
  return result;
};
const next = require("next")({ dev: false, dir: root, hostname: "127.0.0.1", port });
await next.prepare();
const handler = next.getRequestHandler();
createServer(async (req, res) => {
  if (req.url?.startsWith("/__timing/home-count/")) {
    try {
      await setComparedHomeJobs(db, Number(req.url.split("/").at(-1)));
      res.end("ok");
    } catch {
      res.statusCode = 400;
      res.end("INVALID_HOME_COUNT");
    }
    return;
  }
  if (req.url === "/__timing/reset") {
    requestTimings = [];
    queryCount = 0;
    modelCalls = 0;
    trace = [];
    nextTx = 0;
    res.end("ok");
    return;
  }
  if (req.url === "/__timing/read") {
    const deadline = Date.now() + 10000;
    while (pendingQueries || pendingResponses || Date.now() - lastQueryAt < 150) {
      if (Date.now() > deadline) {
        res.statusCode = 500;
        res.end("TRIP_COUNTER_NOT_IDLE");
        return;
      }
      await new Promise((r) => setTimeout(r, 20));
    }
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        queries: queryCount,
        modelCalls,
        transactions: trace,
        ...(process.env.STRIDEBRAIN_REQUEST_TIMING === "on" ? { requestTimings } : {}),
      }),
    );
    return;
  }
  pendingResponses++;
  let complete = false;
  const done = () => {
    if (!complete) {
      complete = true;
      pendingResponses--;
    }
  };
  res.once("finish", done);
  res.once("close", done);
  return handler(req, res);
}).listen(port, "127.0.0.1", () => console.log("TRIP_SERVER_READY"));
