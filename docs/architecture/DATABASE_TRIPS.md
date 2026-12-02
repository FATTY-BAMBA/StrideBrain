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

| Flow | Main | Final maximum (ceiling of half) | Final exact test count |
|---|---:|---:|---:|
| Home | 67 | 34 | 27 |
| Projects | 27 | 14 | 9 |
| Job | 86 | 43 | 38 |
| Quote | 88 | 44 | 32 |
| People | 30 | 15 | 12 |
| Assistant | 175 | 88 | 84 |
| Stage change and render | 53 | 27 | 23 |
| Quote draft save and render | 296 | 148 | 144 |

## Local timing record

Same local machine, Node 24, production build, disposable synthetic database and restricted logins; five warm-ups followed by 20 measured samples per flow. Baseline and final use the corrected response/render completion method above. The execution environment restarted between implementation steps; the final run uses the restored checkout and local database. These are local measurements, not a prediction of hosted latency; there is no timing gate.

| Flow | Main median ms | Main p95 ms | Final median ms | Final p95 ms |
|---|---:|---:|---:|---:|
| Home | 80.38 | 137.63 | 38.43 | 47.84 |
| Projects | 46.58 | 55.75 | 20.11 | 32.94 |
| Job | 90.39 | 104.12 | 76.88 | 103.52 |
| Quote | 96.71 | 174.34 | 44.03 | 56.59 |
| People | 77.80 | 395.63 | 32.04 | 47.42 |
| Assistant | 156.55 | 182.30 | 115.75 | 194.00 |
| Stage change and render | 93.26 | 106.41 | 75.10 | 79.46 |
| Quote draft save and render | 212.55 | 253.10 | 178.67 | 223.50 |

## Transaction inventory

One table per flow includes every before and after transaction from the first measured sample. A dash denotes a standalone statement. Unit numbers identify units within that trace, not correspondence between the two traces. Repeated statements remain listed; table names are deduplicated only within a statement. Count totals were identical in all 20 samples. No parameters, values or raw SQL appear.

### Home

| Version | Transaction | Trips | Statement types and table names |
|---|---|---:|---|
| Before | — | 1 | SELECT DemoSession |
| Before | — | 1 | SELECT Organization |
| Before | — | 1 | SELECT Membership |
| Before | — | 1 | SELECT Person |
| Before | — | 1 | SELECT MembershipCapabilityGrant |
| Before | — | 1 | SELECT ProjectAssignment |
| Before | 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) |
| Before | 2 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) |
| Before | 3 | 10 | BEGIN (no table); SELECT firm setup; SELECT Organization; SELECT Project; SELECT Project, Quote, QuoteVersion; SELECT QuoteVersion, Quote, Project; SELECT Quote; SELECT ProposedAction, Project; SELECT ComparisonRun; COMMIT (no table) |
| Before | 4 | 26 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Project, ProjectCostVersion; SELECT Project; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT ProjectCostVersion; SELECT CostLine; SELECT EvidenceReference; SELECT EvidenceConflict; SELECT Project; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT ProjectCostVersion; SELECT CostLine; SELECT EvidenceReference; SELECT EvidenceConflict; SELECT Project; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT ProjectCostVersion; SELECT CostLine; SELECT EvidenceReference; SELECT EvidenceConflict; COMMIT (no table) |
| Before | 5 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 6 | 4 | BEGIN (no table); SELECT firm setup; SELECT Organization; COMMIT (no table) |
| After | — | 1 | SELECT MembershipCapabilityGrant, ProjectAssignment, DemoSession, Organization, Membership, Person |
| After | 1 | 4 | BEGIN (no table); SELECT firm setup; SELECT FirmJobTypeRelation, FirmJobType, FirmWorkCategory, FirmQuoteUnit, FirmClientType; COMMIT (no table) |
| After | 2 | 10 | BEGIN (no table); SELECT firm setup; SELECT Organization; SELECT Project; SELECT Project, Quote, QuoteVersion; SELECT QuoteVersion, Quote, Project; SELECT Quote; SELECT ProposedAction, Project; SELECT ComparisonRun; COMMIT (no table) |
| After | 3 | 12 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Project, ProjectCostVersion; SELECT Project, QuoteVersion, Quote, ProjectCostVersion; SELECT QuoteVersion; SELECT QuoteItem; SELECT ProjectCostVersion; SELECT CostLine; SELECT EvidenceReference; SELECT EvidenceConflict; COMMIT (no table) |

### Projects

| Version | Transaction | Trips | Statement types and table names |
|---|---|---:|---|
| Before | — | 1 | SELECT DemoSession |
| Before | — | 1 | SELECT Organization |
| Before | — | 1 | SELECT Membership |
| Before | — | 1 | SELECT Person |
| Before | — | 1 | SELECT MembershipCapabilityGrant |
| Before | — | 1 | SELECT ProjectAssignment |
| Before | 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) |
| Before | 2 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) |
| Before | 3 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| After | — | 1 | SELECT MembershipCapabilityGrant, ProjectAssignment, DemoSession, Organization, Membership, Person |
| After | 1 | 4 | BEGIN (no table); SELECT firm setup; SELECT FirmJobTypeRelation, FirmJobType, FirmWorkCategory, FirmQuoteUnit, FirmClientType; COMMIT (no table) |
| After | 2 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |

### Job

| Version | Transaction | Trips | Statement types and table names |
|---|---|---:|---|
| Before | — | 1 | SELECT DemoSession |
| Before | — | 1 | SELECT Organization |
| Before | — | 1 | SELECT Membership |
| Before | — | 1 | SELECT Person |
| Before | — | 1 | SELECT MembershipCapabilityGrant |
| Before | — | 1 | SELECT ProjectAssignment |
| Before | 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) |
| Before | 2 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) |
| Before | 3 | 24 | BEGIN (no table); SELECT firm setup; SELECT Project; SELECT Project; SELECT Client; SELECT ProjectAssignment, Membership, Person; SELECT ProjectScope; SELECT ProjectSupplier, Supplier; SELECT ProjectMaterial, Material; SELECT Membership; SELECT Supplier; SELECT Material; SELECT Person; SELECT QuoteVersion, Quote; SELECT Quote; SELECT ForecastCostVersion; SELECT ProjectCostVersion; SELECT EvidenceReference, DocumentVersion, Document; SELECT DocumentVersion; SELECT Document; SELECT SupplierOffer; SELECT Supplier; SELECT EvidenceConflict, EvidenceReference; COMMIT (no table) |
| Before | 4 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 5 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| Before | 6 | 15 | BEGIN (no table); SET (no table); SELECT firm setup; SET (no table); SET (no table); LOCK Organization; SELECT DemoSession; SELECT Organization; SELECT Membership; SELECT Person; SELECT MembershipCapabilityGrant; SELECT ProjectAssignment; SELECT Project; SELECT Action; COMMIT (no table) |
| Before | 7 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 8 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 9 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| Before | 10 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| After | — | 1 | SELECT MembershipCapabilityGrant, ProjectAssignment, DemoSession, Organization, Membership, Person |
| After | 1 | 4 | BEGIN (no table); SELECT firm setup; SELECT FirmJobTypeRelation, FirmJobType, FirmWorkCategory, FirmQuoteUnit, FirmClientType; COMMIT (no table) |
| After | 2 | 14 | BEGIN (no table); SELECT firm setup; SELECT ProjectAssignment, Membership, Person, ProjectScope, ProjectSupplier, Supplier, ProjectMaterial, Material, Project, Client; SELECT QuoteVersion, Quote; SELECT Quote; SELECT ForecastCostVersion; SELECT ProjectCostVersion; SELECT EvidenceReference, DocumentVersion, Document; SELECT DocumentVersion; SELECT Document; SELECT SupplierOffer; SELECT Supplier; SELECT EvidenceConflict, EvidenceReference; COMMIT (no table) |
| After | 3 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| After | 4 | 15 | BEGIN (no table); SET (no table); SELECT firm setup; SET (no table); SET (no table); LOCK Organization; SELECT DemoSession; SELECT Organization; SELECT Membership; SELECT Person; SELECT MembershipCapabilityGrant; SELECT ProjectAssignment; SELECT Project; SELECT Action; COMMIT (no table) |

### Quote

| Version | Transaction | Trips | Statement types and table names |
|---|---|---:|---|
| Before | — | 1 | SELECT DemoSession |
| Before | — | 1 | SELECT Organization |
| Before | — | 1 | SELECT Membership |
| Before | — | 1 | SELECT Person |
| Before | — | 1 | SELECT MembershipCapabilityGrant |
| Before | — | 1 | SELECT ProjectAssignment |
| Before | 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) |
| Before | 2 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) |
| Before | 3 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 4 | 23 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) |
| Before | 5 | 34 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT Project; SELECT Client; SELECT Organization; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; SELECT QuoteItem; SELECT QuoteVersion, Quote; SELECT Project; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; SELECT Membership; SELECT QuoteDocumentDetails; COMMIT (no table) |
| Before | 6 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| After | — | 1 | SELECT MembershipCapabilityGrant, ProjectAssignment, DemoSession, Organization, Membership, Person |
| After | 1 | 4 | BEGIN (no table); SELECT firm setup; SELECT FirmJobTypeRelation, FirmJobType, FirmWorkCategory, FirmQuoteUnit, FirmClientType; COMMIT (no table) |
| After | 2 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| After | 3 | 14 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) |
| After | 4 | 9 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT QuoteVersion, Quote; SELECT Project; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; SELECT QuoteDocumentDetails; COMMIT (no table) |

### People

| Version | Transaction | Trips | Statement types and table names |
|---|---|---:|---|
| Before | — | 1 | SELECT DemoSession |
| Before | — | 1 | SELECT Organization |
| Before | — | 1 | SELECT Membership |
| Before | — | 1 | SELECT Person |
| Before | — | 1 | SELECT MembershipCapabilityGrant |
| Before | — | 1 | SELECT ProjectAssignment |
| Before | 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) |
| Before | 2 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) |
| Before | 3 | 7 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Person; SELECT ProjectAssignment; SELECT Project; COMMIT (no table) |
| After | — | 1 | SELECT MembershipCapabilityGrant, ProjectAssignment, DemoSession, Organization, Membership, Person |
| After | 1 | 4 | BEGIN (no table); SELECT firm setup; SELECT FirmJobTypeRelation, FirmJobType, FirmWorkCategory, FirmQuoteUnit, FirmClientType; COMMIT (no table) |
| After | 2 | 7 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Person; SELECT ProjectAssignment; SELECT Project; COMMIT (no table) |

### Assistant

| Version | Transaction | Trips | Statement types and table names |
|---|---|---:|---|
| Before | — | 1 | SELECT DemoSession |
| Before | — | 1 | SELECT Organization |
| Before | — | 1 | SELECT Membership |
| Before | — | 1 | SELECT Person |
| Before | — | 1 | SELECT MembershipCapabilityGrant |
| Before | — | 1 | SELECT ProjectAssignment |
| Before | 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) |
| Before | 2 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 3 | 4 | BEGIN (no table); SELECT firm setup; SELECT Organization; COMMIT (no table) |
| Before | 4 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| Before | 5 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 6 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| Before | 7 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 8 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| Before | 9 | 5 | BEGIN (no table); SELECT firm setup; SELECT QuoteVersion, Quote, Project; SELECT Quote; COMMIT (no table) |
| Before | 10 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 11 | 4 | BEGIN (no table); SELECT firm setup; SELECT Organization; COMMIT (no table) |
| Before | 12 | 3 | BEGIN (no table); SELECT firm setup; COMMIT (no table) |
| Before | 13 | 8 | BEGIN (no table); SELECT firm setup; SELECT (no table); SELECT Membership; SELECT Organization; SELECT AssistantUsage; INSERT AssistantUsage; COMMIT (no table) |
| Before | 14 | 4 | BEGIN (no table); SELECT firm setup; UPDATE AssistantUsage; COMMIT (no table) |
| Before | 15 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 16 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| Before | 17 | 34 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT Project; SELECT Client; SELECT Organization; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; SELECT QuoteItem; SELECT QuoteVersion, Quote; SELECT Project; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; SELECT Membership; SELECT QuoteDocumentDetails; COMMIT (no table) |
| Before | 18 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| Before | 19 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 20 | 4 | BEGIN (no table); SELECT firm setup; SELECT Organization; COMMIT (no table) |
| Before | 21 | 5 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Project; COMMIT (no table) |
| Before | 22 | 8 | BEGIN (no table); SELECT firm setup; SELECT (no table); SELECT Membership; SELECT Organization; SELECT AssistantUsage; INSERT AssistantUsage; COMMIT (no table) |
| Before | 23 | 4 | BEGIN (no table); SELECT firm setup; UPDATE AssistantUsage; COMMIT (no table) |
| Before | 24 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 25 | 4 | BEGIN (no table); SELECT firm setup; SELECT Organization; COMMIT (no table) |
| Before | 26 | 5 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Project; COMMIT (no table) |
| Before | 27 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 28 | 4 | BEGIN (no table); SELECT firm setup; UPDATE AssistantUsage; COMMIT (no table) |
| Before | 29 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 30 | 6 | BEGIN (no table); SELECT firm setup; SELECT AssistantTurnTiming; INSERT AssistantTurnTiming; SELECT AssistantTurnTiming; COMMIT (no table) |
| After | — | 1 | SELECT MembershipCapabilityGrant, ProjectAssignment, DemoSession, Organization, Membership, Person |
| After | 1 | 4 | BEGIN (no table); SELECT firm setup; SELECT FirmJobTypeRelation, FirmJobType, FirmWorkCategory, FirmQuoteUnit, FirmClientType; COMMIT (no table) |
| After | 2 | 10 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT Project; SELECT Project; SELECT Project; SELECT QuoteVersion, Quote, Project; SELECT Quote; COMMIT (no table) |
| After | 3 | 8 | BEGIN (no table); SELECT firm setup; SELECT (no table); SELECT Membership; SELECT Organization; SELECT AssistantUsage; INSERT AssistantUsage; COMMIT (no table) |
| After | 4 | 4 | BEGIN (no table); SELECT firm setup; UPDATE AssistantUsage; COMMIT (no table) |
| After | 5 | 23 | BEGIN (no table); SET (no table); SELECT firm setup; SET (no table); SELECT Membership; SELECT Project; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; SELECT QuoteVersion, Quote; SELECT Project; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; SELECT QuoteDocumentDetails; SELECT Project; COMMIT (no table) |
| After | 6 | 9 | BEGIN (no table); SELECT firm setup; SELECT (no table); SELECT Membership; SELECT Organization; SELECT Project; SELECT AssistantUsage; INSERT AssistantUsage; COMMIT (no table) |
| After | 7 | 4 | BEGIN (no table); SELECT firm setup; UPDATE AssistantUsage; COMMIT (no table) |
| After | 8 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT Project; COMMIT (no table) |
| After | 9 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| After | 10 | 4 | BEGIN (no table); SELECT firm setup; UPDATE AssistantUsage; COMMIT (no table) |
| After | 11 | 7 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT AssistantTurnTiming; INSERT AssistantTurnTiming; SELECT AssistantTurnTiming; COMMIT (no table) |

### Stage change and render

| Version | Transaction | Trips | Statement types and table names |
|---|---|---:|---|
| Before | — | 1 | SELECT DemoSession |
| Before | — | 1 | SELECT Organization |
| Before | — | 1 | SELECT Membership |
| Before | — | 1 | SELECT Person |
| Before | — | 1 | SELECT MembershipCapabilityGrant |
| Before | — | 1 | SELECT ProjectAssignment |
| Before | 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) |
| Before | 2 | 9 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Project; SELECT Membership; SELECT AuditEvent; UPDATE Project; INSERT AuditEvent; COMMIT (no table) |
| Before | — | 1 | SELECT DemoSession |
| Before | — | 1 | SELECT Organization |
| Before | — | 1 | SELECT Membership |
| Before | — | 1 | SELECT Person |
| Before | — | 1 | SELECT MembershipCapabilityGrant |
| Before | — | 1 | SELECT ProjectAssignment |
| Before | 3 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) |
| Before | 4 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) |
| Before | 5 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| After | — | 1 | SELECT MembershipCapabilityGrant, ProjectAssignment, DemoSession, Organization, Membership, Person |
| After | 1 | 4 | BEGIN (no table); SELECT firm setup; SELECT FirmJobTypeRelation, FirmJobType, FirmWorkCategory, FirmQuoteUnit, FirmClientType; COMMIT (no table) |
| After | 2 | 9 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Project; SELECT Membership; SELECT AuditEvent; UPDATE Project; INSERT AuditEvent; COMMIT (no table) |
| After | — | 1 | SELECT MembershipCapabilityGrant, ProjectAssignment, DemoSession, Organization, Membership, Person |
| After | 3 | 4 | BEGIN (no table); SELECT firm setup; SELECT FirmJobTypeRelation, FirmJobType, FirmWorkCategory, FirmQuoteUnit, FirmClientType; COMMIT (no table) |
| After | 4 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |

### Quote draft save and render

| Version | Transaction | Trips | Statement types and table names |
|---|---|---:|---|
| Before | — | 1 | SELECT DemoSession |
| Before | — | 1 | SELECT Organization |
| Before | — | 1 | SELECT Membership |
| Before | — | 1 | SELECT Person |
| Before | — | 1 | SELECT MembershipCapabilityGrant |
| Before | — | 1 | SELECT ProjectAssignment |
| Before | 1 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) |
| Before | 2 | 31 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT AuditEvent; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; SELECT QuoteVersion; INSERT QuoteVersion; INSERT QuoteSection; INSERT QuoteItem; INSERT EvidenceReference; UPDATE QuoteVersion; INSERT AuditEvent; COMMIT (no table) |
| Before | 3 | 23 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) |
| Before | — | 1 | SELECT DemoSession |
| Before | — | 1 | SELECT Organization |
| Before | — | 1 | SELECT Membership |
| Before | — | 1 | SELECT Person |
| Before | — | 1 | SELECT MembershipCapabilityGrant |
| Before | — | 1 | SELECT ProjectAssignment |
| Before | 4 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) |
| Before | — | 1 | SELECT DemoSession |
| Before | — | 1 | SELECT Organization |
| Before | — | 1 | SELECT Membership |
| Before | — | 1 | SELECT Person |
| Before | — | 1 | SELECT MembershipCapabilityGrant |
| Before | — | 1 | SELECT ProjectAssignment |
| Before | 5 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) |
| Before | — | 1 | SELECT DemoSession |
| Before | — | 1 | SELECT Organization |
| Before | — | 1 | SELECT Membership |
| Before | — | 1 | SELECT Person |
| Before | — | 1 | SELECT MembershipCapabilityGrant |
| Before | — | 1 | SELECT ProjectAssignment |
| Before | 6 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) |
| Before | 7 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 8 | 23 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) |
| Before | 9 | 34 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT Project; SELECT Client; SELECT Organization; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; SELECT QuoteItem; SELECT QuoteVersion, Quote; SELECT Project; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; SELECT Membership; SELECT QuoteDocumentDetails; COMMIT (no table) |
| Before | 10 | 11 | BEGIN (no table); SELECT firm setup; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; COMMIT (no table) |
| Before | 11 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| Before | 12 | 6 | BEGIN (no table); SELECT firm setup; SELECT Membership, Person; SELECT Person; SELECT Organization; COMMIT (no table) |
| Before | 13 | 4 | BEGIN (no table); SELECT firm setup; SELECT Membership; COMMIT (no table) |
| Before | 14 | 23 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) |
| Before | 15 | 34 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT Project; SELECT Client; SELECT Organization; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; SELECT QuoteItem; SELECT QuoteVersion, Quote; SELECT Project; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; SELECT Membership; SELECT QuoteDocumentDetails; COMMIT (no table) |
| Before | 16 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| Before | 17 | 23 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) |
| Before | 18 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| Before | 19 | 5 | BEGIN (no table); SELECT firm setup; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; COMMIT (no table) |
| After | — | 1 | SELECT MembershipCapabilityGrant, ProjectAssignment, DemoSession, Organization, Membership, Person |
| After | 1 | 4 | BEGIN (no table); SELECT firm setup; SELECT FirmJobTypeRelation, FirmJobType, FirmWorkCategory, FirmQuoteUnit, FirmClientType; COMMIT (no table) |
| After | 2 | 31 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Membership; SELECT Organization; SELECT FirmJobType; SELECT FirmJobTypeRelation, FirmJobType; SELECT FirmJobType; SELECT FirmWorkCategory; SELECT FirmQuoteUnit; SELECT FirmClientType; SELECT Client; SELECT AuditEvent; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; SELECT QuoteVersion; INSERT QuoteVersion; INSERT QuoteSection; INSERT QuoteItem; INSERT EvidenceReference; UPDATE QuoteVersion; INSERT AuditEvent; COMMIT (no table) |
| After | 3 | 15 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) |
| After | — | 1 | SELECT MembershipCapabilityGrant, ProjectAssignment, DemoSession, Organization, Membership, Person |
| After | 4 | 4 | BEGIN (no table); SELECT firm setup; SELECT FirmJobTypeRelation, FirmJobType, FirmWorkCategory, FirmQuoteUnit, FirmClientType; COMMIT (no table) |
| After | — | 1 | SELECT MembershipCapabilityGrant, ProjectAssignment, DemoSession, Organization, Membership, Person |
| After | 5 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| After | 6 | 14 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) |
| After | 7 | 9 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT QuoteVersion, Quote; SELECT Project; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; SELECT QuoteDocumentDetails; COMMIT (no table) |
| After | 8 | 4 | BEGIN (no table); SELECT firm setup; SELECT FirmJobTypeRelation, FirmJobType, FirmWorkCategory, FirmQuoteUnit, FirmClientType; COMMIT (no table) |
| After | 9 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| After | 10 | 14 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) |
| After | 11 | 9 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT QuoteVersion, Quote; SELECT Project; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; SELECT QuoteDocumentDetails; COMMIT (no table) |
| After | — | 1 | SELECT MembershipCapabilityGrant, ProjectAssignment, DemoSession, Organization, Membership, Person |
| After | 12 | 4 | BEGIN (no table); SELECT firm setup; SELECT FirmJobTypeRelation, FirmJobType, FirmWorkCategory, FirmQuoteUnit, FirmClientType; COMMIT (no table) |
| After | 13 | 15 | BEGIN (no table); SET (no table); SELECT firm setup; SELECT Membership; SELECT Project; SELECT Organization; SELECT Client; SELECT ProjectScope; SELECT QuoteDocumentDetails; SELECT Client; SELECT QuoteVersion, Quote; SELECT QuoteItem; SELECT QuoteSection; SELECT EvidenceReference; COMMIT (no table) |
| After | 14 | 4 | BEGIN (no table); SELECT firm setup; SELECT Project; COMMIT (no table) |
| After | 15 | 5 | BEGIN (no table); SELECT firm setup; SELECT ComparisonRun; SELECT EconomicsEnrichmentRun; COMMIT (no table) |

## Read audit and security evidence

The complete duplicate/per-row audit, including retained reads and their reasons, is in [SB-090 read audit](../../foundry/tasks/SB-090/read-audit.md). The [assertion ledger](../../foundry/tasks/SB-090/assertion-changes.md) records every changed structural assertion. Required write checks, internal-review locks, read isolation, tenant barriers and independent loader overlap remain. See [verification](../../foundry/tasks/SB-090/verification.md) for tests, the deliberate extra-read failure, CI prerequisite and outstanding hosted acceptance.
