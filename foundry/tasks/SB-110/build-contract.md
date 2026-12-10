# Build contract

Status: implemented and locally verified; awaiting review and Product Director hosted acceptance.

1. Preserve the existing server calculation/save/issue contracts and financial rules.
   No schema, domain, repository or application changes are planned.
2. Implement the quote-editor presentation: visible fields, one empty initial item,
   stable-id held totals, invalid-field marking, save/status badges, primary action,
   menus, discount disclosure, limits, summary and responsive layout.
3. Add explicit save/discard/cancel navigation protection without automatic saves.
   Preserve suggestions, history, permissions and immutable issued documents.
4. Update bilingual quote-list copy and the design-system workspace guidance.
5. Update regression tests without weakening assertions; cover retained totals,
   field marking, duplication, button state, navigation, keyboard and responsive UI.
6. Run npm run check. Capture English and zh-TW desktop/390px evidence for new,
   incomplete, saved and issued quotes, exercising print and Horizon behavior.
   Verify unchanged totals/PDF for equivalent inputs. Report actual checks and gaps.

## Owner answers and additions — 11 December 2026

PR comment 7602186313 approves both proposed preview states. Use the unchanged pure
validateQuoteDocument as the rule set, checking isolated lines and probing fields
with known-valid replacements. Do not duplicate validation rules. Count blank required
description, item unit/quantity/price, or fee percentage; optional section titles do
not count. Untouched all-blank lines show no error until Save is pressed. A malformed
value gets the approved marked-fields copy. Null, rejected or timed-out previews with
no identifiable field error retain muted figures and offer Retry; Save remains
available and performs its own server validation.

Issue comment 7602272526, linked by PR comment 7602272945, adds:
- Read-only document cells are plain text, without field labels, menus, handles or
  category controls. Set categories remain text; uncategorized has no label.
- Issued panel names the status and fixed-document message once. Acceptance is the
  primary action, with PDF and Revise matching secondary controls.
- At 390px every item's quantity, unit price and amount are visible without sideways
  scrolling; update the design-system exception for the quote document.
- Issue options become a closed Issue settings disclosure, opened by Prepare or by
  hand. Only dirty drafts show the save-before-preview/issue hint. Preserve values.

Right-column order: summary, collapsed discount, calculation rules, then the issue
area; the comparison keeps its relative position above the issue area. Addition D
supersedes the earlier instruction to leave the issue section unchanged. Include
acceptance checks 13–16. These additions are initial scope, not a fix round.

PR comment 7602579876 resolves primary-action priority: the current editable draft
wins (Save while dirty, Prepare while saved); acceptance for the older issued quote
stays secondary. Without an editable revision acceptance is primary. Each action
group identifies its version and state. No fix round used.

Keep one draft PR; hosted acceptance waits for the Product Director.
