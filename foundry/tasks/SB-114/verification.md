# SB-114 verification

[Issue #114](https://github.com/FATTY-BAMBA/StrideBrain/issues/114) · [Draft PR #120](https://github.com/FATTY-BAMBA/StrideBrain/pull/120) · base `58efa28`

## Decisions

[Owner answer 8140221114](https://github.com/FATTY-BAMBA/StrideBrain/pull/120#issuecomment-8140221114) confirms the saved-draft wording and the two-tab print order. The two provisional decisions below await the Product Director on the test site.

- The next step stands alone immediately below the tabs on Overview, left-aligned on desktop and full width at 390px.
- The interior comparison link stays secondary even on a job without a next step.

## Local checks

`npm run check` passed with Node 24, local synthetic PostgreSQL and `VITEST_MAX_WORKERS=1`. Formatting, design tokens, lint, typechecking, 288 files with 2,533 passing tests, production build, exact database-trip counts and all ten timing checks passed. Job remains at 39 trips. The existing anonymous-default-export warning in prisma.config.ts remains.

The full run included all 11 HTTP/browser tests. The page sweep reported no defects. An earlier geometry check caught Ask hidden on the ticket. The ticket and the tabs now share the Overview route check. The title, Ask and tab positions passed the original one-pixel tolerance, including the ticket.

## Local evidence

Synthetic Chengguang owner, local Next server with AI disabled and no file store, Playwright Chromium. Each image covers the full page. Screenshot capture suppresses the Next development indicator. To recapture, set `SB114_SCREENSHOTS=1` for the order overview case in `tests/quote-comparison/http-postgres.test.ts` with the local test database and Chromium configured.

| View | 繁中 desktop | 繁中 phone | English desktop | English phone |
| --- | --- | --- | --- | --- |
| No quote · CG-ORDER-003 | [1440px](screenshots/zh-TW-empty-1440.png) | [390px](screenshots/zh-TW-empty-390.png) | [1440px](screenshots/en-empty-1440.png) | [390px](screenshots/en-empty-390.png) |
| Approved · CG-ORDER-001 | [1440px](screenshots/zh-TW-approved-1440.png) | [390px](screenshots/zh-TW-approved-390.png) | [1440px](screenshots/en-approved-1440.png) | [390px](screenshots/en-approved-390.png) |
| Blocked · CG-ORDER-006 | [1440px](screenshots/zh-TW-blocked-1440.png) | [390px](screenshots/zh-TW-blocked-390.png) | [1440px](screenshots/en-blocked-1440.png) | [390px](screenshots/en-blocked-390.png) |
| Ticket · CG-ORDER-001 | [1440px](screenshots/zh-TW-ticket-1440.png) | [390px](screenshots/zh-TW-ticket-390.png) | [1440px](screenshots/en-ticket-1440.png) | [390px](screenshots/en-ticket-390.png) |

## What the checks cover

- Header stage change from Quote to Inquiry and back, including the list after both saves. Delivery date and decision parity across the seven sample print orders. Viewers get status without amounts. A foreign order is unavailable.
- Draft labels, secondary comparison link, issued quote amount and acceptance decision. The orders list and Home retain their own wording.
- Chromium checks the two print tabs, ticket context and current tab, the facts disclosure, horizontal overflow, newest version, action styles, file metadata and addition of a synthetic HTTPS link with its external warning. The synthetic PDF fixture has 604 bytes and displays as 1 KB.
- The picker is exercised with local File objects. The small PDF uses a simulated signed PUT. The 40 MB test uses a simulated TUS transport and checks interruption, resume and finalization. The existing artwork transaction tests cover approval and role limits.

## Waiting for the Product Director

Hosted acceptance, real storage upload/download including a 40 MB transfer, and manual checks as the print manager and design manager remain outstanding. No hosted changes, Test site workflow or paid evaluation. Remote CI is separate from local verification. Keep the PR in draft.
