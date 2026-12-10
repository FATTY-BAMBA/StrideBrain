# Verification — SB-105 part 4a

## Scope and decision

Implements only company creation, on `build/sb-105-company-create`, draft PR #108. Approved owner clarification [7577765088](https://github.com/FATTY-BAMBA/StrideBrain/issues/105#issuecomment-7577765088) fixes the defaults and invitation representation. No provisional decisions. Part 4b remains outstanding; neither #105 nor #42 is closed.

## Built

- Interactive `npm run company:create`, using Node 24 and libpq/psql 16+. Private external 0600 service/password files, verify-full CA/hostname checks, exact operator and production-marker checks. No credential/private input arguments. Hidden email input, confirmation, fixed reason codes and no telemetry/mail imports.
- One transaction creates a private organization, exact template/default lists, Person + invited owner membership, and an email-free audit event identifying the authenticated database operator and time. No migration, hosted workflow, grant, website privilege, sample business record or fixture import.
- Explicit defaults beside the templates support interior-design, print-shop and industrial-print. No automatic invitation email; the Director tells the owner, then normal verified sign-in and staff invitation apply.
- PRODUCTION.md documents setup, refusals, defaults, recovery by business key and Director acceptance.

## Initial implementation verified locally (10 December 2026, Asia/Taipei)

- Focused suite: 2 files, 7 tests passed, including real psql extended-protocol bind over a local TLS proxy with certificate verification. A disposable local PostgreSQL database receives committed migrations only, not synthetic fixture rows.
- All three templates: exact default lists/labels/active flags/maps/relations, private classification, AI off, one invited owner; no clients, jobs, quotes, prices, artwork or auth records before sign-in.
- Duplicate key, synthetic mode/target, missing marker, wrong operator privilege, bad CA and wrong hostname refused. Forced audit failure rolls back the whole company creation.
- Existing sign-in claim: unverified user cannot claim; verified invited address claims the owner memberships; uninvited address is ineligible.
- Newly created industrial-print company: restricted application client reads the lists; owner creates the first job/client, saves a draft quote without a comparison, and invites a Viewer. Viewer cannot invite; another company's organization is not readable through the firm's client.
- Privacy: typed/pasted email input is not echoed; raw mode restored on completion/cancel; confirmation precedes writes; success/cancellation/errors contain no owner email; no console/network reporting. Audit payloads contain no owner email. Unsafe file permissions/options and credential/telemetry environment forwarding are refused.
- Native command startup and the repository-local `..` path regression pass. The architecture guard allows only the approved data catalogue and refuses its import from runtime readers (9 privacy/architecture tests passed).
- Initial full run exposed the catalogue scan adjustment and an orphaned local Next server; the final run uses the fixed guard and a clean server process.
- `git diff --check` passes. Full `npm run check` **passed** on the final implementation: formatting, design tokens, lint, TypeScript, **279 files / 2,396 tests**, production build, database-trip budgets and all ten request-timing budgets/spans/log-cardinality/model/after-work checks. Existing prisma.config.ts lint warning only; no lint errors. Local Node 24.18.1, psql 16.16, disposable PostgreSQL. Initial CI run 48493515047 failed the unchanged concurrent job-key test. CI [48494667991](https://github.com/FATTY-BAMBA/StrideBrain/actions/runs/48494667991) on bc616c5 then passed, verified from GitHub. No test was weakened.

## Not verified / not performed

- No hosted database, deployment, migration, seed, settings or workflow changes; no paid evaluation.
- No live Supabase service connection, production Google/email-code delivery, Sentry ingestion, or browser hosted acceptance. Local tests cover their existing invitation representation/claim and show the operator has no reporting integration; they do not substitute for those live checks.
- No new UI, hence no UI screenshots. Native terminal input is tested through a TTY-compatible stream; the Director still checks the actual local terminal/credential setup.
- Hosted acceptance is waiting for the Product Director after merge: create a test company, sign in, verify empty firm/template, create a synthetic job and quote, invite staff, and check uninvited denial. PR stays draft pending review/Director acceptance.
- Real customer data remains blocked by the issue's part 4b requirement. Quotas, export/removal and security review are not part of this PR.

## Fix round 1 — owner review 7579181164

- Closed set of nine safe refusal codes with one-line Director guidance in PRODUCTION.md. No raw diagnostics are printed: psql uses SQLSTATE verbosity, target and timeout codes are mapped, connection exits are classified, and a used business key produces a fixed no-write result. Unexpected errors remain REFUSED_UNKNOWN.
- Non-email fields (Chinese/English names, business key, template, owner name and CREATE) echo with bounded Unicode/backspace handling. Both email prompts stay hidden; exact mismatch returns REFUSED_INPUT before summary, confirmation or any write.
- Focused verification: 2 files / 10 tests pass. Covers every code's email-free output, native command entry, visible Chinese typing and hidden email/backspace, mismatch with zero writes, real psql target/duplicate/lock-timeout/connection refusals, rollback and all earlier template/first-use tests.
- Full `npm run check` **passed** on the final round-1 code: formatting, design checks, lint (existing prisma.config.ts warning only), TypeScript, **279 files / 2,399 tests**, production build, database-trip budgets and all ten request-timing budgets/spans/log-cardinality/model/after-work checks. CI for this new commit is pending.
- No hosted work or paid evaluation. The reviewer proposes an internal production test company for Director acceptance; this proposal is not treated as authorization to create one. No local terminal with real credentials, live mail or hosted acceptance is claimed.
