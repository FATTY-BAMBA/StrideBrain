# Verification — Part 2

## Scope and decisions — 13 December 2026

Built from merged main `2ea90ca` on `build/sb-113-one-look-part-two`, draft PR #118. Part 1 evidence remains in `part-one-verification.md` and the original screenshot folder.

Owner answers 7665114409 and 7665260150 resolve the clarification questions; neither is provisional or a fix round. This is the initial Part 2 build, with zero fix rounds used.

- Shared native-GET ListToolbar standardizes existing controls only: orders search then stage chips, Quotes status, Prices/Clients search, no Members toolbar. Dropdowns submit when selected; without JavaScript the Filter button remains. Text search uses Enter/Search only.
- FormGrid gives two columns from 720px and one below, full-width long text, language-first names and consistent optional markers. Read-only client/company/template details use FactsList.
- Shared worded Badge tones cover membership, artwork and production states; artwork names remain full opacity. EmptyState distinguishes initial and filtered lists and uses existing actions only.
- Screen dates use numeric date/24-hour time in the firm's timezone; date-only strings remain unchanged. File sizes follow the confirmed binary units and half-up rounding, including all nine requested fixtures.
- Every record tab rule spans the same main-area width. Prices stack at 390px with the latest price visible.
- Company timezone is projected in the existing catalog read, without another database command, and excluded from the catalog revision. A regression test verifies this for both read paths.
- No migrations, seed changes, new dependencies, routes, search contracts, financial logic or AI instructions. Generated PDFs, quote paper and issued snapshots are unchanged.

## Local verification

`npm run check` passed in the local Node 24/PostgreSQL container: format, design-token gate, lint, typecheck, 287 test files / 2,503 tests, production build, database-trip budgets and all ten request-timing budgets. The existing Prisma configuration lint warning remains.

After the full check, visual inspection found a search icon positioned against the old wrapper. The final change is two CSS selectors plus a browser bounding-box regression assertion. Format/design checks passed again; the HTTP/browser suite (10/10 tests) and production build passed again. No application or database behavior changed after the full check.

Focused unit checks passed for toolbar behavior, optional markers, language order, readonly facts, badge tones, file/date formatting and unchanged catalog revision. Browser verification completed the full inventory sweep, dropdown auto-submit and Back, no-JavaScript GET forms, row links, keyboard disclosure, stable headers/tabs, two/one-column forms and mobile overflow assertions.

[Local screenshot gallery](screenshots-part-two/README.md): 96 synthetic Chromium captures (91 indexed zh-TW route/viewport captures, four English pages and standalone identity). The index records routes, final URLs, HTTP status and layout measurements. Representative mobile Prices, company form full-width quote tabs and English Orders were visually inspected.

## Not verified / limits

- Hosted acceptance is waiting for the Product Director; PR stays draft. No hosted deployment, migration, seeding, settings change or Test site workflow.
- No paid evaluation; the assistant behavior and model instructions did not change.
- Screenshots and browser behavior were checked in local Chromium, not Safari/Firefox or a physical phone. Not every possible persisted empty/error state has a separate screenshot; component and application tests cover those branches.
- The on-screen quote paper and generated-document formatting remain outside this screen-format sweep, as confirmed by the owner.

## Fix round 1 — reviewer 7669788559

Five requested fixes only:

1. Client input/select/textarea controls now use shared Field, including error association, optional labels and the existing validation limits. Field supports textarea. The browser scans new-job, client, company and template pages in both companies at 1440px/390px against the existing control height and radius tokens. The first scan also exposed Settings pricing-mapping selects at 43.78px; their existing rule now has the required control-default minimum.
2. Native GET remains authoritative. ListToolbar restores values from the URL on pageshow/popstate, removes empty form-data entries and clears pending state when restored. Quotes also canonicalizes an empty status on the server for no-JavaScript submissions. Regression: ISSUED → ACCEPTED → Back → Forward, then All statuses without a status parameter; no-JavaScript clearing is covered too.
3. ListToolbar owns the search icon, placeholder and screen-reader-only label. Orders, Clients and Prices use that field; Quotes retains its status-only control with an accessible hidden label. No new matching/query behavior.
4. Removed the district optional suffix from both dictionary entries. Tests require bare new-job dictionary field labels and one rendered optional marker, and scan rendered form labels for duplicates.
5. Company name/address/terms pairs are adjacent with the reader's language first. Read-only facts omit optional markers. The zh-TW role sentence now uses 管理員. Unit tests cover both languages and read-only text.

Final `npm run check` passed on Node 24/PostgreSQL with `VITEST_MAX_WORKERS=1`: format/design checks, lint/typecheck, 287 test files / 2,505 tests, production build, database-trip budgets and all ten request-timing budgets. No test or timing threshold was changed.

[Fresh round-1 screenshot gallery](screenshots-round-one/README.md): 20 synthetic screenshots, both companies’ client pages and all four toolbars at 1440px and 390px. The mobile client forms and one-row search presentation were visually inspected. CI for the upcoming push and hosted acceptance are not yet verified. Safari/Firefox and physical devices were not tested. No hosted work or paid evaluation. Hosted acceptance remains waiting for the Product Director; keep draft.

During verification, the first full run had 2,503 passing tests and two failures: the new form scan caught the pricing-mapping selects, and the unchanged concurrent-confirmation timing check recorded 892ms against its 800ms gate under two workers. The selects were corrected; the final full run uses one worker, without changing any timing threshold. The final browser regression also passed with the one-row search assertion at both widths.
