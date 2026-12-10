# Verification — 8 December 2026

Implementation follows issue #101, additions 7506161611 / 7506714761 and owner-authored answer 7508318988. Base main: 9aead11. PR #104 stays draft; hosted acceptance is waiting for the Product Director. No real files, paid evaluation, hosted deployment, migration, seed or settings changes.

## Built

- Flat immutable artwork versions, audited/idempotent writes, one approved version per order, owner-only byte removal after explicit unapproval, and production-stage approval guard. Unapproval during production retains the stage and blocks ticket/order/list with the template's words; Home offers its approval action.
- Direct private Storage uploads, TUS above 6 MiB, progress/cancel/resume, server verification before finalization, HTTPS external versions and 600-second attachment downloads. Finance/Viewer read-only; assigned PM/owner can write. Version metadata cannot be repointed, and runtime roles have no DELETE grant on either artwork table.
- Price/contact-free production ticket; phone/tablet layout and A4 print CSS. File icons avoid fetching artwork just to render the list. External versions show their host and changeability warning.
- Industrial-print starter, ordered fields/stages and template approval words; no third seed firm. Print order cleanup, delivery-address wording and current-item first quote section. Interior defaults remain unchanged.
- Two 604-byte synthetic PDFs, database fixture/verification, explicit synthetic storage-seed command and Director-only Storage runbook.

## Checks

`npm run check` passed on the final implementation in the disposable local Node 24/PostgreSQL container: formatting, design-token gate, lint, typecheck, **276 test files / 2,369 tests**, optimized Next build, database-trip budgets and request-timing/diagnostic parity. No skipped tests; no budget raised. The existing prisma.config.ts default-export lint warning remains. The focused artwork suite also passed all 13 tests.

CI for the pushed commit is reported in the Builder comment; this file records the local evidence before that push.

Local Playwright: passed with zero page errors. Owner approval dialog Escape/focus return, English at 390px with no horizontal overflow, zh-TW ticket, Viewer ticket/read-only controls, and blocked ticket. The Chromium PDF is one A4 page (594.96 × 841.92 pt); Poppler render visually inspected. This is browser-generated print output, not a physical print or hosted acceptance.

Evidence: [order](screenshots/order-zh.png), [English phone ticket](screenshots/ticket-en-390.png), [Viewer](screenshots/ticket-viewer-390.png), [blocked ticket](screenshots/ticket-blocked-390.png), [zh-TW ticket](screenshots/ticket-zh-tablet.png), [A4 render](screenshots/ticket-a4.png), [A4 PDF](screenshots/ticket-a4.pdf). Reproduce with `npx vitest run --config vitest.artwork-evidence.config.ts` against a disposable local PostgreSQL server, with Playwright Chromium installed.

Regression coverage includes incomplete/mismatched objects, idempotent completion and rejection of replay keys from another order, approval replacement audit, immutable metadata, approved-file removal refusal, unapproval in production, stage refusal/unlock, owner/assigned PM success, Finance/Viewer/unassigned PM denial, cross-firm upload/download denial, new industrial firm form/list/stages/ticket and frozen labels on finished tickets, current-item quote title, Taipei timestamps, storage HTTP contract, and upload interruption/resume/cancel callbacks, including cancellation before a grant arrives.

## Database trips

No existing budget is raised. Print Home/list adds one set-based approval query. Entering a production stage reads the current firm template (+1 read); printing adds a project row lock and approved-version lookup to serialize against unapproval. Interior overview does not load artwork. A print quote reads current `templateValues.item` once so edits, not the old project name, supply the initial section title; interior quotes add no item read. Artwork read/write/download are new flows with explicit authorization reads.

## Not verified / Director acceptance

- No hosted acceptance. The Director must configure the private bucket and server-only credentials, provision synthetic fixture bytes, then exercise the test site.
- Supabase's actual hosted HTTP/TUS transport, 40 MB upload, dropped network on a real device, 500 MB production plan/limit and signed-URL expiry on the service have not been exercised. Local HTTP contract tests and mocked TUS callback tests are not a hosted transport result.
- Supabase upload grants use its fixed two-hour lifetime; no upsert. Cancelled/expired uploads cannot finalize, but abandoned byte objects need operator cleanup after grants expire, excluding all recorded version paths. Downloads expire in ten minutes.
- Browser resume is for a dropped connection in the current page, not navigation or browser restart. External content is intentionally not locked or fetched by the server.
- The 90-second paste-to-issued-PDF target and physical printing are not measured. No paid assistant run was requested or made.

## Fix round 1 — 8 December 2026

Owner-authored review [7517088148](https://github.com/FATTY-BAMBA/StrideBrain/pull/104#issuecomment-7517088148) is implemented: new object keys contain only trusted ids and `file` plus a valid ASCII extension, while the original Chinese filename remains in metadata and the signed-download filename. Existing versions and paths are unchanged. No migration changes.

The pinned Storage SDK double-encodes the download query value; the adapter sets only that parameter once after signing. The regression verifies the decoded original Chinese name, unchanged token, and 600-second expiry.

Verified: all 19 artwork tests pass, including `山嵐咖啡海報 v2.PDF` producing an ASCII key ending `/file.PDF`; absent, non-ASCII, punctuation and overlong extensions producing `/file`; database prepare/complete/read/download preserving the original name; existing authorization and approval tests. `npm run check` passed on the final code with one worker: 276 files / 2,375 tests, optimized build, unchanged database-trip budgets and request-timing checks. The first four-worker attempt failed 21 tests under local contention: timeouts, two timing budgets, and follow-on database/state failures. The unchanged suite then passed with `VITEST_MAX_WORKERS=1`; no retry flag, timeout, assertion or budget was relaxed.

Not verified in this round: hosted Storage/upload/download transport, browser download behavior against the service, or test-site acceptance. No hosted configuration or synthetic storage seeding was performed. Prior screenshot evidence remains applicable to the unchanged screen layout; screenshots were not regenerated. No paid evaluation.

## Reviewer acceptance — 9 December 2026 (Asia/Taipei)

Owner-authored [comment 7531499731](https://github.com/FATTY-BAMBA/StrideBrain/pull/104#issuecomment-7531499731) verifies fix round 1 on `7e24540`, confirms green CI, and accepts the ASCII object keys, original filenames and download-parameter correction. No further code fix requested; the fix-round count remains one. Hosted acceptance waits for the Product Director's private test-site bucket, three Storage variables and synthetic artwork seed. This record changes documentation/state only; the accepted code and its test evidence are unchanged.

## Fix round 2 — 9 December 2026 (Asia/Taipei)

Owner-authored review [7540118940](https://github.com/FATTY-BAMBA/StrideBrain/pull/104#issuecomment-7540118940) reports a hosted `reload-seed` failure on uncategorized print quote lines. The work-category backfill now filters `q.key IS NOT NULL` after the union, covering nullable scalar keys and null array elements without inventing a category. No existing migration or hosted data changed.

Reviewed every SQL file in the canonical `db:seed` command for `UNION`/`unnest` key backfills: `firm-work-categories.sql` is the only matching writer. The adjacent `firm-job-types-and-units.sql` and `firm-client-types.sql` backfills use non-null `Project.subtype`, `QuoteItem.unit`, and `Client.clientType`; no other fixture required this change. Verification-only unions do not insert catalogue rows.

The existing full CLI used-database test now seeds, inserts a synthetic print quote with two null-category lines and a null-category section, then runs `db:seed` and `db:verify` again. It verifies that the print lines and their amounts survive unchanged, alongside its existing tenant-preservation and trigger checks. Before the fix it reproduced the exact failing row `(null, org_chengguang, null, null, null, 9999, ...)`. After the filter, both focused tests pass, including the full CLI reseed and verification (65 seconds). `npm run check` also passed with `VITEST_MAX_WORKERS=1`: 276 files / 2,375 tests, optimized build, unchanged database-trip budgets and request-timing gates. No tests skipped or limits relaxed. CI for the pushed commit is reported in the Builder comment.

Not verified: hosted reload or hosted acceptance. The reviewer reports that the Product Director has configured the test bucket and Preview variables; this is reported context, not agent verification. The Director must rerun the Test site workflow. No hosted action or paid evaluation was performed. No UI changes or new screenshots.

## Fix round 3 — 9 December 2026 (Asia/Taipei)

Owner-authored review [7542292639](https://github.com/FATTY-BAMBA/StrideBrain/pull/104#issuecomment-7542292639) requests a sweep of verification after normal app use. All 19 files in `db:verify` were reviewed. No existing migration, seed reset policy, application flow or hosted data is changed.

Changed verification fixtures:

- `verify-trade-templates.sql`: verify the seven fixed order IDs, organization, business keys and print classification; keep design-field, invented-category and finished-snapshot checks over every applicable row.
- `verify-print-artwork.sql`: verify the three seed version identities, filenames and order/version associations. A later upload, an upload to the formerly empty order or removal of the seed approval is valid. Approval metadata/removal integrity is checked across all versions.
- `verify-firm-lists.sql`: verify the named seed job-type keys and eight named relation pairs, allowing additional types/relations and deactivated types. Accept both supported area-display units rather than assuming every firm still uses m². Backfill and pricing-map integrity remains checked.
- `verify-horizon.sql`: restrict sample project/member/supplier/version/line/evidence counts and the canonical conflict/superseded observations to fixed seed identities. Financial reconciliation remains across all rows and includes the stored discount. The existing Horizon quoted-price evidence check still covers every financial line, including app-created lines; note-only rows intentionally have no financial evidence, matching the save flow.
- `verify-stage2-authorization.sql`: scope counts to the five original grant IDs, the original 29 project assignments and the two invalid fixture session IDs. Credential, tenant, constraint and denial checks remain.
- `verify-stage3-workspace.sql`: select the canonical quote/forecast version IDs rather than counting every later version for that job.
- `verify-stage5-economics.sql`: select the canonical stale offer ID.
- `verify-job-neutral-findings.sql`: enumerate the seven Riverside evidence IDs instead of matching an unbounded prefix.

The other eleven files need no change: `verify-relations`, `verify-stage4-comparison`, `verify-stage6-comparison-persistence`, `verify-stage8-internal-review`, `verify-jobs`, `verify-quote-draft`, `verify-quote-issue`, `verify-assistant`, `verify-quote-document`, `verify-price-list`, and `verify-firm-client-types`. Their checks are already keyed fixture facts, schema checks or row-wise integrity checks. In particular, immutability/constraint/tenant/evidence lineage checks remain active.

The real-CLI regression now runs seed and verify, makes synthetic normal-use changes, verifies the changed database before resetting Horizon, then seeds and verifies again. It covers a new print order; a third artwork version on order 1; an upload to formerly empty order 3; removing version 2's approval; new and deactivated job types in both firms; an extra type relation; a new Horizon job; choosing 坪; and a print quote with two uncategorized lines and their financial evidence. It checks preservation of Chengguang records, settings and amounts. Counterexamples confirm rejection of design fields on an added print order, an invented print category, a missing seed artwork version and incorrect quote totals; a legitimate discount remains valid.

Verified: the complete reload regression and counterexamples passed in 117 seconds. `npm run check` passed with `VITEST_MAX_WORKERS=1`: **276 files / 2,375 tests**, format/design/lint/type checks, optimized build, unchanged database-trip budgets, and all ten request-timing budgets plus diagnostic parity. No skipped tests or relaxed limits. The existing `prisma.config.ts` lint warning remains. CI is reported in the Builder comment after push.

Not verified: hosted reload, real storage transport or hosted acceptance. No hosted database, storage, deployment or setting was touched; no Test site workflow or paid evaluation. No UI change, so existing screenshots remain applicable. This is the third and final authorized fix round; further code work needs the Product Director's additional authorization.


CI follow-up within round 3: [run 48247065071](https://github.com/FATTY-BAMBA/StrideBrain/actions/runs/48247065071) passed migration deployment and both base seed/verify passes, but the expanded test exceeded its unchanged 180-second limit (2,374 other tests passed). The two intermediate verification passes now execute the exact canonical `db:verify` SQL through the existing test connection, using `fixturePaths`; both real `npm run db:seed` calls and the final real `npm run db:verify` remain. This removes 38 unnecessary Prisma CLI startups without dropping any SQL assertion or raising a timeout. Final `npm run check` recheck passed: 276 files / 2,375 tests, optimized build, unchanged trip and timing budgets. The complete regression now takes 68 seconds locally; the 180-second test limit and every assertion remain unchanged.

## Fix round 4 — 10 December 2026 (Asia/Taipei)

The Product Director explicitly authorizes this additional round in owner-authored [review 7569970193](https://github.com/FATTY-BAMBA/StrideBrain/pull/104#issuecomment-7569970193). No further round is authorized by this exception.

Storage failures now produce one allowlisted `ARTWORK_STORAGE_FAILURE` event, shared with the existing scrubbed error-reporting transport: fixed failure code, upload/download/info/remove operation, HTTP status, recognized provider code and UUID request id. Provider messages, raw error stacks, credentials, URLs, paths, filenames, organization and person data are not copied. The adapter reports the failure; the action catches the typed error without logging it twice, and catches unexpected storage-operation failures with the same scrubbed format. Missing/malformed Storage configuration is distinguished from provider failure. A missing object on an info lookup remains a normal null result.

Configuration is checked on the server. Only its boolean result reaches the artwork panel. Missing/malformed URL, key or bucket shows 「檔案儲存尚未設定」 / “File storage is not configured yet.” and disables the file input before interaction. This is a syntax/presence check, not a live credentials/bucket probe; a syntactically valid but rejected credential is recorded by the operation's provider diagnostic.

### Real Storage reproduction

A disposable **local** Supabase CLI 3.5.0 stack ran Storage API `v1.103.0` behind Kong, using a newly created private bucket containing synthetic bytes only. `tests/artwork/storage.local.ts` invokes the production `SupabaseArtworkStorage`, pinned `@supabase/storage-js` 2.120.0 and its production fetch wrapper (10-second timeout, redirects rejected). It refuses any non-loopback/non-HTTP endpoint.

The original adapter reproduced a TUS failure: `/storage/v1/upload/resumable` with `x-signature` returned AccessDenied / Invalid Compact JWS. The Storage server's signed-upload route is `/storage/v1/upload/resumable/sign`. The adapter now returns that route; no session token, service credential or upsert permission is sent to the browser.

Verified against the real endpoint on Node 24.18.1, separately with its local legacy service-role JWT and modern secret key:

- `createSignedUploadUrl`, a direct signed PUT of a synthetic PDF, and `info` with exact size;
- `createSignedUrl`, download with Chinese filename, and byte-for-byte contents;
- anonymous public access to the private object is refused;
- a 7 MiB TUS upload in 6 MiB chunks using the signed grant, followed by exact metadata lookup;
- `remove` for both objects and subsequent `info` returning null; disposable bucket cleanup.

Reproduce after starting a disposable local Supabase stack: set `STRIDEBRAIN_STORAGE_URL` to its loopback API, `STRIDEBRAIN_STORAGE_KEY` to its local service credential, then use Node 24 to run `npx vitest run --config vitest.storage-local.config.ts`. The test creates/removes its own random private bucket. Never supply a hosted endpoint or credential. This opt-in integration test is separate from the default suite because it needs the local Storage services.

**Important remaining limit:** the reported hosted 593 KB signing/upload and seeded-download failures did not reproduce locally: those operations succeeded even before the TUS fix. The TUS defect does not explain a 593 KB upload. The hosted root cause therefore remains unconfirmed; after the Director redeploys, the configuration notice and scrubbed operation event should identify the failing boundary. No claim of hosted repair or acceptance is made.

### Local checks and evidence

Focused regressions: 18 tests passed, including all four operation failure events, no secret/customer payload in either logging channel, action/adapter deduplication, malformed configuration and disabled upload in both languages. Local Playwright passed owner/Viewer access, both notices and disabled inputs, modal keyboard behavior, phone ticket, and zero page errors. New screenshots were visually inspected: [zh-TW notice](screenshots/order-storage-unconfigured-zh.png) and [English notice](screenshots/order-storage-unconfigured-en.png).

The first full check reached 2,387 passing tests but could not import the workspace-locale suite after the new server-only dependency. That server-component unit test now supplies the server-only shim and a configuration boundary mock; its existing locale/identity assertions pass unchanged. A stale rerun was stopped; the clean final `npm run check` passed with `VITEST_MAX_WORKERS=1`: **277 files / 2,388 tests**, optimized build, unchanged database-trip budgets, all ten request-timing budgets and diagnostic parity. No test assertion or limit was relaxed. The existing `prisma.config.ts` lint warning remains. CI for the new commit is reported separately on the PR.

Not verified: hosted upload/download or error delivery to Sentry, hosted signed-URL expiry, 40 MB upload, real-device network interruption, production 500 MB uploads, physical printing or the 90-second target. No hosted deployment, variables, database or Storage was changed; no Test site workflow or paid evaluation. Existing migrations and fixture bytes are unchanged. The Director can redeploy with `data=keep` and repeat acceptance. PR remains draft.


## Hosted acceptance — 10 December 2026 (Asia/Taipei)

Repository-owner-authored [Reviewer comment 7573308040](https://github.com/FATTY-BAMBA/StrideBrain/pull/104#issuecomment-7573308040) reports **hosted acceptance passed on `3158359`**, with no open review blockers. This section records the Director/reviewer evidence; the agent did not operate the hosted site. [CI 48440299336](https://github.com/FATTY-BAMBA/StrideBrain/actions/runs/48440299336) independently shows success on that code commit.

The configuration self-check showed the missing/invalid configuration notice on the test site. Re-entering the three Preview values cleanly cleared it. The reviewer attributes the earlier small-upload/download failure to invalid configuration (a hidden key character is a hypothesis, not an established exact cause), rather than the application code. The Director's retest passed seeded-v2 signed download (200, 604 PDF bytes), the 593 KB PDF upload (607,249 bytes), and a **40 MiB TUS upload** (41,943,040 bytes, about 20 seconds, visible progress and matching object metadata).

Reported passes also include the seven-order list and print fields, single-version approval moving from v2 to v3, the price/contact-free production ticket, 390 px layout without overflow, ticket-only 190 mm print CSS, the no-approved-file production guard, and the mutable-external-link warning. The assigned PM sees only assigned active orders; directly opening an unassigned order is refused.

Acceptance limitation: the picker calls 吳志豪 “staff,” but the fixture membership is `PROJECT_MANAGER_ESTIMATOR` assigned to every seeded order. His approval on an assigned order is correct. Hosted action-level denial for an unassigned/non-PM member was therefore **not** demonstrated; that claim remains covered by automated denial tests only. The reviewer explicitly treats the label/acceptance-wording discrepancy as non-blocking.

Remaining non-blocking notes: the fixed seeded approval date precedes the `now()` upload timestamp; the picker role label needs a future correction or a genuinely unassigned persona; hosted Sentry failure delivery was not exercised. The print dialog/physical print was not opened, and production 500 MB, real-device interruption, service expiry and the 90-second target remain unverified. No follow-up code is included here.

This update changes only verification/state records. No new fix round, application or fixture change, hosted work, paid evaluation or test rerun. The full local check on the unchanged implementation remains 277 files / 2,388 tests passed. PR stays draft: the Product Director decides Ready for review and merge.
