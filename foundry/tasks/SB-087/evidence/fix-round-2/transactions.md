# New-head transaction inventory — fix round 2

Transactions are numbered by observed BEGIN order in the first measured sample. Counts include BEGIN, firm setup, business SQL and COMMIT when captured. Six separate identity-login SELECTs precede every flow: DemoSession, Organization, Membership, Person, MembershipCapabilityGrant and ProjectAssignment. These are outside business transactions. Labels describe the observed tables/operations; raw sanitized traces for every sample are in page-units.json.

## Home

| Transaction | What it loads or writes | Trips |
|---|---|---:|
| 1 | Shared shell catalog and own account | 14 |
| 2 | Home open desk: settings, jobs, decision sources, compared ids (no current findings in this fixture) | 10 |
| 3 | Closed-job economics (existing RepeatableRead) | 26 |
| 4 | Assistant availability: membership | 4 |
| 5 | Assistant availability: organization switch | 4 |

First sample: 64 captured trips including six identity reads.

## Projects

| Transaction | What it loads or writes | Trips |
|---|---|---:|
| 1 | Shared shell catalog and own account | 14 |
| 2 | Authorized project list | 4 |

First sample: 24 captured trips including six identity reads.

## Job

| Transaction | What it loads or writes | Trips |
|---|---|---:|
| 1 | Shared shell catalog and own account | 14 |
| 2 | Pure job workspace: context, commercial summaries, evidence, conflicts and offers | 24 |
| 3 | Membership authorization | 4 |
| 4 | Job authorization | 4 |
| 5 | Internal-review action list and actor revalidation (existing transaction) | 15 |
| 6 | Membership authorization | 4 |
| 7 | Membership authorization | 4 |
| 8 | Job policy/read | 4 |
| 9 | Job policy/read | 4 |

First sample: 83 captured trips including six identity reads.

## Quote

| Transaction | What it loads or writes | Trips |
|---|---|---:|
| 1 | Shared shell catalog and own account | 14 |
| 2 | Membership authorization | 4 |
| 3 | Quote read: job/client/settings, current version, lines, sections and evidence (existing transaction) | 23 |
| 4 | Quote read: job/client/settings, current version, lines, sections, evidence and saved comparison/economics (existing transaction) | 34 |
| 5 | Job policy/read | 4 |

First sample: 85 captured trips including six identity reads.

## People

| Transaction | What it loads or writes | Trips |
|---|---|---:|
| 1 | Shared shell catalog and own account | 14 |
| 2 | People loader: members, people, jobs and assignments | 7 |

First sample: 27 captured trips including six identity reads.

## Assistant turn (scripted provider, no external request)

| Transaction | What it loads or writes | Trips |
|---|---|---:|
| 1 | Shared shell catalog and own account | 14 |
| 2 | Membership authorization | 4 |
| 3 | Organization AI switch | 4 |
| 4 | Readable jobs / subject resolution | 4 |
| 5 | Membership authorization | 4 |
| 6 | Named-job policy | 4 |
| 7 | Membership authorization | 4 |
| 8 | Readable reference lookup | 4 |
| 9 | Quote/document reference lookup | 5 |
| 10 | Membership authorization | 4 |
| 11 | Organization AI switch | 4 |
| 12 | Empty Prisma read (firm setup; no business SQL emitted) | 3 |
| 13 | Reserve model call: lock, membership, organization, usage limit and insert | 8 |
| 14 | Meter model call | 4 |
| 15 | Membership authorization | 4 |
| 16 | Tool job policy | 4 |
| 17 | Quote status/state (existing transaction): job, client, settings, current quote and saved sources | 34 |
| 18 | Source job policy | 4 |
| 19 | Membership authorization | 4 |
| 20 | Organization AI switch | 4 |
| 21 | Source readability check | 5 |
| 22 | Reserve second model call: lock, membership, organization, usage limit and insert | 8 |
| 23 | Meter second model call | 4 |
| 24 | Membership authorization | 4 |
| 25 | Organization AI switch | 4 |
| 26 | Final source readability check | 5 |
| 27 | Membership authorization | 4 |
| 28 | Finish usage record | 4 |
| 29 | Membership authorization | 4 |
| 30 | Asynchronous timing metadata write (still in flight at response boundary) | 1–4 captured; incomplete |

First sample: 175 captured trips including six identity reads.

The assistant response boundary occurs before the asynchronous timing write commits. That final transaction is listed, but its full completed trip count is not captured by this response-completion method. The assistant total varies from 173 to 176; no additional timing run was made after the stop condition. No SQL parameters, record values, connection strings or credentials are recorded.
