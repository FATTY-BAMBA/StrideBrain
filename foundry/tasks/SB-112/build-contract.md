# Build contract — SB-112

## Scope

1. Shared company-aware UI copy, protecting role names and user-entered text;
   remove redundant call-site wrappers where the shared boundary reaches.
2. Client-page stages from templateStageGroups, matching the orders list.
3. Protect interpolation placeholders during wording, tested in both languages.
4. Exact Actions copy, hide empty Home lessons, Settings AI on/off with existing
   data link and model in closed diagnostics, person-picker Members role labels.
5. Full-width zh-TW label brackets/colons and ASCII English punctuation.

## Verification planned

- Unit regressions for nouns, unchanged role names, placeholders, user text and
  both languages; test each changed rendering condition.
- Extend existing HTTP page sweep with print owner in both languages; reject
  generic job/project UI wording outside role names and user-entered names.
- Local browser screenshots and full npm run check before reporting ready.
- Hosted acceptance waits for Product Director; keep one draft PR. No paid run.

## Clarification gate

The issue permits one demo-string fixture change but does not name its text or
file. Ask on this PR whether a fixture change is intended; do not infer one.
Implementation has not started. This draft establishes the working thread.
