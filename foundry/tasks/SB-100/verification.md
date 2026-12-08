# SB-100 verification — 8 December 2026

PR #102 remains draft. Built on main 0151e8d. Owner-authored decisions: Sentry EU 7506181684; NOLOGIN groups preserved with separate `_login` roles 7506287712. No provisional product decision remains.

## Built

- Idempotent, password-free production role bootstrap. Separate operator and two restricted logins; existing groups, policies and migrations remain unchanged. An empty, operator-owned `stridebrain_production` schema marker makes the seed preflight reject an empty production database even with a mistakenly synthetic shell setting. Operator alone gets database-scoped CREATE for the first schema migration, public schema creation rights and the documented CREATEROLE/BYPASSRLS shape. The bootstrap administrator can manage its default privileges. Runtime factories retain operator rejection.
- Production pg connections use the supplied Supabase CA with chain/hostname validation; URL options cannot override it. Prisma migrations use verified strict TLS and a temporary CA file, deleted after the command. Preview/test-site parsing stays unchanged.
- Manual main-only workflow, pinned to the dispatched main SHA, queued concurrency and GitHub `production` environment. Credentials belong only to the migration step after installation. It runs real `prisma migrate deploy`, never seed. Required-reviewer settings are a Director step; YAML does not itself provision that gate.
- Independent draft/issue signing keys; production refuses missing/reused keys. Existing preview/demo fallback remains until the Director sets separate keys there. Rotation invalidates preparations, not saved/issued records.
- Sentry EU server envelope transport and client/server hooks. A new allowlisted object carries built-in type, constant scrubbed message, stack coordinates, SHA, environment and UUID request id. No raw message, stack path/function name, cookies, headers, IP, form fields, prompts, prices or user data. Client receiver is origin-checked, bounded to 4 KiB and re-scrubs. Reporting defaults off; external call has a three-second timeout and no redirects. Stack-path removal limits diagnosis compared with source-mapped stacks.
- Production operations runbook: separate Tokyo resources, domain/mail/OAuth, exact variable inventory, approval/configuration order, backup retention and off-provider dump, scratch restore, rotations, timing and visibility decision records. Pending hosted work is labelled, not claimed complete.

## Local verification

Final `npm run check`: **PASS** (exit 0), Node 24 / local PostgreSQL, `VITEST_MAX_WORKERS=4`: format, lint, TypeScript, 271 Vitest files / 2,351 tests, script tests, production build, database-trip budgets, diagnostics HTTP parity and all ten request-timing budgets.

Focused tests verify the bootstrap twice (without passwords), real migration deploy, app Auth-table/ALTER/DROP/RLS-bypass denials, identity business-table denial, both factories refusing the operator, pg wrong-CA/wrong-host rejection, actual Prisma migration handshake rejecting a wrong CA, signing-key independence/rotation, preview-page denial, synthetic-seed refusal, default timing off, workflow boundaries, telemetry scrubbing and forged/oversized/foreign-origin error reports. Existing identity tests also reject a valid demo session in private mode and private/synthetic classification mismatches.

The first full local run used automatic concurrency and failed timing limits in existing suites, with follow-on errors after timeout teardown. Complete reruns use VITEST_MAX_WORKERS=4; no assertions, test timeouts, performance budgets or CI settings were weakened. The non-superuser bootstrap test then caught an invalid ADMIN re-grant; the script now grants the bootstrap administrator only the needed INHERIT/SET membership. A database-setting marker required a superuser parameter permission, so it was replaced by an operator-owned schema marker; the non-superuser bootstrap and empty-database seed refusal then passed. A forged-header fixture was corrected to valid ASCII header data. Earlier preparation failures were macOS transfer metadata artifacts in the disposable Linux container, removed before running the check. The source tree contains none of those artifacts.

React checklist: error reporting sits in a small effect-only child; no event is sent during render; existing recovery text, reset actions and layout are preserved. No visual redesign or screenshots were needed. No SDK or new package dependency was added.

## History scan and visibility

Gitleaks 8.30.1, checksum-verified official release, scanned all fetched origin heads/tags and local refs in a non-shallow checkout: 647 commits / 90.93 MB. All 3,391 matches were generic key fields within synthetic fixtures/tests/evidence: business/project/quote/claim/proposal/assignee/source identifiers, record hashes, idempotency UUIDs and file SHA checksums. No provider-credential or private-key detector finding; no confirmed live credential found. Only aggregate evidence is committed in `history-scan.json`. The implementation diff scan found no leaks.

This is not proof that arbitrary historical text, images, unavailable refs or unreachable objects contain no customer content. It does not replace the Director's pre-onboarding review. No history rewrite or visibility change performed. GitHub's current public/private reviewer-gate and compute-billing differences are linked in the runbook; moving to private on Free/Pro/Team would not preserve the required-reviewer gate.

## Not verified / Director acceptance

No hosted project/database/settings changes, deployment, migration, seed, Test site/production workflow dispatch, paid evaluation or secret handling. Actual Supabase pooler principal, production TLS endpoint, uninvited production Google/email flows, Sentry ingestion/UI, backup/restore date and duration, credential rotations, and production versus test-site timing are waiting for the Product Director. Local TLS tests use ephemeral synthetic certificates; telemetry tests use a fake transport. No claim that the production site is live or ready for customer data.

Post-push CI status will be reported in the Builder comment. The 20-minute review automation is active for this chat and stops when PR #102 closes/merges; no hosted work is authorized by it.

## Fix round 1 — owner review 7507336305

- `/api/error-report` now consumes database-backed source and global counters before accepting a report: 30/source/10 minutes and 500/hour overall. Reuses `SignInCounter` through the identity factory; no schema, migration or grant changes. Only domain-separated keyed hashes are persisted. Trusted Vercel source header only; IPv6 is canonicalized; ordinary forwarded headers cannot switch buckets. Unknown/non-Vercel addresses share a bucket. Over-limit, missing salt and database failure all suppress delivery with 204.
- Safe built paths now survive browser/server extraction and receiver revalidation: `/_next/static/chunks/…js` or relative `.next/server/…js`, strict character allowlist, maximum 200 characters. Query/hash-bearing paths, emails, traversal and all other locations become `application`. Function names and free-form messages remain removed. This supersedes the initial fixed-filename-only implementation above.
- Focused tests: 7 passed, including report 31 suppressed, second source admitted, global ceiling/window reset, concurrent source limit, IPv6 normalization, hashed-only storage, unavailable limiter, and safe/unsafe path fixtures through the receiver.
- Full `npm run check`: PASS (exit 0), 272 Vitest files / 2,355 tests, script tests, production build, database-trip budgets, diagnostics parity and all ten request-timing budgets. Four local workers, no assertions or budgets weakened. No hosted work, paid evaluation, UI change or screenshots. Hosted transport, actual Vercel header behavior and test-site regression remain for the Product Director. The review's suggested merge order remains the Director's decision; PR stays draft.
