# Verification — SB-084

Current evidence includes the round 4 completion (items 8–10) below. Earlier partial reports are historical. No hosted changes or paid evaluation.

## Decisions awaiting the Product Director

- Reviewer comment 7227915416: application-owned per-email rate-limit guard, its listed
  conditions, and example refusal copy are provisional.
- Earlier issue #84 copy remains pending where not confirmed; round-2 strings and Google mailbox authority were confirmed on 28 November. Round-3 no-job warning and English owner wording await confirmation.

Session duration is confirmed: 30 days from sign-in, without activity extension.

## Existing job creator access

The create-project repository creates a ProjectAssignment for the creator in the same
transaction as the job. The People UI must expose the stored assignment, not imply a
separate permanent creator privilege.

## Not verified

All implementation checks, local fake-provider flows, screenshots and hosted acceptance.

## 28 November — partial implementation, stopped for clarification

Draft PR #85. Foundation, sign-in/People/firm-selection scaffolding and first security tests
are implemented; A–F are NOT complete and this is NOT ready for hosted testing.

Verified locally:
- Better Auth and Prisma adapter pinned to 1.7.28 (MIT).
- Current official Prisma, Next.js, email OTP, Google, account-linking, rate-limit and
  session documentation read. Absolute session expiry uses disableSessionRefresh.
- npm audit reports no Better Auth finding; nine moderate findings remain in existing
  development tooling (Vitest/mocker and TypeScript ESLint/minimatch).
- `npm test -- tests/sign-in` against isolated local PostgreSQL: 3 files, 20 tests passed.
  Includes atomic concurrent guard decisions, daily cap, expired-key cleanup, closed
  unused endpoints, known/unknown refusal parity, counter-failure fail-closed, Viewer and
  foreign-id denial, last-owner/self protection, deferred fake-mail delivery, hashed code,
  one-use sign-in, logout, and next-request deactivation/reactivation.

Current rate-limit proposal: code requests 1/60 seconds and 10/anchored 24-hour window;
entries 5/10 minutes and 20/anchored 24-hour window. The latter permits at most 40 entries
in an arbitrary rolling 24 hours crossing a reset boundary, not 20. Invitation resends
1/60 seconds and 10/anchored 24-hour window. Final report/validation still pending.
Network header: x-vercel-forwarded-for only on Vercel; local requests use one loopback
bucket and ignore supplied forwarding headers. Hosted behavior is not exercised.

Pending product decision: if invitation email delivery fails, should membership access
already be enabled, or remain pending until delivery succeeds? The current local draft
preserves the invitation and reports the mail failure, but this is NOT a confirmed rule.
Do not treat that path as finished or ready for use.

Not verified / still unfinished:
- Full A–F acceptance, npm run check, current complete-branch typecheck/lint/build/CI.
- Fake Google callback flow, exhaustive OTP expiry/attempt tests, both-mode session
  switching, firm-selection and People UI acceptance, privacy grep tests.
- Final invitation lifecycle/delivery handling, idempotency review, complete application
  layering review, route sweep, 390px/keyboard/bilingual screenshots.
- Operations guide, all environment documentation, final limits and advisory report.
- Hosted Google/Resend, mail arrival timing/provider deliverability, Product Director acceptance.

No hosted changes, no hosted sign-in and no paid evaluation.

## 28 November — reviewer 7228243025 continuation

Owner-authored decision read. Invitation persistence on delivery failure is now permitted
provisionally; Product Director confirmation remains outstanding. The old delivery-policy
question above is answered, not an active blocker.

Implemented since e513b48:
- Forward-only migration for persistent invitationEmailStatus; original migration unchanged.
- Invitation save remains one transaction. The awaited, 10-second Resend send is the second
  step. Delivery status and a membership-only success/failure audit commit together.
- Failed status survives reload, and only a successful send clears it. Both languages carry
  the reviewer's immediate failure sentence and direct-sign-in explanation.
- Every protected page now invokes a shared request-time identity helper outside its local
  catch. The layout is no longer the only sign-in gate. Proxy only replaces the page-path
  header; a regression proves a browser cannot supply that value.
- Google requests openid/email only, online access, no incremental scopes. Account create
  and update hooks discard access, refresh and ID tokens and token expiry/scope fields.
- Fake Google signs a local RSA token and serves fake token/JWK responses. The actual
  Better Auth callback verifies it, links email OTP to the same user, rejects an unverified
  email, and persists no provider tokens. No hosted provider was contacted.
- Demo/real session kind is explicit at internal-review refresh; demo transactions retain
  their existing table boundary. Experience imports use server composition functions.
- Form endpoints are size/field bounded; unused Better Auth endpoints are closed.

Verified on the current work:
- Focused suite: 12 files, 104 tests passed, including all sign-in tests, invitation failure
  and resend persistence/audit, fake Google, OTP expiry and five-wrong-entry refusal,
  proxy header replacement, job failure propagation, architecture and existing internal
  review/repository/selection-lineage regressions.
- Typecheck passed; git diff --check passed.
- The earlier full npm run check reached tests and failed (12 failures, 23 skipped).
  These included the new real-only routes in the demo HTTP sweep, old job-error-to-404
  expectations, architecture imports and demo refresh touching real tables. Corresponding
  fixes are made, but the FULL check and HTTP sweep have NOT been rerun to green.

New clarification: Better Auth 1.7.28's validateAuthorizationCode calls the token endpoint
through fetchRefusingRedirects with method/body/headers, but no timeout or abort signal.
The Google/provider config exposes no transport timeout. Better Fetch creates an abort
 timer only when timeout is supplied. The client fetch timeout does not bound this server
 exchange. AGENTS requires every outside call to have a timeout; issue #84 requires asking
 before filling a library gap. Proposed: a minimal version-controlled patch to the pinned
 dependency that passes a 10-second abort timeout to that token-exchange request, with a
 timeout regression and no changes to state, PKCE, token verification or account linking.
No dependency patch has been made. Stop pending the reviewer/Product Director decision.

Still not verified: browser sidebar navigation after deactivation/sign-out, local screenshots,
390px/keyboard/bilingual flow, full route sweep/check/CI, final operations/settings docs,
and all hosted acceptance. A–F remain incomplete; draft is not ready for hosted testing.
No paid evaluation, hosted changes, hosted sign-in or bounce tracking. Bounce tracking is
later work, per 7228243025.

## 28 November — reviewer 7230432439 continuation (current)

The owner's actual GitHub author metadata is FATTY-BAMBA. Its patch decision is provisional,
awaiting the Product Director before merge. The earlier timeout question is answered.
The previous partial reports above are historical; use this section for the current state.

### Implemented

- Exactly pinned @better-auth/core 1.7.28 and patch-package 8.0.1. Postinstall applies the
  one-line shared fetchRefusingRedirects patch with --error-on-fail. Caller timeout/signal
  remains authoritative. No existing migration changed; no global production fetch override.
- The Google provider imports the patched dist/oauth2/reject-redirects.mjs. Its token exchange
  defaults to ten seconds. Auth route maxDuration is thirty seconds. The localized failure
  sentence and server-chosen error callback return to sign-in, with Google/code choices.
- IMPORTANT correction to the earlier fake-Google report: this pinned authorization-code
  callback consumes Google's server-to-server HTTPS token response; it does NOT fetch JWKs
  or cryptographically validate that returned ID token through the separate certificate
  helper. The earlier assertion that our callback test verified the RSA signature was
  inaccurate. Its test proves verified-email refusal and linking, not JWK verification.
  Library state, PKCE, token handling and linking remain untouched, as requested.
- Both token timeout locales and the actual separate getGooglePublicKey/certs fetch are
  tested with stalled local fetches. The latter is tested directly because the callback
  never reaches it. Timeout leaves AuthUser/AuthSession/IdentityLink empty and membership
  invited. The patch-path assertion also fails if the patch is absent.
- Completed operations/environment/test-site documentation, licence modification record,
  source privacy grep and mail-template checks, fresh role/job/firm authority tests, actual
  foreign membership denial, absolute-expiry and production-no-demo tests. Session-kind
  helpers revoke/clear the prior kind; real-only sign-in needs no demo secret merely to
  clear an old demo cookie. Added schema invariant verification without changing seed emails.
- People job checkboxes are expandable, with distinct per-job permission labels. Native POST
  logout/firm controls show busy feedback. Code paste strips non-digits before submission.
  Initial invitation sends now honor a rejected counter decision as well as resend sends.

### Local verification

- Clean `npm ci --no-audit --no-fund`: postinstall successfully applied the patch. The same
  npm lifecycle is used by CI and the standard Vercel install. Actual hosted Vercel install
  remains untested; no hosted action is authorized or performed.
- First complete check after the timeout work: 215 test files / 2,082 tests, build passed.
  Additional access/session/privacy tests were added afterward; final result recorded below.
- Local production app, real Chrome through Playwright, disposable synthetic PostgreSQL and
  fake Resend only. No Google/Resend service was contacted. Checked:
  - English email code, neutral response, automatic six-digit submit, signed-out return to
    the requested People page, keyboard focus, 390px sign-in and People without overflow.
  - Traditional Chinese code entry and exact signed-out return to the requested Xinyi job.
  - Owner creates a Viewer in the People UI. Failed invitation notice survives page reload.
  - Deactivation committed through a separate database connection, then an existing browser
    clicks a sidebar link: no-access. Reactivation restores access.
  - Viewer gets 404 at People. Removing their stored job assignment makes the next direct
    job request 404 and removes it from the list; no NT$ amounts appear in that list.
  - Logout ends the session; opening a job again returns to sign-in.
  - Two invited firms: chooser after sign-in, selecting the second firm, then sidebar switch
    back to Horizon updates the account correctly.
  - Localized Google failure sentence, including zh-TW at 390px. Screenshots inspected.
- The shared demo HTTP route sweep remains in the full check, including real-only routes
  returning 404 in demo mode. Real-mode journeys above supplement that sweep.
- React review: server authority stays outside client components; all waiting controls have
  feedback, forms use native labels, requests have bounds, no new component library.

### Screenshots (synthetic data only)

- [English sign-in](screenshots/en-sign-in.png), [390px](screenshots/en-sign-in-390.png),
  [code](screenshots/en-code.png).
- [中文登入 390px](screenshots/zh-sign-in-390.png), [驗證碼 390px](screenshots/zh-code-390.png).
- [English People](screenshots/en-people.png), [390px](screenshots/en-people-390.png),
  [中文成員](screenshots/zh-people.png), [390px](screenshots/zh-people-390.png).
- [Invitation send failure](screenshots/en-invitation-failed.png),
  [firm choice](screenshots/en-choose-firm.png), [no access](screenshots/zh-no-access.png).
- [Viewer job](screenshots/zh-viewer-job-390.png),
  [Viewer after job removal](screenshots/zh-viewer-no-jobs-390.png).
- [English Google timeout](screenshots/en-google-timeout.png),
  [中文 Google timeout](screenshots/zh-google-timeout-390.png).

### Not verified / awaiting the Product Director

Hosted acceptance, actual Google/Resend credentials and consoles, Vercel install/runtime
maxDuration enforcement and trusted network header, inbox timing/deliverability across
Gmail/Yahoo奇摩/HiNet/Outlook, real mobile OTP keyboard suggestions, and a real thirty-day
wall-clock session. Local clocks/expiry records cover the expiry rules. Browser both-kind
switching under the preview-only HTTPS handoff was not exercised; helper regressions and
existing demo tests cover it locally. Bounce tracking remains later work. All provisional
copy/per-email guard/invitation failure/timeout decisions await Director confirmation.
No hosted changes, hosted sign-in, Test site workflow or paid evaluation.

### Proposed upstream issue — text only; not filed

Title: Add a bounded default or configurable timeout to server-side OAuth fetches

Using @better-auth/core 1.7.28 with the Google authorization-code flow, a stalled token
endpoint leaves validateAuthorizationCode waiting indefinitely: it calls
fetchRefusingRedirects without a timeout or signal. The Google public-key helper also
calls that function without options. A client-side request timeout does not cancel these
server fetches. Reproduction: intercept the token endpoint (or call getGooglePublicKey
with a stalled certs endpoint), return a promise that rejects only when its signal aborts,
and observe no abort with the shipped default. Expected: a documented, bounded timeout
or a provider-level transport option that applies to both requests. Our temporary MIT
package patch defaults the helper's betterFetch timeout to 10,000 ms only when the caller
has neither a timeout nor a signal; it changes no state, PKCE, redirect or validation rule.
Would upstream support this timeout at the shared helper/configuration boundary? We will
remove the local patch when a supported option is available.

Current dependency audit: `npm audit --omit=dev` reports zero high/critical and two
moderate findings in the existing Vitest/mocker packages (GHSA-82fw-gwwq-j7x9 and
GHSA-qxg6-89mg-rqv8). No Better Auth or patch-package advisory is reported. The complete
install audit reports nine moderate findings including existing ESLint/minimatch tooling.
No broad dependency upgrade was mixed into this issue.

Final local check: `npm run check` passed, 219 files / 2,091 tests, production build
passed. The final same-site Google error-return regression was then run separately
(the success/error paths both retain the validated requested job); its focused handler
suite passed. No unrelated test was weakened. CI status is recorded in the Builder PR
comment once available. A–F are locally implemented; review and Director hosted
acceptance remain outstanding. PR stays draft.

CI run 46086808727 attempts 1 and 2: 2,091 tests passed; the existing repeated CLI
seed/verify invariant test exceeded its 180-second deadline (182.8s and 185.5s). Both
standalone CI migration/seed/verify/repeat steps passed. To avoid an extra Prisma process
per verification pass, moved all three new sign-in SQL assertions unchanged into the
existing verify-relations.sql invocation. No test, assertion, timeout or migration changed.
The separate verify-sign-in.sql is removed; the same checks run in db:verify and test
template verification. Follow-up local/CI results are recorded in the Builder comment.

## 28 November — fix round 1, review 7231731273

Read the actual GitHub metadata: the reviewer comment is authored by repository owner
FATTY-BAMBA. This section supersedes the earlier partial implementation reports above.

Changes against the thirteen requested items:

1. Last-owner protection only applies to an active JOINED owner target. Invited-owner
   cancel, deactivation and role change succeed; the joined-last-owner refusal remains.
2. A sole cancelled invitation reopens the same Person and Membership with the new name,
   role and assignments. Joined/deactivated duplicates still refuse. Cancelled rows are
   omitted from People; identity-link resolution is unchanged.
3. Better Auth's own `databaseHooks.user.create.before` rejects unknown addresses before
   creating a user. Account/session creation also requires a known invitation/membership
   or stored identity link. Unknown Google and correctly guessed OTP tests assert no new
   AuthUser/AuthAccount/AuthSession rows and the no-access outcome. Unsigned no-access
   has no logout control.
4. Verified Google email additionally requires Gmail, Googlemail, or a non-empty `hd`
   claim. Other hosts return the specified localized email-code advice without writes.
   Fake callback tests exercise all three accepted cases and the refusal through the
   guarded handler. A short-lived HTTP-only locale cookie controls error copy only.
5. A recursive test enumerates locale `page.tsx` files and requires the identity call on
   every page outside the exact five public pages.
6. New invitation attempts: **50 per organization per firm-local calendar day**, using
   the existing atomic HMAC-keyed counter. Cancelled re-invites count. Duplicate/retried
   attempts consume budget conservatively; refusal precedes writes/mail. Resend limits
   remain separate. `SIGN_IN.md` documents this. Concurrent cap/isolation tests pass.
7. Sign-in, no-access and choose-firm use a standalone, centred 480px form-width column,
   wordmark, always-visible language switch and existing synthetic-data notice. The
   path-aware boundary also removes the shell during client navigation.
8. Quiet or/或 separator, different-email action, and distinct invalid-address copy.
9. People uses PageHeader + RowList, name buttons, worded status badges and mail-failure
   text. Invite and edit use native Dialog and shared fields; existing email is read-only.
10. Name, role and job access save through one transaction/audit/idempotency operation.
    Invalid foreign jobs leave both role and assignments unchanged. Browser inspection
    caught and fixed an unchanged English name overwriting its Chinese spelling; the
    regression now preserves both existing spellings when no rename was made.
11. Own-row deactivation is absent. Deactivation and cancelling an invitation first show
    the specified named confirmation. Cancel returns to editing; no mutation on opening.
12. Switch firm is shown only when the real account has more than one firm choice.
13. Role descriptions use the actual capability table, the prescribed Can:/可以： lead
    and phrases, and the no-quote sentence for roles without quote access.

Automated evidence: `tests/sign-in/fix-round-one.test.ts`,
`postgres-fix-round-one.test.ts`, `screens.test.ts`, and the existing sign-in tests.
The current Google fake-provider fixture carries the Workspace `hd` claim. Existing
migrations, instruction text, model and evaluation pass rules are untouched.

### Local browser evidence

Production build, disposable local PostgreSQL and fake local mail; no real provider calls.
Both languages at 1280×900 and 390×844: standalone identity pages, visible language links,
480px maximum form width, no horizontal page/dialog overflow, automatic OTP submission,
People list (joined/invited/deactivated and failed-mail states) and both dialogs, native keyboard focus containment/Escape/return, confirmation
cancellation, self-deactivation omission, actual atomic Save, unsigned no-access without
logout and change-email control. All screenshot data is synthetic. Dialog images show the
viewport; long People lists are full-page images.

| Screen | English 1280 | English 390 | 繁中 1280 | 繁中 390 |
| --- | --- | --- | --- | --- |
| Sign-in: email | [Image](screenshots/round-1/en-sign-in-1280.png) | [Image](screenshots/round-1/en-sign-in-390.png) | [Image](screenshots/round-1/zh-TW-sign-in-1280.png) | [Image](screenshots/round-1/zh-TW-sign-in-390.png) |
| Sign-in: code | [Image](screenshots/round-1/en-code-1280.png) | [Image](screenshots/round-1/en-code-390.png) | [Image](screenshots/round-1/zh-TW-code-1280.png) | [Image](screenshots/round-1/zh-TW-code-390.png) |
| No access | [Image](screenshots/round-1/en-no-access-1280.png) | [Image](screenshots/round-1/en-no-access-390.png) | [Image](screenshots/round-1/zh-TW-no-access-1280.png) | [Image](screenshots/round-1/zh-TW-no-access-390.png) |
| Choose firm | [Image](screenshots/round-1/en-choose-firm-1280.png) | [Image](screenshots/round-1/en-choose-firm-390.png) | [Image](screenshots/round-1/zh-TW-choose-firm-1280.png) | [Image](screenshots/round-1/zh-TW-choose-firm-390.png) |
| People list | [Image](screenshots/round-1/en-people-1280.png) | [Image](screenshots/round-1/en-people-390.png) | [Image](screenshots/round-1/zh-TW-people-1280.png) | [Image](screenshots/round-1/zh-TW-people-390.png) |
| Invite dialog | [Image](screenshots/round-1/en-invite-1280.png) | [Image](screenshots/round-1/en-invite-390.png) | [Image](screenshots/round-1/zh-TW-invite-1280.png) | [Image](screenshots/round-1/zh-TW-invite-390.png) |
| Edit dialog | [Image](screenshots/round-1/en-edit-1280.png) | [Image](screenshots/round-1/en-edit-390.png) | [Image](screenshots/round-1/zh-TW-edit-1280.png) | [Image](screenshots/round-1/zh-TW-edit-390.png) |

### Outstanding / not verified

- Hosted acceptance is waiting for the Product Director; PR #85 remains draft.
- Google mailbox authority (7231731273 item 4) was confirmed on 28 November in 7241467162. Earlier copy decisions remain pending except those expressly confirmed there.
- No hosted Google/Resend sign-in or real inbox deliverability, Vercel patch install,
  platform maximum-duration/forwarding-header behavior, physical-phone OTP suggestions,
  or hosted workflow/database/settings changes were exercised.
- No paid evaluation was run; this round changes no assistant/model path.

Final local `npm run check`: **222 files / 2,120 tests pass**, production build passes.
Format, design-token gate, lint (zero errors; the existing prisma.config.ts warning),
TypeScript, complete tests and build all pass after the bilingual-name regression fix.
CI status and the final commit are reported in the Builder PR comment.

## 28 November — fix round 2, review 7237737479

Read the comment from GitHub and verified its actual author is FATTY-BAMBA. Built the
specified paper-sheet design. The shared standalone frame uses Paper, existing layout
and type tokens, a replaceable decorative BrandMark, a frame-only segmented language
switch and a footer. The workspace shell and its language switch are unchanged. Mobile
at 600px and below removes the sheet border/shadow and top-aligns scrollable content.

Sign-in now replaces the email step with the code step, changes its single h1, keeps the
typed address only in component state, and moves focus on step changes. Field owns email
and code errors; Notice owns query/429/unavailable errors and the unchanged neutral
sentence. The countdown sits outside the resend label and is not a live region. Only
the activated control shows busy. No initial autofocus. Mode both alone renders the test
strip; mode real has no badge, sample sentence or sample-person link. No-access has its
own title, and long firm names wrap in full-width secondary buttons.

No server auth request, limit, expiry, neutral sentence or timing rule changed. A direct
before/after comparison confirms **every pre-existing string in both languages is
byte-for-byte unchanged**. New regression tests cover mode visibility, language semantics,
focus, busy labels, field errors, notices, neutral copy and query-error localization.
Existing font tests retain their assertions for v1 and separately check the Google v2 face.

### Google branding application

Official source checked 28 November:
https://developers.google.com/identity/branding-guidelines

| Item | Applied value |
| --- | --- |
| Light fill | #FFFFFF |
| Inside border | #747775, 1px, border-box |
| Text | #1F1F1F |
| Typeface | Google Sans Medium 500, 14px / 20px |
| Web padding | 12px before mark and after text; 10px mark/text gap |
| Mark | Standard-colour gradient G, 20px, unmodified official asset on white |
| Button | Rectangular 4px radius; existing 44px control height; full sheet width |

Values use named Google-only tokens. Medium 500 is the guideline's scoped exception to
the app's normal weights. The unchanged 4× PNG comes from Google's own asset bundle;
its surrounding icon-button border/padding is outside a centred 20px window, without
changing the G. Source/provenance is in public/brand/google/README.md. Google Sans is
self-hosted under SIL OFL 1.1; the official fixed-label WOFF2 subset is 3,056 bytes,
pinned by URL/size/SHA-256 in the font manifest. Chinese glyphs use the existing local
Noto Sans TC fallback; Google Sans does not supply that label's Chinese glyphs. The browser
loads no external font, script or mark. Font files are under v2 with immutable caching;
v1 remains unchanged. Lock geometry is from Lucide 0.468.0 under its existing licence.

### Provisional and not verified

The sheet shadow, placeholder brand mark and **all ten new copy-table strings** from
7237737479 were confirmed on 28 November in 7241467162, subject to the two English
owner-wording replacements in round 3. Earlier provisional points
remain listed above. No hosted work, provider sign-in, production verification or physical
phone testing. Hosted acceptance waits for the Product Director. No paid evaluation and
no Test site workflow. PR #85 stays draft.

### Round 2 verification and screenshots

Final `npm run check` passes: **223 files / 2,128 tests**, format, design-token gate,
lint (zero errors; existing prisma.config.ts warning), TypeScript and production build.
New-head CI result is recorded in the Builder PR report.

Local production-build Playwright checks use disposable synthetic PostgreSQL data and a
local email transport; Google/Resend network calls are blocked. Both languages pass at
1280px, 390px and 320px with no horizontal overflow, including long firm names. Native
Chrome 200% browser zoom was checked at a 1280px window (640 CSS pixels, devicePixelRatio
2), in both languages, without horizontal overflow. Keyboard order is languages, Google,
email, send, sample link; step changes focus code/email, without initial autofocus.
No external browser assets or browser JavaScript errors were observed. Real mode omits
the sample badge, sentence and link. Query-error localization changes with page language.
Google button computed values match the table above, including loaded local font.

The 429 screenshot uses a local intercepted response; invalid email/code and synthetic
OTP sign-in/firm selection exercise the local server. This is local evidence, not hosted
acceptance or real-provider delivery. Screenshot data is synthetic.

| Screen | English 1280 | English 390 | 繁中 1280 | 繁中 390 |
| --- | --- | --- | --- | --- |
| Step 1 | [Image](screenshots/round-2/en-step-1-1280.png) | [Image](screenshots/round-2/en-step-1-390.png) | [Image](screenshots/round-2/zh-TW-step-1-1280.png) | [Image](screenshots/round-2/zh-TW-step-1-390.png) |
| Step 2, countdown running | [Image](screenshots/round-2/en-step-2-1280.png) | [Image](screenshots/round-2/en-step-2-390.png) | [Image](screenshots/round-2/zh-TW-step-2-1280.png) | [Image](screenshots/round-2/zh-TW-step-2-390.png) |
| Invalid email | [Image](screenshots/round-2/en-invalid-email-1280.png) | [Image](screenshots/round-2/en-invalid-email-390.png) | [Image](screenshots/round-2/zh-TW-invalid-email-1280.png) | [Image](screenshots/round-2/zh-TW-invalid-email-390.png) |
| Invalid code | [Image](screenshots/round-2/en-invalid-code-1280.png) | [Image](screenshots/round-2/en-invalid-code-390.png) | [Image](screenshots/round-2/zh-TW-invalid-code-1280.png) | [Image](screenshots/round-2/zh-TW-invalid-code-390.png) |
| 429 | [Image](screenshots/round-2/en-limited-1280.png) | [Image](screenshots/round-2/en-limited-390.png) | [Image](screenshots/round-2/zh-TW-limited-1280.png) | [Image](screenshots/round-2/zh-TW-limited-390.png) |
| Google account error | [Image](screenshots/round-2/en-google-account-1280.png) | [Image](screenshots/round-2/en-google-account-390.png) | [Image](screenshots/round-2/zh-TW-google-account-1280.png) | [Image](screenshots/round-2/zh-TW-google-account-390.png) |
| No access | [Image](screenshots/round-2/en-no-access-1280.png) | [Image](screenshots/round-2/en-no-access-390.png) | [Image](screenshots/round-2/zh-TW-no-access-1280.png) | [Image](screenshots/round-2/zh-TW-no-access-390.png) |
| Choose firm | [Image](screenshots/round-2/en-choose-firm-1280.png) | [Image](screenshots/round-2/en-choose-firm-390.png) | [Image](screenshots/round-2/zh-TW-choose-firm-1280.png) | [Image](screenshots/round-2/zh-TW-choose-firm-390.png) |
| Step 1, real mode | [Image](screenshots/round-2/en-real-step-1-1280.png) | [Image](screenshots/round-2/en-real-step-1-390.png) | [Image](screenshots/round-2/zh-TW-real-step-1-1280.png) | [Image](screenshots/round-2/zh-TW-real-step-1-390.png) |

## 29 November — fix round 3, review 7241467162

Verified the review's actual author as FATTY-BAMBA. Product Director confirmations on
28 November: Paper (including shadow) is for quotes and standalone sign-in sheets only;
the single-component placeholder mark ships; the ten round-2 strings stand except the
two English owner replacements below; Google sign-in accepts Gmail/Google Workspace only.
These points are no longer provisional. The **new no-job warning and English owner wording**
are provisional, awaiting Product Director confirmation before merge.

Hosted pass 1 on 923adac is **reported by the reviewer**, not performed by this agent:
People list/dialogs/deactivate/reactivate worked in both languages; audit payloads held
membershipId only. Hosted local fonts/G loaded; uninvited neutral flow, wrong-code error
and focus changes worked without user/account/session creation. Hosted phone width was
not checked; Product Director's own Google and OTP sign-ins remain pending after this round.

Implemented all eight items: zero inline padding for the address-row change-email control;
step-two 4xx/INVALID errors attach to code; server passes the footer year; non-owner empty
job lists start open with a nonblocking warning; per-job flags derive from roleBundle and
are cleared in the client and sanitized transactionally on invite/update/access/role changes;
neutral Chinese deactivation confirmation; only the pressed person-dialog control gets a
busy label; the two English sign-in sentences use owner.

| Role | Actual costs option | Action creation option |
| --- | --- | --- |
| Owner | No per-job controls; all jobs | No per-job controls; all jobs |
| Project manager | No | Yes |
| Finance | Yes | Yes |
| Viewer | No | No |

No hosted work or paid evaluation. Hosted acceptance and real provider sign-ins await the
Product Director; PR stays draft. Local checks and screenshots are recorded below.

### Round 3 local verification

Regression coverage includes a Viewer invite and update with both submitted flags true,
then promotion to Project manager: persisted flags remain false. Finance can save both;
a later Viewer role change clears both. UI tests exercise warning removal, role-specific
controls, clearing flags on role changes, reactivation busy wording, silent resend/INVALID
errors, and a supplied footer year different from the browser's year. Existing denial tests
remain in the full suite. The first local full run exposed a duplicate request ID in the
new test setup; the test now models separate mutations with distinct request IDs.

### Round 3 screenshots

Local production build, disposable synthetic database and fake local mail, no provider
network. Five requested states in both languages at 1280 and 390. The edit-dialog fixtures
have exactly one assigned job. No action on the hosted site was performed.

| Screen | English 1280 | English 390 | 繁中 1280 | 繁中 390 |
| --- | --- | --- | --- | --- |
| Step 2 address row | [Image](screenshots/round-3/en-step-2-1280.png) | [Image](screenshots/round-3/en-step-2-390.png) | [Image](screenshots/round-3/zh-TW-step-2-1280.png) | [Image](screenshots/round-3/zh-TW-step-2-390.png) |
| Invite opens with no jobs | [Image](screenshots/round-3/en-invite-1280.png) | [Image](screenshots/round-3/en-invite-390.png) | [Image](screenshots/round-3/zh-TW-invite-1280.png) | [Image](screenshots/round-3/zh-TW-invite-390.png) |
| Viewer, one job | [Image](screenshots/round-3/en-viewer-1280.png) | [Image](screenshots/round-3/en-viewer-390.png) | [Image](screenshots/round-3/zh-TW-viewer-1280.png) | [Image](screenshots/round-3/zh-TW-viewer-390.png) |
| Project manager, one job | [Image](screenshots/round-3/en-project-manager-1280.png) | [Image](screenshots/round-3/en-project-manager-390.png) | [Image](screenshots/round-3/zh-TW-project-manager-1280.png) | [Image](screenshots/round-3/zh-TW-project-manager-390.png) |
| Deactivate confirmation | [Image](screenshots/round-3/en-deactivate-1280.png) | [Image](screenshots/round-3/en-deactivate-390.png) | [Image](screenshots/round-3/zh-TW-deactivate-1280.png) | [Image](screenshots/round-3/zh-TW-deactivate-390.png) |

Final local `npm run check`: **223 files / 2,134 tests pass**, production build passes.
Format, design-token gate, TypeScript and lint pass (zero errors; existing prisma.config.ts
warning). Local browser checks pass for both languages at 1280/390: no page or dialog
horizontal overflow; zero address-button inline padding; empty job list open with warning;
assigned Viewer has no optional flags; assigned Project manager has only action creation;
Chinese confirmation uses the specified neutral sentence. All 20 screenshots were captured.
New-head CI result is recorded in the Builder PR report. No hosted work or paid evaluation.

## 29 November — fix round 4, review 7252330211

Verified the review's author is FATTY-BAMBA. All new wording and layout are **provisional,
awaiting Product Director confirmation before merge**. This round is explicitly authorized.

Reviewer-reported hosted pass on 9bfd2e9: invitation/code emails reached the Director's
Gmail inbox after the hosted key was corrected; Google joined the membership with an
id-only audit, no provider token and exactly 30-day session; OTP worked and was consumed;
sign-out removed the session; Project manager saw five assigned jobs and got 404 for an
unassigned job and People. This is reviewer evidence, not agent-hosted testing.

Implemented items 1–7: page-level result Notices and resend actions; warning badge on
unsent invitations; fixed dialog title/actions around a scrollable body; initial assignments
first, open jobs then collapsed COMPLETE jobs; bilingual search above eight jobs; persistent
selection counts; top error/reload or focused duplicate email error; ended-session redirect;
bounded mail diagnostics and HTML/text templates; no new-session IP/user-agent storage.

### Item 4 — other forms (read-only inspection)

- New job and stage actions return unavailable for missing context and failed for caught
  server failures; their useActionState forms do not implement the new People-specific
  expired-session redirect or stale-call reload notice.
- Client details and firm-list settings return UNAVAILABLE without context; client action
  calls in transitions lack a local rejected-call catch, so thrown transport/stale-action
  errors can reach the nearest React error boundary.
- Quote draft/issue, site address and firm details similarly return UNAVAILABLE (or null
  for some reads) without context. Several server paths catch failures as unavailable,
  while client mutation transitions generally have no dedicated stale-call reload UI.
  PDF download separately catches errors and displays unavailable.
- Protected page navigation still uses requirePageIdentity, which redirects an ended
  real session. No other form was changed in this round. This is code inspection, not
  a claim that every failure combination was clicked through.

People now gets a distinct SIGNED_OUT outcome and navigates to the page-language sign-in
with returnTo=/[locale]/settings/people. Rejected calls and UNAVAILABLE show the provisional
stale notice/reload; only INVALID retains the input-rejection sentence.

### Item 7 — session minimization

No application reader uses session IP/user-agent; rate limits inspect request headers.
The existing session-create hook returns both fields as null, including on new Google/OTP
sessions. Existing nullable columns need no schema change. No old/hosted rows were rewritten.
The local OTP integration sends synthetic IP/browser headers and asserts both stored fields
are null, while preserving session, invitation, code and access checks.

### Email and privacy

Resend failures log one JSON line with kind, HTTP status and bounded provider name, or
no-response timeout/network; no addresses, subjects, bodies, key or provider message.
Tests assert exact safe log fields. Templates use one token-mirroring literal palette,
inline styles, a 560px table column (including Outlook conditional wrapper), no remote
assets/tracking, escaped firm/inviter/role values, and unchanged subjects. Code requires
exactly six ASCII digits. Text follows HTML content order. Code mail intentionally contains
no firm/inviter fields. Operations documentation cites Resend's own error reference.

No hosted work, Test site workflow or paid evaluation. Hosted acceptance of this round
and actual new-template Gmail/Outlook rendering remain for the Product Director. Browser
email renders below are local Chromium evidence, not actual inbox/client compatibility.

### Round 4 screenshots and mail artifacts

Local Playwright uses a disposable synthetic database with 40 jobs (two open, 38 completed)
and fake local mail. The job-picker screenshot scrolls only the dialog body so search,
completed grouping and the fixed action bar can be inspected. Search is exercised using
the other language's name. The stale screenshot uses an aborted local action request;
ended-session behavior deletes only the disposable local session. No production data.

| Screen | English 1280 | English 390 | 繁中 1280 | 繁中 390 |
| --- | --- | --- | --- | --- |
| Sent notice | [Image](screenshots/round-4/en-sent-1280.png) | [Image](screenshots/round-4/en-sent-390.png) | [Image](screenshots/round-4/zh-TW-sent-1280.png) | [Image](screenshots/round-4/zh-TW-sent-390.png) |
| Failed-mail warning | [Image](screenshots/round-4/en-warning-1280.png) | [Image](screenshots/round-4/en-warning-390.png) | [Image](screenshots/round-4/zh-TW-warning-1280.png) | [Image](screenshots/round-4/zh-TW-warning-390.png) |
| Invited row with warning badge and resend | [Image](screenshots/round-4/en-invited-row-1280.png) | [Image](screenshots/round-4/en-invited-row-390.png) | [Image](screenshots/round-4/zh-TW-invited-row-1280.png) | [Image](screenshots/round-4/zh-TW-invited-row-390.png) |
| Forty-job invite dialog | [Image](screenshots/round-4/en-forty-jobs-1280.png) | [Image](screenshots/round-4/en-forty-jobs-390.png) | [Image](screenshots/round-4/zh-TW-forty-jobs-1280.png) | [Image](screenshots/round-4/zh-TW-forty-jobs-390.png) |
| Completed-job search | [Image](screenshots/round-4/en-completed-search-1280.png) | [Image](screenshots/round-4/en-completed-search-390.png) | [Image](screenshots/round-4/zh-TW-completed-search-1280.png) | [Image](screenshots/round-4/zh-TW-completed-search-390.png) |
| Duplicate email field error | [Image](screenshots/round-4/en-duplicate-1280.png) | [Image](screenshots/round-4/en-duplicate-390.png) | [Image](screenshots/round-4/zh-TW-duplicate-1280.png) | [Image](screenshots/round-4/zh-TW-duplicate-390.png) |
| Out-of-date / connection error | [Image](screenshots/round-4/en-stale-1280.png) | [Image](screenshots/round-4/en-stale-390.png) | [Image](screenshots/round-4/zh-TW-stale-1280.png) | [Image](screenshots/round-4/zh-TW-stale-390.png) |

| Email | English 600 | English 360 | 繁中 600 | 繁中 360 |
| --- | --- | --- | --- | --- |
| Invitation | [Image](screenshots/round-4/en-invitation-email-600.png) | [Image](screenshots/round-4/en-invitation-email-360.png) | [Image](screenshots/round-4/zh-TW-invitation-email-600.png) | [Image](screenshots/round-4/zh-TW-invitation-email-360.png) |
| Code | [Image](screenshots/round-4/en-code-email-600.png) | [Image](screenshots/round-4/en-code-email-360.png) | [Image](screenshots/round-4/zh-TW-code-email-600.png) | [Image](screenshots/round-4/zh-TW-code-email-360.png) |

HTML and text artifacts are in [emails](emails). The Builder report also pastes all four text parts.

Final `npm run check`: **225 files / 2,143 tests pass**, production build passes. Format,
design-token gate, TypeScript and lint pass (zero errors; existing prisma.config.ts warning).
Local browser passes in both languages: saved/failed-mail notices, invited row warning and
resend (including immediate rate-limit response), 40-job ordering/search, fixed action bar,
duplicate focus, stale reload notice, and actual ended-session returnTo. No horizontal
overflow at 1280/390. Both emails rendered locally at 600/360. Thirty-six screenshots
and four HTML/text pairs are committed. CI result is in the Builder report.

## Round 4 completion — items 8–10, reviews 7252720252 / 7252360278

Verified both comments' actual author as FATTY-BAMBA. Items 1–7 remain accepted at d4807b7;
these three items complete the same round. No hosted work or paid evaluation.

- A bare STRIDEBRAIN_MAIL_FROM becomes StrideBrain <address>; a valid full Name <address>
  stays byte-for-byte unchanged. Invalid settings fail with the variable name, never its
  value. STRIDEBRAIN_MAIL_REPLY_TO accepts one plain address only. Regression inputs also
  cover multiple recipients, malformed domains, extra text and header control characters.
- Job access has one visible heading; its fieldset legend remains screen-reader-only.
  The fieldset border/padding is removed and the existing layout gap separates the list.
- Both email templates emit lang="en" or lang="zh-Hant". Updated HTML artifacts include
  the language; text and visible mail design do not change.

Four focused sender cases:

1. sender case 1: bare address is sent as StrideBrain <address>
2. sender case 2: full Name <address> is preserved exactly
3. sender case 3: invalid sender fails naming only STRIDEBRAIN_MAIL_FROM
4. reply-to case 4: one plain address only; invalid values name only STRIDEBRAIN_MAIL_REPLY_TO

Screenshots: [English 1280](screenshots/round-4-finish/en-jobs-1280.png) ·
[繁中 1280](screenshots/round-4-finish/zh-TW-jobs-1280.png).
Hosted acceptance remains with the Product Director; PR #85 stays draft.

Completion checks: `npm run check` passes **226 files / 2,147 tests**, including build,
format, design tokens and TypeScript. Lint has zero errors and the existing prisma.config.ts
warning. The four sender cases above all pass (verbose focused output). Local browser
checks confirm the actual mail adapter receives StrideBrain <sender@example.invalid>,
the fieldset border is 0px, the legend uses absolute positioning plus inset(50%) clipping,
and neither language overflows at 1280. Both screenshots were visually inspected.
Updated HTML artifacts carry the language attributes. New-head CI is in the Builder report.
No hosted mail delivery or screen-reader audio testing was performed.
