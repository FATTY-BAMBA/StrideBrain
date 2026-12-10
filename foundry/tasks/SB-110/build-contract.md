# Build contract

Status: early draft; waiting for a presentation-state clarification on the PR.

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

The issue specifies missing-field copy but not the state when a completed form's
preview returns null (the existing response also covers rejected values, calculation
failure, access failure and unavailable service). Ask for the presentation decision
without widening the server contract or altering validation rules.

Keep one draft PR; hosted acceptance waits for the Product Director.
