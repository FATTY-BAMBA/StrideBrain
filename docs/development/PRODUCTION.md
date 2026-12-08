# Production operations

Issue #100, #42 part 3. **Not yet approved for real-company onboarding.** All hosted steps below belong to the Product Director. Agents never create resources, deploy, migrate, seed, rotate credentials or change hosted settings. Keep PR #102 draft until the Product Director completes acceptance. Company creation/invitations, limits, deletion and the final security review belong to part 4.

## Setup order

1. In Supabase create a new `stridebrain-prod` project in Tokyo and upgrade its organization to Pro. Do not alter `stridebrain-test`. Confirm automatic daily backups are enabled and seven days of retention are shown. [Supabase backup policy](https://supabase.com/docs/guides/platform/backups).
2. In Vercel create a separate `stridebrain-prod` project from this repository's main branch, Node 24, functions in `hnd1`. Build uses the normal Prisma generation and Next build, never migrate/seed. Do not reuse either test or frozen preview project. Keep preview deployments without production credentials; no real tenant on a preview branch.
3. Attach `app.primestrideai.com` using Vercel's dashboard DNS instructions; confirm HTTPS before sign-in. Set the canonical origin below to that HTTPS origin.
4. Verify a Resend sending subdomain of `primestrideai.com`, a monitored reply address and a new production API key. Keep production mail separate from test mail.
5. Create a Google OAuth web client in StrideBrain's own Google project. Authorized origin is `https://app.primestrideai.com`; redirect URI is `https://app.primestrideai.com/api/auth/callback/google`. Never use a preview OAuth client for production.
6. Create Sentry's organization in **EU (Frankfurt)** on the free Developer plan, per approval 7506181684. Copy its EU ingestion DSN directly into the Vercel server environment. Do not paste it into chat, GitHub or this document. Do not enable replay, request-body/header/cookie capture or customer user identification. The transport sends allowlisted errors only. Some account metadata may remain in the US; [Sentry region details](https://www.sentry.help/en/articles/13964378/sentry-s-eu-region-faq).
7. In GitHub create the `production` environment, require the Product Director (`FATTY-BAMBA`) as reviewer, select only the branch `main` (no tags), and disallow administrator bypass. If the Director both dispatches and approves, leave “Prevent self-review” off; otherwise use a different authorized dispatcher. Do **not** save the migration credential until these rules are configured. Verify a dispatch waits for approval before any job starts. YAML referencing an environment alone does not create the reviewer rule.
8. In the new database's SQL editor, as the bootstrap administrator, run `scripts/production/setup-roles.sql`. Run it a second time; it changes no passwords and should succeed. It creates an empty, operator-owned `stridebrain_production` schema as a persistent production marker, so the synthetic preflight refuses it even before the first company exists or when the invoking shell mistakenly selects synthetic mode. Set distinct strong passwords through the Director's secure database administration session for `stridebrain_operator`, `stridebrain_app_login`, `stridebrain_identity_login`. Never place values in a saved SQL file. Preserve group names and grants; do not give runtime logins owner/BYPASSRLS rights. Put the operator's connection string only in the GitHub production environment secret `PRODUCTION_MIGRATION_DATABASE_URL`; use the session pooler for the hosted principal check. Put the Supabase CA PEM in `PRODUCTION_DATABASE_CA`. Download that CA from the project's Connect/security settings, not from an untrusted endpoint.
9. Run the first approved production migration as described below, then set the Vercel production variables. Runtime DATABASE_URL uses `stridebrain_app_login`; identity uses `stridebrain_identity_login`. Supabase pooler usernames include the project suffix; copy the dashboard's endpoint format and replace only the login prefix. Keep the three connections on the same new project. No seed runs, including on the empty production database.
10. Finish the acceptance ledger before allowing the first company. Run migrations before deploying code which requires their schema; roll forward on migration failures. Never reset a production schema to resolve migration history.

## Environment inventory

The Director sets all production values. Secrets are server-only unless explicitly listed as public. `.env.example` contains names and local placeholders, not production values.

| Variable | Purpose / production setting | Where / setter |
| --- | --- | --- |
| `NEXT_PUBLIC_STRIDEBRAIN_ENV` | `production`; public label and central boundary | Vercel / Director |
| `STRIDEBRAIN_DATA_MODE` | `TENANT_PRIVATE` | Vercel and migration step / Director/workflow |
| `STRIDEBRAIN_APP_ORIGIN` | Canonical HTTPS app origin | Vercel / Director |
| `DATABASE_URL` | Restricted business login, never operator | Vercel / Director; workflow uses operator only during migration |
| `STRIDEBRAIN_IDENTITY_DATABASE_URL` | Separate restricted identity login | Vercel / Director |
| `STRIDEBRAIN_DATABASE_CA` | Supabase CA PEM for chain and hostname validation | Vercel / Director; workflow receives production CA secret |
| `STRIDEBRAIN_SIGN_IN_MODE` | `real` only | Vercel / Director |
| `STRIDEBRAIN_AUTH_SECRET` | Independent random authentication secret, at least 32 bytes | Vercel / Director |
| `STRIDEBRAIN_GOOGLE_CLIENT_ID`, `STRIDEBRAIN_GOOGLE_CLIENT_SECRET` | Production Google OAuth client | Vercel / Director |
| `STRIDEBRAIN_RESEND_API_KEY` | Production mail credential | Vercel / Director |
| `STRIDEBRAIN_MAIL_FROM`, `STRIDEBRAIN_MAIL_REPLY_TO` | Verified sender and monitored reply address | Vercel / Director |
| `STRIDEBRAIN_QUOTE_DRAFT_SECRET`, `STRIDEBRAIN_QUOTE_ISSUE_SECRET` | Two independent random keys, at least 32 bytes each, different from auth/demo and each other | Vercel / Director |
| `STRIDEBRAIN_ERROR_REPORTING` | `on` after EU Sentry setup; otherwise off | Vercel / Director |
| `STRIDEBRAIN_SENTRY_DSN` | EU ingestion DSN, server-only; never browser-bundled | Vercel / Director |
| `STRIDEBRAIN_REQUEST_TIMING` | `off` unless Director explicitly enables diagnostics | Vercel / Director |
| `STRIDEBRAIN_AI_ENABLED`, `STRIDEBRAIN_AI_PAID_TIER_CONFIRMED` | Off until separately approved; firm AI is also off by default | Vercel / Director |
| `STRIDEBRAIN_GEMINI_API_KEY` | Paid-provider key only when AI approved | Vercel / Director |
| `STRIDEBRAIN_AI_PROVIDER`, `STRIDEBRAIN_AI_MODEL` | Approved provider/model if enabled | Vercel / Director |
| `STRIDEBRAIN_AI_INPUT_USD_PER_MILLION`, `STRIDEBRAIN_AI_OUTPUT_USD_PER_MILLION` | Provider cost rates if enabled | Vercel / Director |
| `STRIDEBRAIN_AI_TIMEOUT_MS`, `STRIDEBRAIN_AI_MAX_TOOL_CALLS`, `STRIDEBRAIN_AI_MAX_OUTPUT_TOKENS`, `STRIDEBRAIN_AI_DAILY_CALLS` | Existing bounded call controls; do not substitute for part 4 security review | Vercel / Director |
| `STRIDEBRAIN_DEMO_SESSION_SECRET` | Not needed in production; never reused for quote keys | Test/preview only / Director |
| `STRIDEBRAIN_PREVIEW_HANDOFF_ENABLED`, `STRIDEBRAIN_PREVIEW_INVITE_SHA256`, `STRIDEBRAIN_PREVIEW_INVITE_EXPIRES_AT` | Unset in production; preview path remains refused even if accidentally set | Test/preview only / Director |
| `STRIDEBRAIN_SYNTHETIC_LIBPQ_COMPAT` | Unset in production; test-site operator preflight only | Test-site workflow |
| `STRIDEBRAIN_AI_EVAL_CASES`, `STRIDEBRAIN_AI_EVAL_MAX_USD` | Never set on production; evaluation-only | Authorized synthetic evaluation workflow |
| `PRODUCTION_MIGRATION_DATABASE_URL`, `PRODUCTION_DATABASE_CA` | Operator credential and CA, environment secrets only | GitHub `production` / Director |
| `VERCEL_ENV`, `VERCEL_GIT_COMMIT_SHA`, `NODE_ENV` | Platform environment, release SHA and framework mode; no manual customer content | Vercel |
| `NEXT_TELEMETRY_DISABLED` | `1` disables Next CLI telemetry | Build/CI / Director |

The runtime verifies chain and hostname using the supplied CA and `rejectUnauthorized: true`. Its production pg configuration removes URL TLS overrides. Test-site URLs are unchanged. The migration wrapper writes the CA to a private temporary file and invokes the Prisma schema engine with `sslmode=require`, `sslaccept=strict`, `sslcert=<absolute file>` (Prisma's verified equivalent); it deletes the file afterward. Its pg preflight verifies the same certificate and operator role. Never use `NODE_TLS_REJECT_UNAUTHORIZED=0`, `sslaccept=accept_invalid_certs` or disable hostname checks.

## Migration and hosted principal check

In GitHub Actions choose **Production migrations**, branch **main**, dispatch, then review the exact commit and approve the environment job. Checkout is pinned to that dispatched main SHA. Installation receives no production credentials; only the migration step receives them. The step first verifies the operator over TLS and then runs `npm run db:migrate` (`prisma migrate deploy`). No seed, restore or deployment happens. Concurrent migration jobs queue; they are not cancelled mid-migration. A failure reports a fixed failure code without connection details. Inspect the database migration ledger privately to diagnose; do not weaken grants or TLS. There is no migration during build/startup.

Before onboarding, the Director must record that the **actual hosted session-pooler operator** ran the first migration and can execute the session-check function under forced RLS. Using each restricted login, verify application Auth-table access and ALTER/DROP are refused, `SET row_security=off` does not bypass policies, and each runtime factory refuses the operator. Perform the no-invitation Google and email-code flows: both reach no company. Confirm preview sign-in and demo cookies cannot open production. Seed preflight must refuse `TENANT_PRIVATE` even on an empty database; never dispatch a seed against production to test it.

## Error reporting

The server Next instrumentation hook reports uncaught request errors with the proxy-generated request id. Client global errors/unhandled rejections and React error boundaries send scrubbed type/stack coordinates to `/api/error-report`, whose own request id identifies the report. The browser sends no cookies or referrer; the receiver checks same origin, limits the streamed body to 4 KiB and rebuilds the allowlist. The receiver uses the existing database counter with the restricted identity connection: at most 30 reports per source per 10 minutes and 500 overall per hour (additional daily ceilings 4,320/source and 12,000 overall). Only a domain-separated HMAC using `STRIDEBRAIN_AUTH_SECRET` is stored, never an IP; counters expire after 24 hours. On Vercel it uses only the platform-overwritten `x-vercel-forwarded-for`, canonicalizes IPv6, and ignores ordinary forwarded-IP headers. Missing/invalid source addresses and non-Vercel hosts share an unknown-source bucket. Missing salt, unavailable database or an exceeded limit returns 204 without contacting Sentry. Enable client reporting only with an identity connection and a >=32-byte auth secret; rotating that secret resets these throttle buckets. No customer IP or headers are forwarded to Sentry. Request ids supplied by the browser are overwritten by the proxy.

Allowed data: known built-in error type, a constant scrubbed message, numeric stack line/column coordinates with a strictly validated built-file path (at most 200 characters), commit SHA, environment and UUID request id. Only `/_next/static/chunks/…js` and relative `.next/server/…js` paths using the allowlisted characters survive. Query/hash-bearing paths, email addresses, traversal and arbitrary paths fall back to `application`; function names and free-form messages remain removed. Source maps are not uploaded. No SDK auto-capture, breadcrumbs, replay, source maps, prices, prompts, document text or user fields. Transport uses Sentry's documented envelope endpoint, a three-second timeout, no redirects, and EU ingestion hosts only. Transport failure does not replace the original UI recovery state.

Hosted smoke: with a synthetic browser error (for example `setTimeout(() => { throw new Error('synthetic smoke'); }, 0)` in DevTools), confirm a Sentry event and its error-report request id. For a server smoke, use a temporary local-only instrumented test or a Director-controlled scratch deployment, not a public throw-error route in production. Confirm the scrubbed payload, then record the event link privately and only the date/pass status here. Hosted delivery remains unverified until the Director records it.

## Backup, retention and restore

Supabase Pro daily backups retain seven days. The Director checks successful completion daily. Once a week, take a logical `pg_dump` outside Supabase and store it encrypted off-provider with access limited to the Director. Keep the latest verified weekly dump until its replacement is verified; do not delete the last known-good copy during a failed backup. Dumps contain private data: never upload to GitHub, CI artifacts or chat.

Use a compatible PostgreSQL client and a Director-controlled administrator connection, separate from the migration operator secret. Supply credentials through a secure local libpq service/password file (permissions 0600), never command arguments/history. Set that service to `sslmode=verify-full` and `sslrootcert` pointing to the downloaded CA. The examples below contain service names only:

```sh
pg_dump 'service=stridebrain-prod-backup' --format=custom --schema=public --file=weekly.dump
pg_restore --list weekly.dump
```

Check exit status, encrypt the dump using the Director's secured storage facility, record its timestamp/checksum privately, and remove plaintext after verification. The dump includes public business/auth tables and `_prisma_migrations`; hosted Supabase system schemas are managed by Supabase. File storage is out of scope; future artwork storage needs its own backup policy.

Before the first company, restore once to a **new scratch project** in Tokyo with no production domain, mail or AI enabled. Record start time. Run the role setup there, configure scratch-only credentials, then restore the dump using a scratch administrator service. Do not run migrations first against the empty restore target because the dump includes the schema:

```sh
pg_restore --dbname='service=stridebrain-scratch-restore' --clean --if-exists --exit-on-error weekly.dump
```

The dump retains application ownership and ACLs. Use `--clean --if-exists` only on the new, verified scratch service: it removes objects in the restore target. The scratch administrator must be allowed to restore ownership to the already-created `stridebrain_operator`; never use `--no-owner` or `--no-acl` and then assume runtime grants survived. Run the idempotent setup script again after restore to enforce API/default-privilege revocations. Verify table counts, latest quote totals, immutable issued snapshots, migration ledger, RLS/denial checks, and sign-in; disable outbound email/model calls. A restored database is **not ready for runtime use** until these grants and denial checks pass. Record duration and outcome, then delete the scratch project through the Director's dashboard when evidence is retained. Alternatively use Supabase's supported restore-to-project flow and verify the same roles/grants. Never restore over production as a rehearsal.

## Credential rotation

Before the first company, rotate each production credential once. The Director records dates below, never values. Coordinate a brief maintenance window for single-password PostgreSQL roles. Verify the new credential before revoking the old provider credential wherever overlapping keys are supported.

- **Database app/identity:** change each password in the secure database administration session; update only the matching Vercel variable; redeploy/restart pools; verify sign-in/read/write and cross-firm denial. Keep group membership and grants unchanged.
- **Migration operator:** change its password; replace only the GitHub production environment secret; approve a no-pending-migrations run; never copy it to Vercel.
- **Bootstrap/backup administration credential:** rotate through Supabase, update only the Director's secure backup service file, and verify a backup. No copy in GitHub or Vercel runtime.
- **Auth secret:** generate a fresh independent random value, update Vercel and redeploy. Existing sessions may be invalidated; verify a new sign-in.
- **Quote draft/issue keys:** rotate each separately, update Vercel and redeploy. In-flight prepared drafts/issues must be prepared again; saved quotes and immutable issued documents are not rewritten.
- **Resend:** create replacement restricted sending key, update Vercel, send a synthetic sign-in smoke, revoke old key.
- **Google:** create/rotate the production client secret in the Google project, update Vercel, verify callback and a no-invitation sign-in, then revoke old secret.
- **Sentry:** replace/rotate the client key/DSN in Sentry, update Vercel, send scrubbed synthetic smoke, disable old key. No provider API token is needed by this integration.

| Credential | Rotation date | Director verification |
| --- | --- | --- |
| App login | Waiting | Waiting |
| Identity login | Waiting | Waiting |
| Migration operator | Waiting | Waiting |
| Bootstrap/backup administrator | Waiting | Waiting |
| Auth secret | Waiting | Waiting |
| Quote draft key | Waiting | Waiting |
| Quote issue key | Waiting | Waiting |
| Resend | Waiting | Waiting |
| Google OAuth secret | Waiting | Waiting |
| Sentry DSN | Waiting | Waiting |

## Region and speed acceptance

Director confirms Supabase Tokyo and Vercel hnd1. Use the same device/network, signed-in role, data size and cold/warm protocol as #82/#95. Record browser wall time and server timing separately; do not add overlapping phase spans. Temporarily enable request timing only for the measurements and turn it off afterwards. Local timings are not production results.

| Flow | Test-site measurement (commit/date) | Production median / p95 (commit/date) |
| --- | --- | --- |
| Home | Director to attach #82/#95 baseline | Waiting |
| Job list | Director to attach #82/#95 baseline | Waiting |
| Open dialog | Director to attach #82/#95 baseline | Waiting |
| Ping floor (`/api/_diagnostics/ping`) | Director to attach #95 baseline | Waiting |

## Repository visibility decision

No visibility or billing changes made. Checked 8 December 2026: standard GitHub-hosted runners are free for public repositories; private-repository usage draws from the account's included compute and storage allowances, then is billed. Check the account's actual plan/budget before estimating costs. [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

GitHub Free personal accounts cannot use private-repository environment secrets. More critically, **Free, Pro and Team required environment reviewers are public-repository-only**. Simply upgrading a personal account to Pro does not preserve this production approval gate after making the repository private. [GitHub environment restrictions](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments).

Options: keep this repository public with no private data/secrets and retain the current approval gate; or move to a private repository with a plan/organization supporting required reviewers, confirming its costs and gate before changing visibility. A separate public deployment repository would be a new trust boundary and needs its own review, not an implicit workaround. Recommendation for this issue: leave visibility unchanged until the Director chooses a supported private arrangement. A secret-history scan reduces risk but cannot prove that arbitrary files never contained customer content; see SB-100 verification for exact coverage and limitations.

## Hosted acceptance ledger

| Check | Date / duration / evidence |
| --- | --- |
| Separate Tokyo projects, domain and HTTPS | Waiting for Product Director |
| Required reviewer blocks migration until approval | Waiting for Product Director |
| Operator through hosted pooler and restricted-role denials | Waiting for Product Director |
| Wrong-certificate refusal on actual endpoint | Waiting for Product Director |
| Uninvited Google/email has no company; demo/preview refused | Waiting for Product Director |
| Scrubbed client and server error delivery | Waiting for Product Director |
| Seven-day daily backup and weekly off-provider copy | Waiting for Product Director |
| Scratch restore date, elapsed duration and denial checks | Waiting for Product Director |
| Credential rotations above | Waiting for Product Director |
| Production/test-site timing comparison | Waiting for Product Director |
| Test site and frozen demo regression | Waiting for Product Director |

No row marked “Waiting” is satisfied by local tests or a green CI result.

## Print artwork Storage (#101)

Product Director only: provision a **private** Supabase Storage bucket. Production needs Pro; raise the global Storage file-size limit to 500 MB and set the bucket limit to 500 MB. Keep the test bucket at 50 MB. Allow all MIME types. Do not add public read/write policies. Configure `STRIDEBRAIN_STORAGE_URL` (project origin), `STRIDEBRAIN_STORAGE_BUCKET`, and server-only `STRIDEBRAIN_STORAGE_KEY` in the appropriate environment; never use a NEXT_PUBLIC key. No agent provisions or seeds hosted storage.

Uploads go directly from the browser to Storage. Standard signed-upload grants expire after Supabase's fixed two hours; TUS uses the same token in `x-signature`, 6 MiB chunks and no upsert. Downloads are attachments with 600-second signed URLs. Application permission checks precede each grant. Cancellation refuses finalization; a cancelled/expired partial object is never a version. Storage administrators may remove abandoned objects only after the two-hour grant expires and after verifying no ArtworkVersion references the path. Never remove an approved or recorded object manually.

On a synthetic environment only, after the database fixture is seeded and the bucket configured, the Director runs `npm run db:seed-artwork` to upload the two tiny synthetic PDFs referenced by the fixture. The command refuses a private database. No automatic hosted workflow runs it. Existing objects must have the expected size and are never overwritten.

The starter catalogue in `src/modules/trade-templates/domain/starters.json` contains `interior-design`, `print-shop`, and `industrial-print`. Provision an industrial firm with the third starter JSON, preserving its ordered fields, disclosure policy and approval words. There is no third seed firm.
