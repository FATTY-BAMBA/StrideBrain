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

## Confirmed clarification

Owner-authored answer 7609791708: no fixture changes. The picker uses the exact
static Members role labels, with tests for all six people in both languages.

## Shared copy boundary

Server pages obtain companyWords from the request-cached runtime context. Client
components obtain the same pure accessor from the layout's CompanyCopyProvider.
Only static UI dictionary values are transformed; role names and placeholders are
protected, record names are inserted afterwards. The accessor guard prevents UI
code from directly calling a raw dictionary; the HTTP sweep checks rendered and
accessible text, including inline labels. No global mutable company state.

Pure non-React formatters retain explicit company arguments where required. The
metadata accessor and financial enum captions do not contain company-specific UI
job wording. Existing helpers used by application formatting remain available.
