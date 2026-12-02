# Database trips

Baseline: main ecca797. Trips count every statement, including BEGIN, firm setup,
isolation statements, COMMIT and completed background assistant timing writes.
The application uses both restricted logins. Only local synthetic fixture setup
uses the operator connection. No query parameters, values or raw SQL are recorded.

Run `npm run build`, then `npm run db:trips -- output.json` with a local operator
DATABASE_URL. The script creates and removes its own disposable database and two
restricted logins. Install the pinned browser once with
`npx --no-install playwright install chromium` (Linux may need `--with-deps`).
For an installed Chrome, set STRIDEBRAIN_TRIP_BROWSER_CHANNEL=chrome.
The script refuses remote databases and external HTTP calls. Provider replies are
scripted: two model calls and one quote-status tool, never a paid request.

`npm run check` ends with the exact-count budget test after the production build.
CI installs Chromium and runs the same test. Both an increase and a decrease fail;
change a budget only with its reviewed implementation change. Five warm-ups and
three measured samples per flow are checked; the standalone timing script uses 20.

The stage action alternates DESIGN/QUOTE_REVIEW on a synthetic active job. The
quote action edits a discount on a synthetic editable copy with the source price lines;
its totals preview completes before counting save plus the following render.
Mutation samples are measured after five warm-ups, so legacy draft conversion is
not mixed into ordinary edits. Read latency ends at response completion. Write latency
ends when the committed stage/version is rendered. Server response completion and
the counter's quiet period are checked after the timer stops. This avoids a Linux Chromium
Flight-stream completion hang. Before and after timings use this same corrected
method. Trip capture also drains background writes. Setup, navigation and form entry
are excluded. Each operation is bounded; the whole counter has a seven-minute hard
limit, with independent browser/server/database cleanup deadlines.

## Baseline and final budgets

| Flow | Main | Final maximum (ceiling of half) | Current exact test count |
|---|---:|---:|---:|
| Home | 67 | 34 | 55 |
| Projects | 27 | 14 | 15 |
| Job | 86 | 43 | 74 |
| Quote | 88 | 44 | 60 |
| People | 30 | 15 | 18 |
| Assistant | 175 | 88 | 169 |
| Stage change and render | 53 | 27 | 35 |
| Quote draft save and render | 296 | 148 | 212 |

## Transaction inventory

After inventories will be filled as the delivery steps land. A dash is one standalone
statement; transaction numbers identify units in the measured trace. Repeated statements
are listed rather than hidden. Table names are deduplicated within one statement only.

### Home

| Before transaction | Trips | Statement types and table names | After |
|---|---:|---|---|
| — | 1 | SELECT DemoSession | Pending |
| — | 1 | SELECT Organization | Pending |
| — | 1 | SELECT Membership | Pending |
| — | 1 | SELECT Person | Pending |
| — | 1 | SELECT MembershipCapabilityGrant | Pending |
| — | 1 | SELECT ProjectAssignment | Pending |
| 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) | Pending |
| 2 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) | Pending |
| 3 | 10 | BEGIN (no table); SELECT firm setup; SELECT Organization; SELECT Project; SELECT Project, Quote, QuoteVersion; SELECT QuoteVersion, Quote, Project; SELECT Quote; SELECT ProposedAction, Project; SELECT ComparisonRun; COMMIT (no table) | Pending |
| 4 | 26 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Project, ProjectCostVersion; SELECT Project; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT ProjectCostVersion; SELECT CostLine; SELECT EvidenceReference; SELECT EvidenceConflict; SELECT Project; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT ProjectCostVersion; SELECT CostLine; SELECT EvidenceReference; SELECT EvidenceConflict; SELECT Project; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT ProjectCostVersion; SELECT CostLine; SELECT EvidenceReference; SELECT EvidenceConflict; COMMIT (no table) | Pending |
| 5 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 6 | 4 | BEGIN (no table); SELECT firm setup; SELECT Organization; COMMIT (no table) | Pending |

### Projects

| Before transaction | Trips | Statement types and table names | After |
|---|---:|---|---|
| — | 1 | SELECT DemoSession | Pending |
| — | 1 | SELECT Organization | Pending |
| — | 1 | SELECT Membership | Pending |
| — | 1 | SELECT Person | Pending |
| — | 1 | SELECT MembershipCapabilityGrant | Pending |
| — | 1 | SELECT ProjectAssignment | Pending |
| 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) | Pending |
| 2 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) | Pending |
| 3 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |

### Job

| Before transaction | Trips | Statement types and table names | After |
|---|---:|---|---|
| — | 1 | SELECT DemoSession | Pending |
| — | 1 | SELECT Organization | Pending |
| — | 1 | SELECT Membership | Pending |
| — | 1 | SELECT Person | Pending |
| — | 1 | SELECT MembershipCapabilityGrant | Pending |
| — | 1 | SELECT ProjectAssignment | Pending |
| 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) | Pending |
| 2 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) | Pending |
| 3 | 24 | BEGIN (no table); SELECT firm setup; SELECT Project; SELECT Project; SELECT Client; SELECT ProjectAssignment, Membership, Person; SELECT ProjectScope; SELECT ProjectSupplier, Supplier; SELECT ProjectMaterial, Material; SELECT Membership; SELECT Supplier; SELECT Material; SELECT Person; SELECT QuoteVersion, Quote; SELECT Quote; SELECT ForecastCostVersion; SELECT ProjectCostVersion; SELECT EvidenceReference, DocumentVersion, Document; SELECT DocumentVersion; SELECT Document; SELECT SupplierOffer; SELECT Supplier; SELECT EvidenceConflict, EvidenceReference; COMMIT (no table) | Pending |
| 4 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 5 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |
| 6 | 15 | BEGIN (no table); SET (no table); SELECT firm setup; SET (no table); SET (no table); LOCK Organization; SELECT DemoSession; SELECT Organization; SELECT Membership; SELECT Person; SELECT MembershipCapabilityGrant; SELECT ProjectAssignment; SELECT Project; SELECT Action; COMMIT (no table) | Pending |
| 7 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 8 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 9 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |
| 10 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |

### Quote

| Before transaction | Trips | Statement types and table names | After |
|---|---:|---|---|
| — | 1 | SELECT DemoSession | Pending |
| — | 1 | SELECT Organization | Pending |
| — | 1 | SELECT Membership | Pending |
| — | 1 | SELECT Person | Pending |
| — | 1 | SELECT MembershipCapabilityGrant | Pending |
| — | 1 | SELECT ProjectAssignment | Pending |
| 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) | Pending |
| 2 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) | Pending |
| 3 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 4 | 23 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) | Pending |
| 5 | 34 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT Project; SELECT Client; SELECT Organization; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; SELECT QuoteItem; SELECT QuoteVersion, Quote; SELECT Project; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; SELECT Membership; SELECT QuoteDocumentDetails; COMMIT (no table) | Pending |
| 6 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |

### People

| Before transaction | Trips | Statement types and table names | After |
|---|---:|---|---|
| — | 1 | SELECT DemoSession | Pending |
| — | 1 | SELECT Organization | Pending |
| — | 1 | SELECT Membership | Pending |
| — | 1 | SELECT Person | Pending |
| — | 1 | SELECT MembershipCapabilityGrant | Pending |
| — | 1 | SELECT ProjectAssignment | Pending |
| 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) | Pending |
| 2 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) | Pending |
| 3 | 7 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Person; SELECT ProjectAssignment; SELECT Project; COMMIT (no table) | Pending |

### Assistant

| Before transaction | Trips | Statement types and table names | After |
|---|---:|---|---|
| — | 1 | SELECT DemoSession | Pending |
| — | 1 | SELECT Organization | Pending |
| — | 1 | SELECT Membership | Pending |
| — | 1 | SELECT Person | Pending |
| — | 1 | SELECT MembershipCapabilityGrant | Pending |
| — | 1 | SELECT ProjectAssignment | Pending |
| 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) | Pending |
| 2 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 3 | 4 | BEGIN (no table); SELECT firm setup; SELECT Organization; COMMIT (no table) | Pending |
| 4 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |
| 5 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 6 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |
| 7 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 8 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |
| 9 | 5 | BEGIN (no table); SELECT firm setup; SELECT QuoteVersion, Quote, Project; SELECT Quote; COMMIT (no table) | Pending |
| 10 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 11 | 4 | BEGIN (no table); SELECT firm setup; SELECT Organization; COMMIT (no table) | Pending |
| 12 | 3 | BEGIN (no table); SELECT firm setup; COMMIT (no table) | Pending |
| 13 | 8 | BEGIN (no table); SELECT firm setup; SELECT (no table); SELECT Membership; SELECT Organization; SELECT AssistantUsage; INSERT AssistantUsage; COMMIT (no table) | Pending |
| 14 | 4 | BEGIN (no table); SELECT firm setup; UPDATE AssistantUsage; COMMIT (no table) | Pending |
| 15 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 16 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |
| 17 | 34 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT Project; SELECT Client; SELECT Organization; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; SELECT QuoteItem; SELECT QuoteVersion, Quote; SELECT Project; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; SELECT Membership; SELECT QuoteDocumentDetails; COMMIT (no table) | Pending |
| 18 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |
| 19 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 20 | 4 | BEGIN (no table); SELECT firm setup; SELECT Organization; COMMIT (no table) | Pending |
| 21 | 5 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Project; COMMIT (no table) | Pending |
| 22 | 8 | BEGIN (no table); SELECT firm setup; SELECT (no table); SELECT Membership; SELECT Organization; SELECT AssistantUsage; INSERT AssistantUsage; COMMIT (no table) | Pending |
| 23 | 4 | BEGIN (no table); SELECT firm setup; UPDATE AssistantUsage; COMMIT (no table) | Pending |
| 24 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 25 | 4 | BEGIN (no table); SELECT firm setup; SELECT Organization; COMMIT (no table) | Pending |
| 26 | 5 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Project; COMMIT (no table) | Pending |
| 27 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 28 | 4 | BEGIN (no table); SELECT firm setup; UPDATE AssistantUsage; COMMIT (no table) | Pending |
| 29 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 30 | 6 | BEGIN (no table); SELECT firm setup; SELECT AssistantTurnTiming; INSERT AssistantTurnTiming; SELECT AssistantTurnTiming; COMMIT (no table) | Pending |

### Stage change and render

| Before transaction | Trips | Statement types and table names | After |
|---|---:|---|---|
| — | 1 | SELECT DemoSession | Pending |
| — | 1 | SELECT Organization | Pending |
| — | 1 | SELECT Membership | Pending |
| — | 1 | SELECT Person | Pending |
| — | 1 | SELECT MembershipCapabilityGrant | Pending |
| — | 1 | SELECT ProjectAssignment | Pending |
| 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) | Pending |
| 2 | 9 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Project; SELECT Membership; SELECT AuditEvent; UPDATE Project; INSERT AuditEvent; COMMIT (no table) | Pending |
| — | 1 | SELECT DemoSession | Pending |
| — | 1 | SELECT Organization | Pending |
| — | 1 | SELECT Membership | Pending |
| — | 1 | SELECT Person | Pending |
| — | 1 | SELECT MembershipCapabilityGrant | Pending |
| — | 1 | SELECT ProjectAssignment | Pending |
| 3 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) | Pending |
| 4 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) | Pending |
| 5 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |

### Quote draft save and render

| Before transaction | Trips | Statement types and table names | After |
|---|---:|---|---|
| — | 1 | SELECT DemoSession | Pending |
| — | 1 | SELECT Organization | Pending |
| — | 1 | SELECT Membership | Pending |
| — | 1 | SELECT Person | Pending |
| — | 1 | SELECT MembershipCapabilityGrant | Pending |
| — | 1 | SELECT ProjectAssignment | Pending |
| 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) | Pending |
| 2 | 31 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT AuditEvent; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; SELECT QuoteVersion; INSERT QuoteVersion; INSERT QuoteSection; INSERT QuoteItem; INSERT EvidenceReference; UPDATE QuoteVersion; INSERT AuditEvent; COMMIT (no table) | Pending |
| 3 | 23 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) | Pending |
| — | 1 | SELECT DemoSession | Pending |
| — | 1 | SELECT Organization | Pending |
| — | 1 | SELECT Membership | Pending |
| — | 1 | SELECT Person | Pending |
| — | 1 | SELECT MembershipCapabilityGrant | Pending |
| — | 1 | SELECT ProjectAssignment | Pending |
| 4 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) | Pending |
| — | 1 | SELECT DemoSession | Pending |
| — | 1 | SELECT Organization | Pending |
| — | 1 | SELECT Membership | Pending |
| — | 1 | SELECT Person | Pending |
| — | 1 | SELECT MembershipCapabilityGrant | Pending |
| — | 1 | SELECT ProjectAssignment | Pending |
| 5 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) | Pending |
| — | 1 | SELECT DemoSession | Pending |
| — | 1 | SELECT Organization | Pending |
| — | 1 | SELECT Membership | Pending |
| — | 1 | SELECT Person | Pending |
| — | 1 | SELECT MembershipCapabilityGrant | Pending |
| — | 1 | SELECT ProjectAssignment | Pending |
| 6 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) | Pending |
| 7 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) | Pending |
| 8 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 9 | 23 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) | Pending |
| 10 | 34 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT Project; SELECT Client; SELECT Organization; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; SELECT QuoteItem; SELECT QuoteVersion, Quote; SELECT Project; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; SELECT Membership; SELECT QuoteDocumentDetails; COMMIT (no table) | Pending |
| 11 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |
| 12 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) | Pending |
| 13 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) | Pending |
| 14 | 23 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) | Pending |
| 15 | 34 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT Project; SELECT Client; SELECT Organization; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; SELECT QuoteItem; SELECT QuoteVersion, Quote; SELECT Project; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; SELECT Membership; SELECT QuoteDocumentDetails; COMMIT (no table) | Pending |
| 16 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |
| 17 | 23 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) | Pending |
| 18 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) | Pending |
| 19 | 5 | BEGIN (no table); SELECT firm setup; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; COMMIT (no table) | Pending |
