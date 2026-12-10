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

## Initial implementation limitations

These describe the initial delivery; the round-2 section below records later Director-hosted evidence and local browser checks.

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

## Fix round 2 — owner review 7591506104 (10–11 December 2026, Asia/Taipei)

The Product Director reported production acceptance of the command at 87f8ad1: Node 24/psql 19 with verify-full, visible fields, two hidden email entries, CREATE confirmation, safe output, internal industrial-print company creation, and real email-code delivery all passed. This is Director-reported hosted evidence, not an agent-hosted test. CI [48503205972](https://github.com/FATTY-BAMBA/StrideBrain/actions/runs/48503205972) on 87f8ad1 is green.

### Identity transition audit

| Transition | Result |
| --- | --- |
| Email-code sign-in | Changed soft router push to full document navigation to the existing completion URL. Return destination encoding and server same-site validation are unchanged. |
| Google return | Already full document navigation to Google and HTTP return to the completion page. No change; live Google remains unverified. |
| Choose/switch company | Already native POST plus 303; full document rendering refreshes company, template labels, capabilities and account. Verified in Chromium. |
| Sign-out | Already native POST plus 303, with the authentication cookie cleared. Verified signed-out UI in Chromium. |
| First invitation claim | The real OTP session hook claims the invitation before the full completion navigation. Verified INVITED → JOINED and the first shell without reload. |
| Membership deactivated while signed in | Protected page reads re-check identity; the no-access route's path-aware IdentityFrame removes the workspace even on soft navigation. Verified by deactivating the isolated fixture memberships and clicking a workspace link. The two People action SIGNED_OUT paths now also use full document navigation to sign-in. |

No provisioning command, migration, same-site policy, permission, session duration or rate-limit change.

### Local evidence

- Real sign-in mode (`STRIDEBRAIN_SIGN_IN_MODE=real`), actual Next server, Chromium, restricted application/identity database users and a disposable synthetic database. No demo-cookie injection, mocked authentication response or `page.reload()`.
- Only mail transport is replaced in the test child process: synthetic messages are captured to a private temporary file, then removed. Other external HTTP calls are rejected. OTP generation/hashing, API checks, verified session, invitation claim, firm selection and logout run normally. The isolated fixture cooldown is aged between separate logins; production limits remain intact.
- On the first signed-in screen and after choosing/switching companies: asserts company, account, the template's job noun, 客戶, 設定 and 登出. After logout: no workspace sidebar, account, clients/settings/order links or logout button. Deactivation produces no-access and removes the sidebar. No browser page errors.
- The browser scenario is part of the regular `npm run check` suite, reusing the HTTP test's Next lifecycle sequentially: existing demo-mode sweeps run unchanged, then a real-mode server runs the sign-in scenario. This avoids competing Next development servers.
- Focused verification: **2 files / 22 tests passed**. Initial setup failures were corrected by preserving the demo sweep's mode and advancing only the isolated fixture cooldown.
- Screenshots (synthetic local data): [email-code sign-in](evidence/email-code-shell.png), [company switch](evidence/switched-company-shell.png), [signed out](evidence/signed-out.png).
- Full `npm run check` **passed**: formatting, design tokens, lint (existing prisma.config.ts warning only), TypeScript, **279 files / 2,400 tests**, production build, database-trip budgets and all ten request-timing checks. `git diff --check` passes. New-commit CI and Director-hosted shell acceptance remain pending.

### Still not verified / performed

No hosted work or paid evaluation. No live Google provider return, production Sentry check, real mail delivery by the agent, or hosted acceptance of the shell fix. Director checks still pending: duplicate business key, first order and draft quote, second-person invitation, Google sign-in and Sentry address privacy. PR remains draft. Part 4b remains unauthorized; #107 still awaits its two clarification answers.

## Fix round 3 of 3 — owner review 7594079231 (11 December 2026, Asia/Taipei)

### Cause proved before changing product code

On unchanged product commit **6577deb**, the local real-sign-in browser scenario first signed in successfully, then held `/_next/static/**` script responses during logout's new sign-in document. It typed the synthetic address and clicked Send against the unhydrated server HTML. The browser issued **GET `/zh-TW/sign-in?`**, dropping the return destination; the new address field was empty. There was **no second OTP request**. Waiting for `#sign-in-code` failed after 30 seconds, reproducing the CI failure location and symptom deterministically. This proves the early-interaction failure; the original CI log alone did not prove its cause.

Evidence: [baseline requests/result](evidence/hydration-baseline.json), [baseline screenshot](evidence/hydration-baseline.png). Only synthetic local identity data was used.

### Change and regression coverage

- The sign-in form renders Send, code, Google and resend controls disabled until mounted. The address remains editable. A stable mount ref reads the input's live DOM value before enabling the controls, retaining typing/autofill that preceded hydration. Existing return handling, OTP checks and rate limits are unchanged. No sleep, retry loop or test-only production hook.
- The browser regression retains every round-2 assertion. After logout it delays scripts, fills the address, physically presses the disabled Send button and Enter, then releases scripts and submits through the now-available button. It verifies no native empty-query navigation occurred and that the code step shows the same address. It then completes company switching, logout and deactivation as before.
- A server-render test checks the address is editable and sign-in buttons are disabled before hydration.
- On failure the browser test writes URL, visible notices, error and captured server output to `test-results/sign-in/failure.json`, plus a screenshot. CI uploads that folder on failure. Screenshot capture preserves the original caret, avoiding Playwright's temporary input-style mutations during hydration. The new diagnostics exposed that capture interference in a local run; it was corrected without changing assertions.
- No change to People/invitation wording, provisioning, migrations, permissions, sessions, #110 or #105 part 4b. No hosted work or paid evaluation.

Validation: focused suite **2 files / 23 tests passed**. Full `npm run check` **passed**: formatting, design checks, lint (existing prisma.config.ts warning only), TypeScript, **279 files / 2,401 tests**, production build, database-trip budgets and all ten request-timing checks. `git diff --check` passes. [Early interaction reaches the code step with its address preserved](evidence/early-interaction-code.png). CI runs on the pushed commit; its final run/result is linked in the round-3 Builder report on PR #108 (the report must wait for green CI).

### Director-reported production evidence

Review 7594079231 records app main 79bb593 and command 87f8ad1: duplicate key refusal, first industrial order, saved/listed draft quote, second-person invitation and Gmail delivery, and owner email-code sign-in passed. Draft amount reconciliation remains under confirmation. Live Google and Sentry address privacy remain pending. The shell fix awaits Director production acceptance after merge; demo sign-in on the test site cannot exercise it. These are Director reports, not agent-hosted checks.
