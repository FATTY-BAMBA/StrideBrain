# StrideBrain design system v1

This is the shared visual contract for every screen. Traditional Chinese comes first; every label has an English twin. Use plain CSS custom properties and the components in `src/components/ui/`. No utility framework, component library, icon package or CSS-in-JS dependency is required.

StrideBrain is for owners of small firms. Every screen and every answer must be easy and friendly, helping their day go better with less hassle. Use plain words instead of internal terms, names instead of codes, and show the thing the person asked for first.

## Rules

- A design value outside the tokens is a defect. Colour, typography, spacing, radii, control heights and the document shadow come from `src/styles/tokens.css`. Structural CSS (`grid`, `auto`, `0`, percentages, fractions, responsive breakpoints and intrinsic sizing) is not a design value. Never add new legacy tokens.
- One primary button per view: the main create, page-form save or issue action. Primary uses accent and only its hover uses accent-strong. Secondary uses canvas, line-control and ink; search and filter are secondary. Outline is for adding while primary is taken, approving, and next-step links. Quiet is for inline actions; danger for removal. A page form saves with primary; a block within a larger page saves with secondary. Full-width buttons belong only in narrow sheets or phone layouts.
- Every workspace page starts with PageHeader: context, title and actions. Top-level context is Workspace; child context links to its parent. Sibling Quotes and Prices both use Workspace. Record states sit beside the title as worded badges; stale state uses warning. Order tabs follow the header. The job layout owns an identical record header across every tab: parent-list context link followed by the record number, record-name h1, stage control (static for closed or read-only records), readiness badge, client description, delivery date when present in the template, and secondary Ask alone on its own left-aligned row. The production ticket links back to its order and marks Overview current. Tabs follow it. Each tab has its own first body row with an h2 and state badge at left, actions at right. Overview has no second title. Its next step, when present, is the only primary action. It sits immediately below the tabs, left-aligned on desktop and full width on phones. The secondary comparison link follows on the same left-aligned row, or starts that row when there is no primary. On phones both links stack at full width. Templates without internal review have only Overview and Quote tabs. The record tab rule spans the main area’s full width on every tab, including Quote, and never changes length between tabs. Actions wrap at narrow widths.
- Assistant answers use server-built record cards with named titles, quiet references, description-list rows and one source-page link; older answers retain their text view. Tables, forms and grouped facts use the shared flat Panel sheet. Home decisions and closed-job lessons use RowList on that same surface. Section headings sit above their sheets, separated by space, without a heavy rule.
- Status is a badge with words: 草稿 / Draft (neutral), 內部審查中 / In internal review (information), 已核發 / Issued (warning), 已接受 / Accepted (accent-soft), 定稿 / Final (ink reversed). The supplied colours vary in lightness and hue; words carry the meaning.
- Money and other compared table figures align right and use tabular numerals. FactsList values all start at the same column, including numeric values. Formatting and permission checks stay in their existing domain/application paths.
- Interactive elements are real buttons, links or form controls. Every keyboard target has a visible 3px focus ring. Text contrast is at least 4.5:1, control borders and icons at least 3:1. Icons use currentColor and always have adjacent text or an accessible name.
- Every screen has empty, loading and error states and a role-without-money view. Never hide unauthorized figures with CSS: omit them from the data as before.
- ListToolbar is an ordinary GET form. Search comes first, then existing filters, in one wrapping row. Search applies on Enter or the secondary Search button, never while typing. With JavaScript a dropdown submits when picked and its Filter button is hidden; without JavaScript the button remains visible. The address bar is the state, and Back restores it. Standardize existing controls only: orders search and stage chips, quotes status only, prices/client search; Members has no empty toolbar.

## Tokens

The following is the v1 token table. The CSS file is authoritative. Legacy tokens and their migration allowances have been removed; the design gate permits no raw-value baseline.

| Custom property     | Value                                                                               |
| ------------------- | ----------------------------------------------------------------------------------- |
| `--canvas`          | `#ffffff`                                                                           |
| `--surface-subtle`  | `#f4f6f5`                                                                           |
| `--ink`             | `#14211d`                                                                           |
| `--muted`           | `#5d6d67`                                                                           |
| `--line`            | `#e3e8e5`                                                                           |
| `--line-strong`     | `#b8c7c0`                                                                           |
| `--line-control`    | `#7f918a`                                                                           |
| `--accent`          | `#186b54`                                                                           |
| `--accent-strong`   | `#0f503f`                                                                           |
| `--accent-soft`     | `#dceee7`                                                                           |
| `--accent-tint`     | `#f4faf7`                                                                           |
| `--on-accent`       | `#ffffff`                                                                           |
| `--neutral-soft`    | `#eef1f0`                                                                           |
| `--neutral-ink`     | `#3f4d48`                                                                           |
| `--info-soft`       | `#e3edf9`                                                                           |
| `--info-ink`        | `#1d4f91`                                                                           |
| `--warning-soft`    | `#f5ead6`                                                                           |
| `--warning-ink`     | `#6b4409`                                                                           |
| `--danger`          | `#a3261d`                                                                           |
| `--danger-soft`     | `#fbebe9`                                                                           |
| `--focus`           | `#2b72d6`                                                                           |
| `--font-family`     | `Inter, "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif` |
| `--text-display`    | `32px`                                                                              |
| `--leading-display` | `1.3`                                                                               |
| `--weight-display`  | `700`                                                                               |
| `--text-title`      | `24px`                                                                              |
| `--leading-title`   | `1.4`                                                                               |
| `--weight-title`    | `700`                                                                               |
| `--text-section`    | `18px`                                                                              |
| `--leading-section` | `1.5`                                                                               |
| `--weight-section`  | `700`                                                                               |
| `--text-lead`       | `17px`                                                                              |
| `--leading-lead`    | `1.5`                                                                               |
| `--weight-lead`     | `600`                                                                               |
| `--text-body`       | `15px`                                                                              |
| `--leading-body`    | `1.6`                                                                               |
| `--weight-body`     | `400`                                                                               |
| `--text-table`      | `14px`                                                                              |
| `--leading-table`   | `1.6`                                                                               |
| `--weight-table`    | `400`                                                                               |
| `--text-caption`    | `13px`                                                                              |
| `--leading-caption` | `1.5`                                                                               |
| `--weight-caption`  | `400`                                                                               |
| `--space-4`         | `4px`                                                                               |
| `--space-8`         | `8px`                                                                               |
| `--space-12`        | `12px`                                                                              |
| `--space-16`        | `16px`                                                                              |
| `--space-24`        | `24px`                                                                              |
| `--space-32`        | `32px`                                                                              |
| `--space-40`        | `40px`                                                                              |
| `--space-48`        | `48px`                                                                              |
| `--radius-cell`     | `6px`                                                                               |
| `--radius-control`  | `10px`                                                                              |
| `--radius-ask`      | `12px`                                                                              |
| `--radius-pill`     | `999px`                                                                             |
| `--control-cell`    | `32px`                                                                              |
| `--control-chip`    | `36px`                                                                              |
| `--control-default` | `44px`                                                                              |
| `--control-ask`     | `56px`                                                                              |
| `--shadow`          | `0 2px 12px rgba(18, 45, 37, 0.06)`                                                 |
| `--rule-hairline`   | `1px`                                                                               |
| `--rule-section`    | `2px`                                                                               |
| `--focus-width`     | `3px`                                                                               |
| `--focus-offset`    | `3px`                                                                               |
| `--icon-size`       | `18px`                                                                              |
| `--sidebar-width`   | `248px`                                                                             |
| `--page-width`      | `1120px`                                                                            |
| `--content-width`   | `1500px`                                                                            |
| `--table-min-width` | `720px`                                                                             |
| `--form-width`      | `720px`                                                                             |
| `--list-width`      | `1280px`                                                                            |
| `--identity-width`  | `480px`                                                                             |
| `--filter-width`    | `480px`                                                                             |

Type roles: display 32/1.3/700 is reserved for the Home greeting; page title 24/1.4/700; section heading 18/1.5/700; lead 17/1.5/600; body 15/1.6/400; table/document 14/1.6/400; caption 13/1.5/400. Use only weights 400, 600 and 700. No new text is smaller than 13px. Use Inter first, then Noto Sans TC, then system Chinese fonts.

Space steps are 4, 8, 12, 16, 24, 32, 40 and 48px. Radius roles are none (0, for flat rows), cell (6px), control (10px), ask (12px) and pill (999px). Control heights are cell 32px, chip 36px, default 44px and ask 56px. The shadow belongs to the quote document and the standalone identity sheet (confirmed in review 7241467162), not record tables or the workspace shell. Layout dimensions have named tokens too; they are not extra spacing steps. The shared workspace page cap is `--page-width` (1120px); record/list pages use `--list-width` (1280px), workspace forms cap at `--form-width` (720px) under their title, and quotes use `--content-width` (1500px). All start at the main area’s left padding: caps extend right, no centred workspace pages. Title, tabs and first content block share that edge. Standalone identity sheets retain their centred `--identity-width` (480px); `/preview` is unchanged.

## Shared components

All these components are server components by default. URL-aware navigation, error retry and the pending filter notice need client behavior. Import each component directly from its file.

| Component    | Use                                                                                                                                                                                                                                             |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PageHeader` | Required context and title; optional description and actions. It emits the page's h1; within a record tab body it emits h2 under the layout's single h1.                                                                                        |
| `Button`     | A real button, safe default type `button`; forms specify `submit`. Variants: primary, secondary, outline, quiet, danger, strong. Supply action words; never use a clickable div.                                                                |
| `Field`      | A labelled input by default or `as="select"`; optional and locale add the shared optional marker. Supply a stable unique id, label and normal control props; hint/error IDs are connected through aria-describedby and errors set aria-invalid. |
| `Badge`      | Pass a worded label and tone, or a typed quote status, locale and company words.                                                                                                                                                                |
| `Table`      | Caption, headings and body rows in a focusable horizontal scroll region. Use `NameCell` for the row heading, `NumericCell` for figures and the record's linked name as the row's entry point.                                                   |
| `Notice`     | Information, warning or error. Information/warning use role=status; an error uses role=alert. Text says what happened and what the person can do.                                                                                               |
| `EmptyState` | A plain section with a heading, optional explanation and optional action, without a card.                                                                                                                                                       |
| `Icon`       | Copied Lucide geometry, 18px and 1.6px currentColor stroke. `decorative` requires adjacent words; standalone icons require a `label`. Licence and source release are adjacent.                                                                  |

`RecordsState` provides localized retry states for the Quotes and Clients error boundaries. Its client boundary reads only the URL locale and never fetches business data. `ListToolbar` keeps a native GET form, submits select changes with JavaScript and announces pending navigation; it does not intercept submission or fetch data. There is no route-level streaming loading boundary: the list must remain visible on an initial visit with JavaScript disabled. The shared UI module contains list layout, filter and paging styles.

SectionHeading renders an h2 in the section type scale without a rule, above its Panel, with optional secondary actions. The shared SectionHeading stylesheet owns 12px from heading to the next block and 32px from a block to the next heading, independent of page grid gaps. Subheadings and fieldset legends use lead type, one size down. FactsList is a semantic dl: labels use muted table text; all values use the same left-aligned value column, numeric values retain tabular figures. Adjacent equal labels may group into one dt above their unchanged values; this is used for answer-card findings. No facts are combined or rewritten.

Dialog uses the native dialog element with showModal, a named heading, Escape dismissal, focus containment and return to the opener. It adds no new colour or shadow. Closing hides it immediately while URL navigation finishes. Route-backed triggers show a busy label until their dialog is ready.

Dialogs close through Close or Escape, never a backdrop click.

Settings diagnostic timing details use a closed disclosure, with durations in one decimal second.

`Panel` is the shared canvas sheet with line hairline, radius-control and no shadow. Table and RowList use its unpadded variant; forms and grouped facts use token padding. Paper alone retains shadow for quote documents and standalone identity sheets. The width gate pins list/form/identity roles to 1280/720/480px.

ListToolbar and FormGrid provide the common list and form layouts described below.

## Document and navigation components

Paper and navigation Tabs:

- **Paper** (`src/components/ui/paper.tsx`): document surface in canvas over surface-subtle, line-strong border and the sole document shadow. Use table/document typography, space tokens, and internal scrolling when necessary. Paper is only for quotes and standalone identity sheets. Do not use Paper as a card around lists.
- **Tabs** (`src/components/ui/tabs.tsx`): labelled links for navigation, or real buttons with the tab keyboard/ARIA pattern for in-page panels. Active text and the 2px rule use ink; other labels use muted. Never identify selection by colour alone.
- **SectionHeading**: h2 in the section type role without a rule, above its Panel by `--space-12`, with `--space-32` between a block and the next heading. Optional adjacent actions remain secondary/quiet.

## Record rows and links

Home decisions and lessons, and the all-decisions list, use the bordered RowList panel: a semantic ul with canvas background, line hairline, control radius, padded hairline-separated rows and no final divider or shadow. Record lists elsewhere stay semantic tables on Panel. Each row contains a name, text, optional labelled figures and at most one action. The action aligns right when space permits and wraps below on narrow screens; text never clips or scrolls. Tables remain tables; a record's name is its link, with no separate Open column. Overview facts and Home closed-job figures use --facts-width (640px) to keep labels and values together.

Within main, ordinary sentence links use accent colour and an underline. Linked record names share the NameCell/recordLink/row-list name style: accent, lead weight, no underline at rest, underline on hover/focus, a control-default (44px) tap height and the global focus ring. People’s dialog-entry names follow this visual rule while retaining button semantics. A name link stretches over its row; other controls stay above its hit area and retain their DOM/tab order. Rows tint surface-subtle on hover. Table headings are muted on surface-subtle with a line hairline; rows use line separators and no final divider. Next-step links use outline buttons on Home and lists. Tabs, stage chips, pagination and button-styled links retain their explicit control styles without underlines. Linked name text aligns with adjacent text; negative start margin retains its hover padding. At 390px, a linked name wraps within the initially visible table area. Orders and Prices stack; the latest price remains visible without sideways scrolling. Other unchanged tables may scroll. Measure every text rectangle, including populated Actions.

Comparison findings are ordered row lists: an adjacent repeated title appears once above its group, and each unchanged sentence is in ink beside a quiet evidence button. Closest jobs are ranked hairline rows beneath a full-width SectionHeading. Comparison details is a plain disclosure. Use accent for actions; info colours belong to worded information badges. The token gate permits --focus only in outline declarations.

## Shell and responsive behavior

The shell uses surface-subtle for both sidebar and page, with a line hairline on the sidebar’s inner edge. White Panel sheets use canvas, a line hairline and radius-control, without shadow. Product and firm names are at the top; labelled navigation follows. Navigation links use ink. Planned Knowledge and Customer Care link to their existing pages, remain muted, retain the 規劃中 / Planned tag, and participate in keyboard navigation. Person, language, Settings and sign-out sit at the bottom. The current working area, including Settings, has aria-current. Viewer navigation preserves the existing capability-based omission of Clients.

Below 900px a native details/summary Menu disclosure replaces the sidebar with a compact product/current-area top bar. Its control is button-styled with a menu icon and the word Menu / 選單, never an underlined word; native keyboard and no-JavaScript behavior remain. Navigation, account and language links remain usable without JavaScript. At 390px, record tables scroll inside their labelled focusable regions; the page itself must not scroll horizontally. Do not turn the table into stacked cards. Keep a skip link and logical DOM/tab order. Keyboard access and zoom must not depend on hover.

## Fonts and licences

The app serves committed WOFF2 files under `public/fonts/v1/`; unicode-range loads only needed slices and font-display is swap. Inter and Noto Sans TC include SIL OFL 1.1 texts beside the files. `scripts/fonts/manifest.json` pins source URLs, SHA-256 hashes, sizes and ranges. `npm run fonts:generate` verifies local files and regenerates CSS offline; its explicit `--download` option restores pinned assets. Normal builds never download fonts. `/fonts/v1/:path*` is served with `Cache-Control: public, max-age=31536000, immutable`. Changing a font means a new version folder (for example `v2/`), updated manifest and CSS paths, and a matching immutable header rule; never overwrite a font at an existing versioned URL. The font used by the quote PDF under `assets/fonts/` is unchanged.

[Inter source/licence](https://github.com/google/fonts/tree/main/ofl/inter), [Noto Sans TC source/licence](https://github.com/google/fonts/tree/main/ofl/notosanstc), [Google CSS2 slicing/variable-font API](https://developers.google.com/fonts/docs/css2), [Lucide source/licence](https://github.com/lucide-icons/lucide/tree/0.468.0).

Measure a fresh Traditional Chinese Home visit with cache disabled. If font transfer exceeds 1.5 MB, stop and report the measured size and options before proceeding. Repository font size is not the first-visit transfer size.

## CSS gate

The shell, record screens, comparison, evidence, review and Settings use the shared tokens. Legacy variables and raw-value baselines are not permitted.

`npm run design:check` scans every CSS file under src; it also runs in `npm run check` and CI. Only `src/styles/tokens.css` may define raw values, and that file may contain only custom-property declarations. Other files are checked for literal colours (including colour functions and named colours), non-token font-size and border-radius declarations. Comments, strings and URLs are ignored; raw fallbacks are checked. `currentColor` inherits the token colour and `transparent` paints no colour, so neither is a raw colour violation.

The design gate requires zero raw values in every CSS file and rejects legacy custom properties. There is no baseline or per-file allowance. Unit tests probe a raw colour and a legacy declaration.

## Quotes and job workspaces

Quote side controls use --quote-aside-width (320px) above 1100px. The comparison is a native closed disclosure above issue controls, opens for #quote-comparison, and shows at most five findings. It has no internal scrolling. Closed jobs offer no comparison run or refresh.

Quote-reference block titles use lead type and category titles use body type at lead weight. The View all link follows the five visible findings, with a section gap before past-price references. Firm document fields, job address controls and job reader facts cap at --facts-width. Card document-number values do not break internally.

The Quote editor uses --content-width (1500px) and Paper directly on the page background, without a separate grey band or inset around the paper and side column. Editable cells have --line-control borders on --canvas, one-row growing descriptions and remarks, right-aligned tabular numbers, and an end-of-row action menu. Column headings do not wrap; the actions heading is screen-reader-only. Item text takes the flexible width. Desktop remarks fit at least eight full-width characters; the desktop table may scroll inside the paper to preserve readable field widths. The quote body receives the full content-width inside the shell padding, including through the job-chat wrapper. Section titles, subtotals and one right-aligned section menu form a section bar; category selectors appear only when useful. A new quote has one empty item with initial focus. Price history appears only after an item is named. Add item and Add section use the same control size, and More uses the row-menu family. Line, section and More menus float in the native top layer, anchored to the trigger without growing the row; options do not wrap, removal uses danger, and Escape restores trigger focus. Adding any line type focuses its first field. Read-only documents use plain text without field labels or input controls.

The right column holds a sticky server-result summary, a collapsed discount, calculation rules, comparison in its existing position and collapsed issue settings. Held amounts follow stable row IDs and stay muted while incomplete or updating; errors identify fields, and an unavailable preview offers Retry. No browser arithmetic. Below 1100px the column follows the document and a bottom bar keeps the total and next action visible. At phone width each item keeps unit, quantity, price and amount together in one row without horizontal scrolling; this is the quote-document exception to scrolling record tables. Editable phone cells sit edge to edge and reserve room for the native unit picker as well as the text and caret. Short documents have no fixed blank height; long desktop documents retain sticky headings.

Save is primary for an unsaved/changed draft; Prepare is primary for a saved unchanged draft. When an older issued quote coexists with a draft revision, draft actions take priority and acceptance is secondary. Without an editable revision, acceptance is primary. Version headings identify each action group only when issued and draft versions share the view; a single version shows its quote number once; Preview draft PDF, PDF and Revise are matching secondary controls. Unsaved navigation asks Save/Leave/Cancel; reload/close use the native prompt. No automatic saves. Dirty state compares domain-normalized content with the saved baseline; removing an unused discount returns to Saved. A typing burst has one debounced preview; Save cancels a queued preview and waits for an in-flight preview (bounded), and a saved response does not request another preview. Issue-review comparison warnings and links follow the template comparison capability. All financial previews remain server results and suggestions appear once per pricing category across mapped sections.

The Quotes price list uses the shared table, filter and pagination controls. Item suggestions and history use native buttons and linked source prices; Arrow Down reaches the first suggestion, Escape returns to the description, and Tab reaches every price/source. The quote comparison shares the settings column (below the document on narrow screens), loads independently, and uses the same finding sentences as the full comparison. Pending comparison work never disables the document's save or issue controls.

Quote item suggestions occupy a full-width table row immediately below the item. They are in normal table flow, with no absolute positioning against a table row. The suggestion panel is limited to the document box's visible inner width, even when the table is wider at 390px; description/unit, linked price/source, date and client wrap within it. A differing client price occupies its own following line. The panel stays horizontally visible while the table scrolls. Opening, loading and resizing reveal the panel within the document's own vertical scroll area, clear of the sticky header and totals; its height is bounded and longer lists scroll internally. Native buttons and links, focus return and the IME/caret rules remain. History stays beside its item. The comparison panel owns the findings list; the issue review retains its reminder without duplicating that list. Save confirmation has no comparison link.

Home never lists Compare as a decision. Only an Issue quote row may show the quiet secondary comparison hint: never run or out of date, linking to `quote#quote-comparison` in the page language. Current comparisons show no hint. It adds no decision and is hidden without comparison and quote-amount access.

## Verification

Check both languages, owner and Viewer, keyboard focus, 390px overflow, filters and paging without JavaScript, empty/loading/error states, and actual font rendering/network origins. Preserve quote/client authorization and issued PDF bytes. Unknown, unassigned and other-organization jobs return the same not-found status and page on every tab, without job navigation. Unauthorized new-job routes also show not-found. Hosted acceptance belongs to the Product Director via the Test site workflow; agents do not deploy or mutate hosted systems.

## Sign-in and People

Sign-in, no-access and choose-firm are standalone: no workspace navigation, a centred
column capped at `--identity-width`, the StrideBrain wordmark and visible 繁中 / EN links at
every width. Keep the existing sample-data notice. People uses PageHeader with one
Invite action and RowList with the name as the dialog entry. Status is a worded badge.
Native Dialog holds invitation or person fields; role and job access have one Save.
Serious actions name the person and require confirmation. Self-deactivation is hidden.
Switch firm is offered only for more than one firm. Copy from review 7231731273 is
provisional pending Product Director confirmation.

## Standalone identity sheet — review 7237737479

Sign-in, no-access and choose-firm share Paper on a full-height surface-subtle page,
with a top brand/language bar and copyright footer. Paper's existing shadow is the single
source; the identity sheet inherits it. The shadow and replaceable BrandMark are confirmed by the Product Director (28 November). Sheet body uses text-body, not Paper's table text.
The segmented language switch is scoped to this frame; workspace navigation is unchanged.
At 600px and below the page is canvas, sheet border/shadow disappear, content aligns at
the top and the test strip/footer follow at the bottom. No fixed-height clipping.

Only mode both shows the test strip. Mode real renders none of its badge, sentence or
sample-person link. Sign-in steps replace each other; Field owns field errors, Notice owns
request/query errors. Only the activated control changes its label during a request.
Code tracking is `--tracking-code: 0.3em`; all other non-Google values reuse existing tokens.

The custom Google button is the scoped branding exception: white fill, #747775 1px inside
border, #1f1f1f text, local Google Sans Medium 500 at 14px/20px, 12px side padding, 10px
mark gap, unmodified 20px standard-colour G and 4px rectangular radius. Its height stays
control-default (44px). These values have named `--google-*` tokens; the rest of the app
keeps weights 400/600/700. The asset/font source and licences are in public/brand/google
and public/fonts/v2. No font or script is fetched from another host in the browser.

People dialogs open job access and warn when a non-owner has no jobs selected; this never blocks saving. Per-job actual-cost and action options follow the shared role capability table, and role changes clear unusable flags. The no-job warning and revised English owner wording from review 7241467162 remain provisional.

## People invitation flow — review 7252330211 (provisional)

Saved changes close the dialog and leave one status Notice below PageHeader. Failed mail
is a saved invitation with a warning and resend action, also available on each invited row.
Unsent mail is a warning badge. Dialog title/actions stay fixed; only the body scrolls,
within viewport minus space-24 top/bottom. The action bar uses a line hairline and wraps;
danger action sits at its far end. Opening assignments stay first, then open jobs, then
COMPLETE jobs in a collapsed group. More than eight jobs enables bilingual name search;
matching completed jobs expand automatically. Count and no-job warning follow selections.
Errors are top-of-body Notices with reload for stale/connection failures; duplicates belong
to the email Field and receive focus. All new layout/copy awaits Product Director approval.

## Home v2 — SB-086 (provisional)

Home orders the header, ask card, decisions, stage counts and lessons in both document
and keyboard order. At 1200px the decisions and the stage/lesson column use 2:1 columns;
below that they follow in one column. Header/card/columns use space-24; columns space-32.
PageHeader's optional display mode uses the display role from 900px and the title role
below, only on Home. SectionHeading has no strong divider; Home keeps the same heading positions. Decision headings include a neutral item-count badge.

The one primary button on Home is Ask / 提問. New job is outline only here. Decision
links use outline buttons, matching next-step links in lists. A visible-finding row
says Review quote / 審查報價; its destination stays unchanged, including the quote page
for ISSUE_QUOTE rows. The former dark-button variant is superseded by #113.
Finding rows carry a warning-soft/warning-ink Needs attention tag. The Home-only stage
strip retains the same links and uses caption labels, title-size tabular counts and
hairline-separated wrapping cells. Projects keeps its existing stage navigation.

HomeChat's Home variant uses an ask-radius card and a control-ask composer; the job
panel is unchanged. On phones, two buttons share a row below the field at control-default;
a single Ask stays beside it. Examples wrap, use 44px minimum targets, and only the first
two show under 600px. Clear conversation is quiet and browser-only; it restores composer
focus and is unavailable during requests or while a draft-job form is open. Provisional
layout and copy decisions await the Product Director as recorded in SB-086 verification.

Home lesson rows use compact space-8 block padding, space-4 body gaps and space-4
FactsList row padding. On phones a decision's text uses the full row width and its
action follows below; no narrow text column is forced beside the action.

Home opened for one job has no firm-wide examples. The Home textarea hides its manual
resize handle only where field-sizing: content is supported; otherwise it remains vertically resizable.

SB-086 review round 3 (provisional, awaiting Product Director confirmation): Home
examples are awaiting-client, visible finding, closed-job lesson, then one stage,
keeping the first three permitted questions (two below 600px). The stage question
uses the strip's localized group label: among non-closed groups with readable jobs,
try greatest job count first, earlier stage on a tie, until maySuggestFollowUp
allows the finished question. No open job or no permitted stage means no stage
example. The general “in progress” example is removed. Home strip cells use space-12
padding on all sides from 600px up; below that they retain space-8. Narrow rails may wrap.

## Company wording — SB-112

Use the shared `companyWords` accessor for static UI dictionaries. Server pages
obtain it through `getCompanyWords` and pass `words` to server-rendered children.
Do not turn a server component into a client component just to read wording.
Existing interactive client components use `useCompanyWords` from the layout
provider; shared presentation components such as Badge receive `words` by prop.
Apply wording once: raw accessors return untranslated dictionaries. Keep role names and `{placeholders}` intact. Insert names,
descriptions and other stored text after wording; never run stored text through
the wording layer. Template stage-group names come from `templateStageGroups`.
The copy-boundary test rejects direct raw dictionary calls in UI code, and the
HTTP sweep checks the print owner's visible and accessible text in both languages.
Use full-width parentheses and colons in zh-TW labels; use ASCII in English.

Order search and stage chips share one ListToolbar Panel in a wrapping row. All Overview sheets use the record page width; upload forms remain capped at form-width. Parent navigation lives only in the header context: no second back link beside Create or below All decisions. Price source quote links use recordLink, including no underline at rest and underline on hover/focus.

## Lists, forms and states — #113 Part 2

ListToolbar uses the existing native GET controls and preserves URL, paging and permission semantics. No search or filter capabilities are added. Dropdown enhancement never applies to text inputs. Search is one shared icon-and-placeholder field with a screen-reader-only label; status-only toolbars keep the same single-row height. History restoration takes control values from the URL, and empty filters are omitted.

FormGrid owns two equal columns from 720px viewport width and one below; long text fields span both. New job, client details, company details and template settings share it. Bilingual name, address and terms pairs stay adjacent, with Chinese first in zh-TW and English first in English. Field's optional flag and optionalLabel use exactly （選填） or (optional); required fields have no marker. Existing validation requirements are unchanged, including partial company details saving. Client controls use Field, including textarea. Read-only facts never carry optional markers.

Read-only data uses FactsList, not disabled inputs. Disabled controls remain appropriate for pending actions and locked choices. Badge accepts a worded label and neutral, information, warning, positive, danger or final tone using existing tokens; quote-status labels remain supported. Membership, artwork and production states use badges. No file title is dimmed to communicate its state.

Screen dates use YYYY-MM-DD; date/time uses YYYY-MM-DD HH:mm, a 24-hour clock without seconds, in the company's time zone. Date-only values stay date-only. Both languages use this form. Home's greeting and native date inputs are exempt. Generated PDFs, the on-screen quote document paper and issued snapshots are unchanged.

File sizes use binary units labelled KB and MB. Under 1 MB show whole KB, rounded half up and at least 1 KB; a rounded 1024 KB becomes 1 MB. MB has one decimal with trailing .0 omitted. Missing/zero is —. File types use plain names, for example PDF · 593 KB. These are display formatters, never storage transformations.

EmptyState names an empty list/block and offers one permitted existing action. Filtered emptiness offers Clear filters; initial emptiness offers a way to create or reach the relevant record flow when permitted. Do not introduce routes or grant capabilities for an empty state.
