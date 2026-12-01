# Verification — fix round 3, items 1 and 2

Owner-authored [Reviewer comment 7328570826](https://github.com/FATTY-BAMBA/StrideBrain/pull/89#issuecomment-7328570826), reviewed against a6af45a. This round changes only the requested context/account separation and real-target port sweep, with their tests, fixture and documentation.

- Runtime-context resolution loads identity and firm lists only. The lists use their own read unit; a failure preserves identity without retrying. Only the layout calls the account loader, which uses a separate read unit. Removed LoadWorkspaceContext and its retry path. ReadUnitPort and Home/job grouping are unchanged.
- Added second-firm quote receipt, versioned review proposal, action and review receipt, with the matching audit and lineage records. Also added evidence, conflict and economics targets previously named by the sweep but absent from the fixture. Canonical fixture repetition and existing lineage checks remain enabled.
- Every ID-based port/tool comparison now first queries the owner connection for the target table/key under org_northern and requires exactly one row. Undeclared or missing targets fail before the denial comparison. Nested evidence/conflict/economics references are checked too; list checks assert the foreign firm/job/client exist before reading. This supersedes the prior report's absent-key limitation for this sweep.
- Added resolver tests for no account reads on action/route context resolution, no catalog retries, a separate account unit and account-failure isolation. The obsolete shared-shell test was replaced, not relaxed.

Focused verification: 3 files / 7 tests passed, including canonical seed/verify twice on the disposable database template. **`npm run check` passed: 241 files, 2,206 tests, zero skipped**, plus format/design checks, lint, typecheck and production build. The existing prisma.config.ts lint warning remains (zero errors). The first full run exposed the reset test’s old zero-review expectation; it now verifies that exactly the seeded Northern action/proposal/receipt remain after Horizon runtime records are removed. The final full run passed. No migration or grant changes. No new timing run: the accepted final timing table below is retained as instructed.

Not verified this round: hosted pooler, hosted logins, Google/code sign-in, security advisor/API and Product Director acceptance. No paid evaluation, hosted work or visual changes; prior screenshots remain applicable. PR stays draft. Issue defaults, approved session function and accepted timing remain provisional awaiting Product Director confirmation.

---

# Previous delivery verification (superseded where noted above)

Continuation authorized by [owner comment 7324041658](https://github.com/FATTY-BAMBA/StrideBrain/pull/89#issuecomment-7324041658), not another fix round. The timing stop is lifted. This section supersedes the historical stopped/incomplete reports below. No security gate tripped in the completed local checks. No paid evaluation, external model request, hosted deployment, migration, seed or settings change was made.

## What changed in the remaining delivery steps

- Data mode is validated at startup: private requires production plus real sign-in; production requires private. Identity choices and selected memberships must match the environment classification. Sample-person sessions cannot open private firms. The shell renders the sample notice only for synthetic sessions.
- Seed/reset/evaluation entry points refuse private mode, any private firm, or an operator connection unable to inspect all firms. Every canonical seed SQL also locks Organization and refuses a private firm. The Test site workflow has the same preflight before migration/reload; it was edited, never dispatched.
- Saved comparison and economics reads check all referenced past jobs against current access and the saved commercial scope. Home consumes those readers without rerunning ranking or economics. Existing synthetic/approved historical-library policy is preserved; private history still requires the existing role/assignment permission.
- Added a forward migration removing PUBLIC function execution inherited by API roles, including future functions. Runtime execution of the six existing functions is explicitly preserved. Earlier migration files are unchanged.
- Added catalogue-derived foreign insert/update checks, repository/tool/action/HTTP isolation coverage, real-session confirmation ordering, and an actual offline `prisma migrate deploy` check under a local non-superuser migration principal with a Supabase-shaped privilege set. Updated architecture, operator and test instructions.
- `SignInCounter` remains on the identity connection for both invitation and sign-in limits. The business connection gets no sign-in-table access. The operator login-creation SQL remains a separate manual step with private password prompts.

## Verified

- **`npm run check` passed: 240 files, 2,203 tests, zero skipped**, plus format/design checks, lint, typecheck and production build. Node 24.22.3, disposable local PostgreSQL, two Vitest workers. Existing prisma.config.ts lint warning remains; zero lint errors. Runtime services and HTTP application use separate restricted logins; fixture/migration setup uses the local operator.
- After that run, stronger assertions for a selected wrong-classification membership and unchanged saved-library assignment grants passed separately (2 and 12 tests). No production implementation changed after the full check.
- All 46 firm tables reject foreign inserts and own-row changes to a foreign firm; existing foreign rows cannot be updated. This catalogue-derived RLS-only test uses a guarded disposable worker and unconditional rollback. Business CHECK constraints/triggers are temporarily disabled inside that rollback-only transaction to isolate RLS; ordinary feature tests retain them. Existing catalogue reads, empty-setting denial, unsafe DDL/role denial, unfiltered queries and concurrent firm-setting isolation remain passing.
- New port/tool checks cover workspace, comparisons, evidence, clients, site addresses, Home, people, price suggestions, account/catalog lists, and quote/review transaction reads. Valid server-action inputs for foreign stage, quote and client targets return the same unavailable result as missing targets. Existing feature tests retain role and cross-firm write denials. The matrix is not a generated exhaustive enumeration of every low-level port method; some receipt/evidence/review-key negative cases use absent keys, while its project/client/quote/comparison targets are actual second-firm records.
- Owner/Viewer HTTP screen sweep passes in both languages with no second-firm values; foreign/missing job tabs and client pages have matching not-found responses. Quote PDF, quote-comparison GET/POST and price-suggestion API responses match missing ids. Local browser screenshots cover owner English at 1440px, Viewer zh-TW at 390px, and an owner foreign-job refusal. Browser foreign/missing pages both return 404 with identical visible text (local medians 21.33/20.29 ms); API tests compare response bodies directly.
- Real confirmation locks the session/user/link after SOURCE_LOCKS: a concurrent identity deletion waits until confirmation commits; a later confirmation is refused and writes nothing. Existing grants were not widened.
- Actual cached, offline Prisma migrate deploy passes as a local non-superuser migration principal. All public tables including migration metadata have forced RLS. Simulated anon/authenticated roles have no table/function privileges, including newly created probes; direct reads are refused. This exposed inherited PUBLIC function execution, now removed by the forward migration.
- Actual production-server startup refuses production+synthetic and preview+private. Private shell notice behavior is covered by component rendering; all canonical seed SQL refuses a private firm. Evaluation guards run before provider construction. The ordinary suite's deterministic assistant checks made no paid calls.

## Final timing table

Same Mac, same retained disposable database, clean production builds of main ec2dfb5 and the completed implementation. Five warm-ups plus 20 samples per flow, no concurrent build/test work. Median averages the two middle samples; p95 is nearest-rank 19/20. Pages measure loopback response completion. Assistant uses a scripted intercepted provider and measures the Home action; no provider latency is included. Main uses its original owner connection; completed code uses the two restricted runtime connections. Session/usage rows accumulate. Trips include transaction setup/control and identity reads.

| Flow | Main median ms | Completed median ms | Main p95 ms | Completed p95 ms | Main trips | Completed trips |
|---|---:|---:|---:|---:|---:|---:|
| Home | 39.19 | 47.41 | 45.04 | 51.79 | 51 | 64 |
| Projects | 13.31 | 19.48 | 15.44 | 39.30 | 18 | 24 |
| Job | 25.84 | 43.45 | 30.78 | 46.72 | 58 | 83 |
| Quote | 31.75 | 39.34 | 35.22 | 42.07 | 74 | 85 |
| People | 12.13 | 18.65 | 14.71 | 20.15 | 21 | 27 |
| Assistant turn (scripted provider, no external request) | 93.25 | 127.33 | 107.67 | 135.29 | 92–93 | 173–176 |

[Main raw samples and deduplicated transaction traces](evidence/completion/timing-main.json) · [Completed samples and traces](evidence/completion/timing-completed.json). Each distinct trace includes its sample count; SQL parameters and connection settings are omitted. Earlier measurements remain below for history, not additional final gates.

## Local screenshots

![Owner English projects, 1440px](evidence/completion/owner-en-projects-1440.png)
![Viewer zh-TW projects, 390px](evidence/completion/viewer-zh-TW-projects-390.png)
![Foreign job refusal, owner zh-TW](evidence/completion/owner-zh-TW-foreign-refusal-1440.png)

[Browser checks](evidence/completion/browser.json) · [Startup checks](evidence/completion/startup.json).

## Not verified / awaiting Product Director

- **Hosted acceptance remains waiting for the Product Director; keep PR #89 draft.** Actual Supabase transaction-pooler custom-login behavior, hosted migration-owner privileges, security advisor/PostgREST with a public key, Google/code sign-in and hosted owner/manager/Viewer flows were not exercised. The local Supabase-shaped check is not a hosted substitute.
- No production/private customer environment was created or tested; private-mode checks use synthetic local fixtures. No real data was sent to a model. No paid evaluation was run or needed for this database boundary work.
- Issue defaults, the approved session function and remaining timing cost are provisional, awaiting Product Director confirmation before merge. Per comment 7324041658, the shared shell/account loader is intentionally retained for final review; no further timing optimization was attempted.
- SOURCE_LOCKS still uses table-wide SHARE locks and can block another firm's writes. Follow-up remains necessary before a second real firm.
- The manual operator login-creation script was reviewed but not executed against a hosted project. Credentials are never committed or included in evidence.

---

# Earlier delivery reports (historical)

Base: ec2dfb5010cbaf92c09639fe9949406bfcd826ea. Read issue #87 and verified the
actual repository-owner authorship of comments 7317164293 and 7318224012.
Schema recount: 53 application tables, 46 with organizationId; Organization,
five Auth tables and SignInCounter have none. Prisma's migration table is additional.

Provisional, awaiting Product Director confirmation: issue defaults (two logins,
operation-local transactions, row-level security, environment-selected firms) and
the narrowly scoped SECURITY DEFINER session check from comment 7318224012.

Known limit retained as instructed: SOURCE_LOCKS uses table-wide SHARE locks, so
one firm's internal review can block other firms' writes. Separate follow-up is
needed before a second real firm.

Delivery remains incomplete. See the completed checks and explicit pending coverage below.
No paid evaluation or hosted changes. PR must remain draft for Product Director testing.

## Delivery step 1

Extended the existing Northern synthetic firm with a second job, quotes, quote items
and a saved comparison generated through the deterministic comparison use case.
The catalogue regression fails on all 53 application tables before RLS is introduced;
the second-firm fixture test passes. The SQL-only test template has no Prisma migration
metadata table; the real migrate-deploy CI database includes it.


## Delivery step 2 and stop condition

Built the group-role/RLS migration, separate runtime clients, explicit trusted-context composition roots and the boolean row-locking session function. All 53 application tables have forced RLS; the migration also covers the Prisma metadata table when present. The business role has ordinary CRUD only; no Auth-table grant, TRUNCATE or MAINTAIN was added. SignInCounter uses the identity role for sign-in and invitation limits. Audit inserts on the identity connection use createMany to avoid requiring SELECT/RETURNING rights.

The function is owned by the migration principal. Locally that principal is a superuser and can read the three tables under FORCE RLS. A test changes ownership to a principal without the required access and proves false (fail closed), then restores ownership. Actual hosted owner/pooler behavior is unverified. SOURCE_LOCKS is unchanged.

The production client guard rejects privileged/mixed runtime logins. Test fixture setup keeps an owner connection; actual production composition roots and the HTTP child use separate restricted app/identity logins. Existing internal-review assertions are retained; its audit-count helper now scopes the reset count to Horizon because the second firm has its own saved-comparison audit. Older populated-upgrade tests install the independent isolation/identity prerequisites before calling today's services. Better Auth's schema metadata inspection is preserved by the identity wrapper.

### Verified locally

- Initial catalogue test failed before the barrier; second-firm fixture passed.
- Unfiltered delegate, raw SQL, callback and batch queries carry the firm; 40 interleaved transactions remain isolated.
- Catalogue-derived reads cover all 46 firm tables, with no foreign rows and no rows without a firm. Schema changes, trigger disable, owner role escalation and reads with row_security=off are refused.
- Function truth cases, app Auth-table denial, identity/ordinary PUBLIC-only caller execution denial, later-delete blocking, unchanged SOURCE_LOCKS with existing grants, fail-closed owner and executable-definer catalogue negative control pass.
- `npm run check`: **231 files, 2,180 tests passed, zero skipped**, plus format, design-token, lint, typecheck and production build. Existing unrelated prisma.config.ts lint warning remains; zero lint errors. Node 24.22.3, local PostgreSQL, VITEST_MAX_WORKERS=2. No assertion, retry or timeout was weakened.
- Local production server starts with sign-in mode both, the two restricted connections and Better Auth schema inspection. Full HTTP tests include owner/Viewer and missing/foreign-job routes in both languages.

### Timing: STOP required by issue item 7

Measured on the same Mac and the same retained disposable local database. Before is main ec2dfb5; after is this partial step-2 implementation. Both use production Next builds, the same routes, actor, scripted provider and measurement script. No concurrent check/build ran during the after samples. Each flow has five warm-ups and 20 measured samples. Median is the mean of the two middle samples; p95 is nearest-rank sample 19 of 20. Raw samples are in evidence/timing-before.json and timing-after.json. The before median was calculated from those same recorded raw samples using this definition.

Pages measure loopback HTTP response completion. Assistant measures the Home server-action response with Playwright, a deterministic intercepted provider and no external request. It excludes paid-provider latency. The retained database received the new migration and two restricted logins; no replacement fixture database was used. Local session rows and usage records accumulate during these synthetic runs.

| Flow | Before median ms | After median ms | Change | Before p95 ms | After p95 ms |
|---|---:|---:|---:|---:|---:|
| Home | 38.72 | 52.25 | +34.9% | 45.50 | 62.61 |
| Projects | 14.17 | 21.20 | +49.6% | 16.72 | 23.64 |
| Job | 25.92 | 40.11 | +54.7% | 27.99 | 46.96 |
| Quote | 31.89 | 36.56 | +14.6% | 34.88 | 57.06 |
| People | 11.64 | 17.45 | +49.9% | 13.79 | 20.58 |
| Assistant turn (scripted provider, no external request) | 94.52 | 124.75 | +32.0% | 101.99 | 132.30 |

Home, Projects, Job and People exceed the 20% page-median limit. Implementation stopped here, before data-mode and saved-result steps. The transaction wrapper adds database round trips, but the measurements do not isolate the contribution of each component. No attempt was made to weaken the gate or optimize past this required stop without a decision.

### Not completed or verified

- TENANT_PRIVATE environment/classification gates, seed/reload/evaluation protection, shell notice and saved-comparison access tightening: **not implemented yet**.
- Complete item-6 foreign insert/update coverage for all tables, every port and request parity, the full screen/search/suggestion sweep: **not complete**.
- Real internal-review confirmation ordering through the existing checkpoints using the restricted identity deletion (the direct function transaction ordering passes); explicit anon/authenticated execution checks on a Supabase-shaped local setup: **not complete**.
- Actual prisma migrate-deploy path/metadata table in this turn, operator psql login script, real provider sign-in, hosted pooler, Supabase API/security checks, and hosted acceptance: **not verified**.
- CI for the newly pushed implementation: pending at report time.

Draft PR #89 is not ready for hosted acceptance or merge. Provisional decisions remain awaiting the Product Director. No paid evaluation and no hosted changes. Stopping and reporting under the issue's mandatory timing rule.


## Fix round 1 — reviewer 7319689323

Verified comment ownership (`FATTY-BAMBA`) and read the issue again. The revised timing rule is provisional, awaiting the Product Director before merge. **Stopped again at that gate; the remaining delivery sequence is not implemented.**

### Review changes

1. Added read-only units with the transaction-local firm and read-only setting in the same first SQL statement, retaining default Prisma transaction timeouts. Units reject nested transactions and firm mismatches, and database errors fail the whole unit even when a loader catches them. The Gemini generation/draft and Resend ports reject a call from a unit before network activity. Pure nested loaders reuse the current unit without starting a transaction. Unit tests cover the same transaction id, refused writes, nested units/transactions, swallowed database errors and provider/mail refusal.

   Applied units to firm-list reads during runtime resolution, workspace account, project lists, the pure job workspace read, People, pure Home repository loaders and saved findings, and pure assistant tool/subject/access-check loaders. The job page loads internal-review actions after its pure unit ends. The assistant's overview-only workspace loader does not request internal-review actions because that tool does not expose them.

   **Kept outside units:** the existing explicit transactions for Quote draft and Quote issue reads (the Quote page's two loaders), quoted-history reads, price-list reads, Home closed-job economics, and internal-review actions/availability/confirmation. Consequently the assistant's quote-status, category-price-range, item-price, awaiting-client and closed-job tools retain those explicit-transaction paths rather than wrapping them in a unit. All writes, auditing, model generation and mail stay outside units. No request-wide or assistant-turn-wide transaction was added.

2. Forward migration narrows identity grants: Organization/Person/grants/assignments SELECT only; Membership SELECT and UPDATE only on invitationStatus/joinedAt/updatedAt; IdentityLink SELECT/INSERT without UPDATE or DELETE; DemoSession SELECT/INSERT/UPDATE. Auth tables, counter and insert-only audit retain their intended actions. The real identity adapter's invitation acceptance, existing-link empty upsert, firm selection and context resolution pass using the actual restricted identity login. No wider grant was needed.
3. Business Organization grants are SELECT/UPDATE only. INSERT/DELETE revoked.
4. Catalogue allowlist compares all public table/view ACL actions, explicit column ACL actions and effective function EXECUTE (including PUBLIC inheritance) against a literal expected list for both group roles. Direct destructive/role-changing statements are refused. An added or missing privilege changes the comparison.
5. Forward migration changes firm policies to scalar subqueries, preserving NULL for no firm. Existing no-firm tests pass.
6. Lazy operations now implement then/catch/finally, cache one execution and reuse it for subsequent awaits. Regression tests pass. The older test-only deferred service adapter now implements bind correctly so it does not bind a factory to a proxy rather than the eventual RuntimeContext. No evaluation oracle/case/expectation was changed.

### Checks

- `npm run check` **passes: 234 files, 2,186 tests, zero skipped**, format, design, lint, typecheck and normal Turbopack production build. Existing prisma.config.ts lint warning only; no lint error. Node 24.22.3, local PostgreSQL, VITEST_MAX_WORKERS=2.
- Free deterministic replay passes all 118 cases in each of three rounds; no provider evaluation. The initial full run caught the deferred bind problem; after correcting it, focused replay and a fresh full check pass.
- No hosted work, paid evaluation, wider grant, changed instruction text, or changed pass mark.

### Revised timing gate — failed, stop

All three versions use the same retained disposable local database and final local schema (including the forward grant/policy migration), the same machine, actor, loopback routes and production Turbopack builds. Main and f568e4f were built from clean exported commits; the new profile is the tested read-unit implementation. This isolates the code/connection-path comparison on one database; it is a new baseline series, not a replay of the earlier timing numbers. Main uses its original owner connection; both PR profiles use restricted runtime logins. No check/build ran during timing. Each flow: five warm-ups then 20 measured samples, mean of middle two for median, nearest-rank p95. Raw times and count samples are committed under evidence/fix-round-1/.

The local harness counts `pg.Client.query` invocations in each server, including BEGIN, firm setup, business statements and COMMIT/ROLLBACK. Counter endpoints run only in the external local harness, not production code; they perform no database query. Counts cover the complete HTTP page response or assistant server-action response, including common shell reads and usage writes. Assistant uses the same intercepted deterministic provider, no external request; its count varies slightly with background usage completion. The reset/read endpoints are outside measured latency. The session/usage records generated by runs remain in that one disposable database during the series.

Gate: new median <= main median + max(main median × 20%, 5 ms). All times below are ms.

| Flow | Main median / p95 | f568e4f median / p95 | New median / p95 | Trips main → f568e4f → new | Median limit | Gate |
|---|---:|---:|---:|---|---:|---|
| Home | 37.06 / 44.43 | 55.98 / 74.80 | 52.48 / 59.34 | 51 → 97 → 76 | 44.47 | FAIL |
| Projects | 13.04 / 14.95 | 19.29 / 21.43 | 19.41 / 21.93 | 18 → 42 → 27 | 18.04 | FAIL |
| Job | 26.15 / 30.19 | 42.10 / 49.98 | 42.21 / 47.00 | 58 → 122 → 86 | 31.38 | FAIL |
| Quote | 32.43 / 37.13 | 37.85 / 42.17 | 37.31 / 40.31 | 74 → 103 → 88 | 38.92 | PASS |
| People | 13.24 / 22.92 | 17.48 / 20.00 | 19.42 / 26.77 | 21 → 48 → 30 | 18.24 | FAIL |
| Assistant turn (scripted provider, no external request) | 94.58 / 98.89 | 129.50 / 142.58 | 128.54 / 135.19 | 92–93 → 189–191 → 170–173 | 113.50 | FAIL |

Round trips decreased for every flow versus f568e4f, but five medians still exceed the revised limits. No timing retry, gate relaxation or further implementation followed that result. These observations do not establish a single cause of the remaining latency.

### Still pending

TENANT_PRIVATE and seed/reload/evaluation guards; saved-comparison rule; exhaustive remaining item-6 coverage; real-confirmation checkpoint ordering with identity deletion; Supabase-shaped non-superuser migrate-deploy and explicit anon/authenticated tests; final operator verification; hosted acceptance. The direct session-function checks from the previous step still pass, but they are not a substitute for those pending checks. CI for the new commit is pending when this report is posted. Keep draft; do not deploy this partial work.


## Fix round 2 — reviewer 7323285069

Owner authorship verified. The timing rule supersedes round 1: compare once with 60db2d4 and stop only for a slower flow or an issue security gate. It remains provisional, awaiting Product Director confirmation. **Five flows measured slower, so work stopped before the remaining delivery sequence.**

### Changes and verified behavior

- Added the application `ReadUnitPort`, implemented by the composition root with the firm read unit. Home now groups settings, jobs, decision sources, compared ids and saved findings in one unit. Closed-job lessons remain outside it in the existing RepeatableRead transaction, with their own unavailable state. The regression asserts every open read is inside exactly one unit and a closed-job failure retains the open desk.
- The pure job loader calls the same port. Internal review stays outside, after the pure unit. No isolation-level or timeout transaction joins a unit.
- Firm lists and the own-account read now share a request-cached shell loader/unit. If that unit fails it ends; the two independent reads recover in separate units. Tests prove persistent catalog failure retains identity/account and account failure retains identity/catalog. Localization and own-account authorization remain in the existing use case. This is read recovery, not a test or timing retry.
- Assistant tool structure is unchanged; pure nested loaders reuse the tool unit through the port. Existing explicit-transaction tool paths stay outside, as documented in round 1.
- Grants, policies, session-locking function, money, model instruction, evaluation oracle and pass marks are unchanged. No wider grant or security exception was needed.
- `npm run check` passes: **234 files, 2,188 tests, zero skipped**, plus format/design/lint/typecheck and the normal production build. Existing prisma.config.ts lint warning only. Node 24.22.3, local disposable PostgreSQL, VITEST_MAX_WORKERS=2. The full suite includes the free deterministic evaluation replay; no paid evaluation ran.

### One timing series and required stop

Same six flows and response-completion method as round 1. Clean main/ec2dfb5 and 60db2d4 production builds, then the checked page-unit build, all on the same machine and retained disposable database/final local schema. Five warm-ups and 20 samples per flow, median from the middle two, nearest-rank p95. No concurrent tests/builds during measurement. Main uses its original connection; both PR builds use the restricted logins. Assistant uses the same intercepted deterministic provider. Only this single series was run; the gate was not relaxed or retried.

The external local harness now records each transaction's statement types and table names, not SQL parameters or values. [Every observed new-head transaction and its trips](evidence/fix-round-2/transactions.md) is listed separately; sanitized per-sample traces and timings are alongside it. The final asynchronous assistant timing write continues beyond the measured response boundary, so its full completed trip count is explicitly unverified.

| Flow | Main median / p95 | 60db2d4 median / p95 | New median / p95 | Trips main → 60db2d4 → new | New vs 60db2d4 |
|---|---:|---:|---:|---|---|
| Home | 37.39 / 43.94 | 53.37 / 60.25 | 50.22 / 62.17 | 51 → 76 → 64 | -3.15 ms — PASS |
| Projects | 13.16 / 14.39 | 19.72 / 22.21 | 20.42 / 29.02 | 18 → 27 → 24 | +0.71 ms — STOP |
| Job | 26.52 / 32.85 | 43.41 / 46.55 | 44.27 / 48.31 | 58 → 86 → 83 | +0.86 ms — STOP |
| Quote | 32.55 / 36.29 | 36.78 / 40.01 | 39.86 / 43.45 | 74 → 88 → 85 | +3.08 ms — STOP |
| People | 11.64 / 12.22 | 17.19 / 20.68 | 19.47 / 34.57 | 21 → 30 → 27 | +2.28 ms — STOP |
| Assistant turn (scripted provider, no external request) | 93.92 / 99.38 | 128.91 / 137.67 | 129.25 / 139.77 | 92–93 → 171–173 → 173–176 | +0.34 ms — STOP |

Home improved. Projects, Job, Quote, People and Assistant measured slower than 60db2d4, so implementation stopped as instructed. The small differences are reported as measured, without claiming they establish a causal performance regression or dismissing them as noise. In particular, the assistant trip range increased; the shared shell loader now reads the account whenever runtime context resolves, including the action path. No further optimization or delivery work followed the measurement.

### Not completed / not verified

TENANT_PRIVATE mode and seed/reload/evaluation guards, saved-result access rule, exhaustive remaining item-6 tests, real-confirmation checkpoint ordering, Supabase-shaped non-superuser migrate-deploy/API-role tests, final operator verification and hosted acceptance remain pending. CI for this new commit is pending at report time. Provisional timing and earlier foundation decisions await the Product Director. No hosted work, paid evaluation or wider grants. PR remains draft and is not ready to deploy or merge.
