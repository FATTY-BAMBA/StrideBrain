# Verification — SB-112

## Scope and authority — 11 December 2026

Started from merged main `e9a3bd0` in one draft PR, #115. Read AGENTS.md, the live
issue, architecture/decision guidance and owner-authored answer **7609791708**.
The answer confirms **no fixture changes** and exact static picker role labels.
This is the initial build, not a fix round.

## Built

- Shared `companyWords` dictionary accessor, request-cached server adapter and
  layout client provider. UI copy uses the firm's noun without process-global
  company state. A source guard rejects raw dictionary calls in UI code; the HTTP
  guard inspects rendered text and accessible labels in both languages. Existing
  pure formatting helpers keep explicit company input where needed.
- Role names and interpolation tokens survive wording. Stored names, descriptions
  and amounts do not pass through the dictionary layer. Redundant call-site
  dictionary wrappers removed; design-template wording remains unchanged.
- Client stages use `templateStageGroups`, the same source as the orders list.
- Exact Actions wording, empty Home lessons hidden (read failures remain visible),
  Settings AI on/off, model in a closed diagnostics disclosure, existing AI-data
  link retained. Google remains named on the AI-data page. A denied settings read
  shows the existing unavailable message rather than claiming AI is off.
- Confirmed static picker labels and all-six-role alignment tests in both languages.
- Locale-aware label colons and optional parentheses, including client details,
  artwork uploader, production ticket, comparison and review labels.

No schema, fixture, permission, financial calculation, model instruction or stored
record changes. No CSS/layout changes beyond the explicitly requested removal of
the empty lessons block and model disclosure. No work on later issues.

## Local verification

- Expanded existing HTTP route sweep: Horizon owner and Viewer plus print owner,
  both languages. The final focused sweep reported **zero defects**. Stored names
  and official role names are exempt from the wording guard; raw internal labels
  are not. The guard found and led to fixing the inline Home stage-navigation
  label.
- Local Chromium interactive check passed in both languages: Home, quotes, client,
  Settings, Actions, order overview, Members and invite dialog; no page errors.
  Uses real local Next, signed synthetic sessions and isolated PostgreSQL. No
  invite was submitted, no email sent and no hosted system used.
- **16 synthetic desktop screenshots** captured. Visually inspected zh-TW Home,
  client, Settings and invite, and English order and quotes. The demo line reads
  “Synthetic demo data for Business cards” with no braces, and the invite retains
  專案經理 while job access uses 訂單.
- Unit regressions cover shared access, both languages, role/placeholder safety,
  independent company renders, preserved record names, static picker roles,
  punctuation, AI status/diagnostics and empty versus unavailable lessons.
- Full `npm run check`: **passed (exit 0)** on Node 24.18.1 in the local Docker
  environment: formatting, design tokens, lint, TypeScript, **2,442 tests across
  282 files**, production build, database-trip checks and request timing. All ten
  timing budgets, spans, log cardinality, model and after-work assertions passed.
  Quote draft save/render remains 144 database trips. Existing non-failing
  `prisma.config.ts` anonymous-default-export lint warning remains.
- Final focused regressions: **29/29**. `git diff --check` passed. GitHub CI is
  pending the implementation push; no CI pass is claimed here.

Initial local iterations caught a Home hook initialization order error, old
empty-lessons expectations, a test cookie setup error, and two lint findings. They
were corrected without relaxing application gates. The new copy test was renamed
to `.test.ts` to match the suite's existing include pattern before the final run.
The first completed full test run found four failures: two page tests needed an
explicit runtime-context stub, a new dictionary test included internal keys, and
the optional wording read bypassed an existing page failure handler. Fixed those
and kept invalid-locale rejection before the wording read; the focused regression
run passed **29/29**. No failed or interrupted run is counted as a full pass.

## Screenshots

| Screen   | English                                      | 繁中                                               |
| -------- | -------------------------------------------- | -------------------------------------------------- |
| Home     | [en](screenshots/print-en-home-1440.png)     | [zh-TW](screenshots/print-zh-TW-home-1440.png)     |
| Quotes   | [en](screenshots/print-en-quotes-1440.png)   | [zh-TW](screenshots/print-zh-TW-quotes-1440.png)   |
| Client   | [en](screenshots/print-en-client-1440.png)   | [zh-TW](screenshots/print-zh-TW-client-1440.png)   |
| Settings | [en](screenshots/print-en-settings-1440.png) | [zh-TW](screenshots/print-zh-TW-settings-1440.png) |
| Actions  | [en](screenshots/print-en-actions-1440.png)  | [zh-TW](screenshots/print-zh-TW-actions-1440.png)  |
| Order    | [en](screenshots/print-en-order-1440.png)    | [zh-TW](screenshots/print-zh-TW-order-1440.png)    |
| People   | [en](screenshots/print-en-people-1440.png)   | [zh-TW](screenshots/print-zh-TW-people-1440.png)   |
| Invite   | [en](screenshots/print-en-invite-1440.png)   | [zh-TW](screenshots/print-zh-TW-invite-1440.png)   |

## Not verified

Hosted acceptance waits for the Product Director. No hosted deployment, database
operation, Test site workflow or paid evaluation. No physical-device, Safari or
Firefox check, nor an exhaustive assistive-technology audit. The new screenshots
show the print firm's empty quote list; populated-table copy is checked at the
shared dictionary boundary. PR stays draft; #107 remains on hold.
