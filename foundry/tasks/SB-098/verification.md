# Verification

## Contract and implementation

Issue #98 and owner-authored Reviewer comments [7481173236](https://github.com/FATTY-BAMBA/StrideBrain/pull/99#issuecomment-7481173236) and [7482348108](https://github.com/FATTY-BAMBA/StrideBrain/pull/99#issuecomment-7482348108) are implemented. No provisional decisions remain.

- Forward migration adds firm templates, nullable area/unit/city, bounded order values and finished-record presentation snapshots. Existing firms receive the unchanged interior starter. Print provisioning selects the print starter explicitly; no firm-creation UI is introduced.
- Print intake keeps generated/editable reference and required client. Item supplies an editable default name. It asks for three required print fields, stores no area/city/scopes, starts in Inquiry, and uses uncategorized quote sections with existing calculations and issue rules.
- Owner Settings edits bilingual labels, required/hidden flags and order, with audit and idempotency. Interior name/type/area/city/scopes and print Item are locked against hiding/unrequiring, with disabled controls and the confirmed lock note. Other roles see read-only Settings and cannot save.
- Open-record form, list/search, Home, job, quote and assistant presentation read the template. Hidden values are retained but omitted from form/display/search/assistant. Finished jobs retain saved labels. Print has no comparison prompts or run permission.
- Synthetic 澄光數位印刷 has one owner, one assigned staff member and seven invented orders across all five groups. Repeated seeding preserves owner edits and does not add interior categories/types to the print firm.
- Metadata uses existing protected Organization/Project rows. The joined request projection carries template values without another query. The legacy adapter explicitly reads its ignored JSON columns; comparison and amount authorization remain unchanged.

## Local checks

Final `npm run check` passed on 7 December 2026 under Node 24 in the local test container: formatting, design tokens, lint (only the existing prisma.config.ts export warning), TypeScript, **264 test files / 2,329 tests**, production build, database-trip budgets and request-timing parity. No tests failed or were skipped. The unchanged assistant replay covered all 118 cases in three rounds with fake/recorded responses. The real Prisma migrate/seed tests and repeatable fixture verification also passed. `git diff --check` passed.

The final local browser evidence run passed after the final wording changes, including an explicit check that print Home and order static text does not say 專案. Screenshot review found and fixed those leftover words and the irrelevant missing-scope warning for a template without scopes. CI for the pushed implementation is reported separately on the PR.

Targeted verification passed 25 tests across six files, including the new domain, PostgreSQL and draft/read-fact cases plus historical document-migration, locale and projection-regression tests. Coverage includes minimal print create/replay; staff denial; cross-firm RLS reads; owner audit/replay; locked Item; interior area/city rejection and rename; finished labels; hidden date retention/edit/search/unhide; field redaction versus typed quantities; and draft/save/issue from Inquiry without comparison.

Historical migration tests continue to run their original assertions. Current seed files recognize older schemas when those tests replay pre-feature migrations; the print verifier still requires the new schema and seven rows. No prior migration was edited. Initial check failures were corrected in implementation rather than weakening existing assertions.

## Browser evidence

Local Chromium and isolated PostgreSQL only; AI disabled. The evidence runner is `tests/trade-templates/browser.evidence.ts`, run with `npx vitest run --config foundry/tasks/SB-098/evidence.config.ts`.

It saves owner label changes, creates an order with the three required fields and an existing client, follows the list to the saved order, checks no comparison links, checks a finished order retains 紙材, checks renamed stages on list/Home, checks staff Settings is read-only, and checks English intake at 390px without horizontal overflow. The tested keyboard transition is reference → name. Browser page and console errors must be empty. The final capture uses `caret: "initial"` so Playwright does not mutate input styles during hydration. The existing Next development warning about smooth-scroll metadata remains. Screenshot inspection also checks readable controls and template nouns.

- [Owner Settings](screenshots/settings-owner.png)
- [New print order](screenshots/new-order-zh.png)
- [Saved order](screenshots/order-zh.png)
- [Orders](screenshots/orders-zh.png)
- [Home](screenshots/home-zh.png)
- [English intake at 390px](screenshots/new-order-en-390.png)
- [Staff Settings at 390px](screenshots/settings-staff-390.png)

## Database trips

No budget edits. All existing budgets and timing parity passed unchanged. Measured statements: Home 29 (0/1/3/10 comparisons), Projects 17, closed list 10, search 17, Job 38, Quote 32, People 12, Assistant 84, stage change/render 31, quote save/render 144. Timing instrumentation must preserve these counts.

## Not verified

- Hosted acceptance is waiting for the Product Director; PR #99 stays draft. No hosted deployment, migration, seed, setting change or Test site workflow was run.
- No paid evaluation or live model invocation. New print extraction and assistant facts are covered with deterministic tests; actual provider behavior for print orders is not claimed. Existing assistant replay uses fake/recorded responses, not a paid result.
- The selector now offers six sample people grouped by company, including the print owner and staff. Local real-session tests verify both firms; hosted sign-in remains for the Product Director to test.
- No physical phone, Safari or screen-reader acceptance. Browser evidence covers local Chromium, the stated 390px layout and keyboard transition; it is not a complete accessibility audit.
- Print quote draft/save/issue is verified through the real application and PostgreSQL adapters. A human click-through of print quote issue/PDF on the test site remains the Product Director's check.

## Fix round 1 — review 7485726085

Implemented all three items from the [owner-authored review](https://github.com/FATTY-BAMBA/StrideBrain/pull/99#issuecomment-7485726085).

1. Preview entry has static bilingual company groups and the two print-shop identities. The existing invitation, origin, expiry, attempt budget, strict form keys and one-hour session limit stay in place. The server checks each selected membership/person/firm triple. Real PostgreSQL session tests cover six people in both languages, their own firm, denial of the other firm and sign-out.
2. Template fields have a server-owned `assistant` policy. Delivery method and notes remain visible/searchable but do not enter `get_job` facts, field labels, typed paths or the draft model's field context/schema. The draft validator refuses excluded fields. Existing frozen snapshots use the starter disclosure policy without rewriting the snapshots. A forward migration updates current stored templates and the default; previous migrations are unchanged. Email addresses in free text are removed before model-visible facts and draft requests. Settings cannot change disclosure policy.
3. Hiding keeps the recorded required flag; validation ignores a field only while hidden. Unhiding Delivery date restores its required state. Domain, database and local browser regressions cover this behavior.

Final `npm run check` passed: **264 files / 2,337 tests**, none failed or skipped, plus formatting, design tokens, lint (existing prisma.config.ts warning only), TypeScript, production build, unchanged database-trip budgets and request-timing parity. The unchanged 118-case assistant replay passed three deterministic rounds. Targeted database/draft verification passed 13 tests. Local Chromium passed the hide/save/reload/unhide sequence and the existing owner/staff, intake, frozen-label, keyboard and 390px checks. Seven local screenshots were regenerated; three have changed bytes, and the owner Settings image remains identical with Delivery date required after unhiding. No page or console errors; the existing development smooth-scroll warning remains.

The first check caught a duplicate local test variable; the next caught a missing synthetic test value for the new search assertion. Both test setup issues were corrected, then the final full check passed. `git diff --check` passed. Hosted acceptance is still waiting for the Product Director. No hosted work or paid evaluation.

## Fix round 2 — test-site seed guard

Owner-authored [review 7487738314](https://github.com/FATTY-BAMBA/StrideBrain/pull/99#issuecomment-7487738314) reports that hosted run 47856997303 applied the migrations but failed at the synthetic seed guard. The previous hosted code therefore remains in place; this is reviewer-reported evidence, not an agent-run hosted check.

The seed/verify workflow step opts its `pg` guard into libpq URL semantics with `STRIDEBRAIN_SYNTHETIC_LIBPQ_COMPAT=true`. Only the guard adds `uselibpqcompat=true` to its own copy of the same database URL; Prisma retains its existing URL. No alternative database can be supplied through this flag. The default behavior and production TLS paths are unchanged. Data-classification, privileged-login and unreachable-database refusals remain fail-closed.

The workflow regression parses YAML, follows direct and npm-script guard invocations, resolves their URL settings and requires either no `sslmode` or libpq compatibility. It also checks Prisma's URL and unchanged credentials/target/options. PostgreSQL regressions run private-data, private-mode, restricted-login, allowed-synthetic and unreachable checks with the flag both off and on. Targeted workflow tests passed (2 tests). Final `npm run check` passed on 8 December 2026 (Asia/Taipei): **265 files / 2,339 tests**, none failed or skipped, plus format/design/lint/typecheck, production build, unchanged database-trip budgets and request-timing parity. Lint retains the existing prisma.config.ts warning. `git diff --check` passed. An initial type annotation error in the new test was corrected. A later full run timed out in the unrelated project-list suite during a local interruption; that suite passed unchanged on replay (6 tests), and the complete final check passed with idle sleep inhibited. No assertions or timing limits were weakened.

For the Product Director's rerun, select **Use workflow from: build/sb-098-trade-templates**, `pr=99`, `data=reload-seed`. The workflow file itself has changed; a run from main would still use the old seed-step environment even though it checks out PR #99. No hosted workflow, migration, seed or settings change was run by the agent. Actual hosted pooler TLS and acceptance remain unverified until that rerun. No paid evaluation. No UI change; round 1 screenshots remain applicable and were not regenerated.

## Fix round 3 — used-database reload

Owner-authored [review 7491129880](https://github.com/FATTY-BAMBA/StrideBrain/pull/99#issuecomment-7491129880) reports that the round 2 guard passed on the test site, then reload rolled back on `AssistantTurnTiming_organizationId_fkey`. This is reviewer-reported hosted evidence; no hosted action was performed by the agent.

- The transactional Horizon/Northern reset now deletes their `AssistantTurnTiming` rows (when the table exists, retaining historical-migration compatibility). The foreign-key audit also found the explicit project lineage constraint on `ComparisonRun`; reset now deletes those runs after receipts, audits, actions and proposals, before quote versions and organizations. Claims, factors, candidates and economics children cascade in that ordered deletion.
- PostgreSQL's catalog audit covers every Restrict/NoAction foreign key into Organization, Membership, Person and Project, including composite keys not fully described by Prisma. The affected children are AssistantTurnTiming, AssistantUsage, InternalReviewReceipt, AuditEvent, Action, ProposedAction, ComparisonRun and QuoteVersion. All now have scoped manual cleanup before Organization. Only `org_horizon` and `org_northern` are reset. Existing refusal checks and transactional trigger restoration remain in place; no migration or runtime grant changed.
- #98 adds Organization/Project JSON columns, not additional tables. Template update history is stored in AuditEvent. The regression performs real owner template updates in Horizon and Chengguang, then verifies Chengguang's template, history and timing row survive the Horizon/Northern reload.
- The regression first runs the real `npm run db:seed`, populates the remaining empty tenant tables with runtime-like synthetic rows, and asserts every org-scoped **base table** in the PostgreSQL catalog contains Horizon/Northern data. Existing fixture inserts cover the business tables and confirmed Northern action/receipt lineage; additions cover timing, usage, claims, observation decisions, identity links and quote sections. It then runs the full `npm run db:seed` again and `npm run db:verify`, checks reset rows are gone, and checks all immutability triggers remain enabled. Views are not base tables and are not inserted into. A future empty tenant table or restrictive root foreign key fails the regression until its lifecycle is covered.

Targeted PostgreSQL checks passed: 2 tests, including actual seed/verify CLI execution. Final `npm run check` passed on 8 December 2026 (Asia/Taipei): **266 files / 2,341 tests**, none failed or skipped; formatting, design tokens, lint (existing prisma.config.ts warning only), TypeScript, production build, unchanged database-trip budgets and request-timing parity passed. Existing real-action reseed/trigger restoration and deterministic assistant replays also passed. `git diff --check` passed.

Not verified: hosted reload, deployment and acceptance await the Product Director, who should run **Use workflow from: build/sb-098-trade-templates**, `pr=99`, `data=reload-seed`. No hosted workflow, migration, seed or settings change; no paid evaluation. No UI change or new screenshots; prior local screenshots remain applicable.

## Authorized round 4 — CI reseed timeout only

The Product Director explicitly authorized this extra round for [review 7499251669](https://github.com/FATTY-BAMBA/StrideBrain/pull/99#issuecomment-7499251669), limited to the regression described in 7492095279. CI run 47887223760 records the invariant timing out after 192,960 ms against its unchanged 180,000 ms limit.

**Cause evidence:** [reseed-diagnostics.json](reseed-diagnostics.json). Before choosing a fix, ran the full internal-review suite alongside the used-database CLI test, instrumented the accumulated-data reset checkpoint, and sampled PostgreSQL blockers. The old reset prefix (without the ComparisonRun delete) took 323 ms; current prefix took 460 ms, each rolled back before the next probe. No blocked sessions appeared in 623 samples; the longest sampled active query was 525 ms. The four CLI commands took 22.03 / 22.54 / 19.43 / 23.77 seconds (87.77 seconds total); the unchanged local invariant took 88.9 seconds. Each pair launches 15 seed and 18 verify Prisma processes: 66 startups across two cycles. CI's ordinary seed log likewise shows repeated config/CLI startup between roughly 0.1-second SQL executions. The newly added CLI regression also overlaps the invariant in the failed CI run. The measured bottleneck is repeated CLI process overhead under concurrent tests, not a reproduced lock wait or slow cascade. CI did not log individual query durations; the direct SQL/lock measurements are local evidence, not a claim of hosted tracing.

**Fix:** only the internal-review invariant's execution harness changes. It still invokes the synthetic guard for each of two iterations and executes every canonical seed and verify SQL file in package.json order, on the same accumulated real-action database. It uses a persistent pg connection instead of starting Prisma once per file. Every assertion, trigger check, preservation check, SQL reset and the 180-second test timeout remains unchanged. Per-phase SQL timings are printed for future regressions. The dedicated used-database regression and CI service-base steps still run the exact npm/Prisma seed and verify commands. No fixture SQL, migration, application behavior, runtime grant or workflow changes in this round.

Final local `npm run check` passed: **266 files / 2,341 tests**, none failed or skipped, plus format/design/lint/typecheck, production build, unchanged database-trip budgets and request-timing parity. The formerly failing invariant completed in **1,559 ms**; its two seed phases took 708 / 125 ms and verify phases 85 / 77 ms. The actual CLI reload regression also passed. Lint retains only the existing prisma.config.ts warning. Post-push CI is reported in the Builder comment. No hosted work or paid evaluation. PR remains draft; hosted acceptance awaits the Product Director. No UI change or screenshot refresh.
