# Verification

## Verified by inspection

- Read AGENTS.md, issue #96 from GitHub, architecture, ADR-005/006 and the workflow slice.
- Started `build/sb-096-home-comparisons` from main `4bac48aaecd44394fcfbd0befd9377535eae26b4`; opened draft PR #97.
- The existing comparison repository returns `null` for an invalid snapshot envelope or denied access to a referenced historical job. `GetHomeComparison.execute` preserves that null. For an eligible ISSUE_QUOTE row, Home converts it to a NOT_RUN hint. Exceptions instead produce an UNAVAILABLE notice.
- Issue item 3 requests UNAVAILABLE for unreadable/malformed results, while its security gate requires unchanged Home hints/notices. Asked which behavior takes precedence before changing this path.

## Not verified / not built

- Delivery step 1's failing 0/1/3/10-job count test, the batched reader, and Home integration are pending the clarification. No application or test code changed.
- `npm run check` has not been run for this documentation-only checkpoint.
- No paid evaluation or hosted work. Hosted acceptance is waiting for the Product Director; PR stays draft.
