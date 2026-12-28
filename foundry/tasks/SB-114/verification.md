# SB-114 verification

[Issue #114](https://github.com/FATTY-BAMBA/StrideBrain/issues/114) · [Draft PR #120](https://github.com/FATTY-BAMBA/StrideBrain/pull/120) · base `58efa28`

## Decisions

[Owner answer 8140221114](https://github.com/FATTY-BAMBA/StrideBrain/pull/120#issuecomment-8140221114) confirms the saved-draft wording and the two-tab print order. The first placement decision remains provisional until Product Director review. [Fix round 1](https://github.com/FATTY-BAMBA/StrideBrain/pull/120#issuecomment-8142039113) replaces the earlier comparison placement.

- The next step appears first immediately below the tabs on Overview, left-aligned on desktop and full width at 390px.
- The secondary comparison link follows on the same row or starts the row on its own. At 390px the actions stack at full width.

## Initial local checks at `616f401`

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

## Fix round 1

The 13 focused checks passed. Full `npm run check` passed locally with Node 24, synthetic PostgreSQL and one Vitest worker. All 2,535 tests across 288 files passed, including 11 HTTP/browser tests. Formatting, design tokens, lint, typechecking, production build, exact database trips and all ten timing checks passed. The existing Prisma config warning remains. The four unchanged ticket images are from the initial build.

- Removed the separate status query. Overview takes status only from the authorized commercial read. The PostgreSQL Viewer test checks that the status property is absent. Both languages have a rendered denial test.
- Chromium measures the next step and comparison link on a design project with a saved draft. [Desktop](screenshots/en-actions-1440.png) and [phone](screenshots/en-actions-390.png).
- The edit panel uses the shared form width and grid. Chromium checks the 16px gap, width, number of columns and overflow. [繁中 desktop](screenshots/zh-TW-edit-1440.png) · [繁中 phone](screenshots/zh-TW-edit-390.png) · [English desktop](screenshots/en-edit-1440.png) · [English phone](screenshots/en-edit-390.png).
- Both artwork headings and both badges must align to within 1px in approved and blocked orders. The shared empty state inside a panel leaves spacing to the panel. Chromium checks that the standalone artwork empty state retains its border and padding.
- Upload tests check that the chosen name survives a resumable interruption and disappears after save or cancellation.

### Item 7 · same fix round

[Reviewer confirmation](https://github.com/FATTY-BAMBA/StrideBrain/pull/120#issuecomment-8143511207) adds the [removal confirmation](https://github.com/FATTY-BAMBA/StrideBrain/pull/120#issuecomment-8142144205) to round 1. The shared dialog identifies the version and warns that deletion is irreversible. Permissions, approved-file protection, server action and audit are unchanged.

- Chromium checked the version, focus on Cancel and Escape dismissal in English and 繁中 at 1440px and 390px.
- Component tests checked both translations, no request on open, Cancel or Escape, one request for the selected version on confirmation, disabled controls while pending, direct retry and permission denial. The component tests simulate the server action. No hosted files were removed.
- `npm run check` passed with 2,539 tests in 288 files, the production build and all ten trip and timing budgets.

## What the checks cover

- Header stage change from Quote to Inquiry and back, including the list after both saves. Delivery date and decision parity across the seven sample print orders. Viewers get restricted text without the quote status, amount or Open quote link. A foreign order is unavailable.
- Draft labels, secondary comparison link, issued quote amount and acceptance decision. The orders list and Home retain their own wording.
- Chromium checks the two print tabs, ticket context and current tab, the facts disclosure, horizontal overflow, newest version, action styles, file metadata and addition of a synthetic HTTPS link with its external warning. The synthetic PDF fixture has 604 bytes and displays as 1 KB.
- The picker is exercised with local File objects. The small PDF uses a simulated signed PUT. The 40 MB test uses a simulated TUS transport and checks interruption, resume and finalization. The existing artwork transaction tests cover approval and role limits.

## Waiting for the Product Director

The Reviewer reported successful hosted uploads at `616f401` for a 613-byte PDF and a 41.9 MB PDF. That test predates these fixes. Hosted acceptance of this revision, the print manager walkthrough and the provisional placement under the tabs await the Product Director. No hosted work or paid evaluation by the Builder. Remote CI is separate from local verification. Keep the PR in draft.
