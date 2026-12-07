# Verification

## Verified by inspection

- Read AGENTS.md before issue #98. Fetched issue #98 and all comments; the issue is owner-authored and has no comments yet.
- Read architecture/workflow guidance and ADR-005/006. No trade-template contract was found in the repository.
- Fetched main `61a5c0` and created `build/sb-098-trade-templates` with a clean starting tree.
- Existing intake requires name, job type, city, nonempty work scopes and client details, in addition to area. Issue #98 specifies the print fields and removes area, but does not define how the remaining design-specific requirements are replaced.
- Existing stage groups already have five stable keys; their labels can follow the issue's five print labels. Initial creation currently uses QUOTE_REVIEW, so the print initial stage needs confirmation.
- Required and hidden are independently editable template settings in the issue, without a rule resolving a hidden required field.
- The linked Claude plan could not be retrieved with the web tool; no decisions were inferred from it.

## Not built / not verified

Application/schema implementation and tests are pending clarification under AGENTS.md. This checkpoint contains task documentation only. `npm run check` has not been run; this is not a readiness report.

No paid evaluation or hosted work. Hosted acceptance is waiting for the Product Director; keep the PR draft.
