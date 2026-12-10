# Build contract — part 4a

1. Schema assessment: reuse Organization, Person, Membership, firm catalogue lists and AuditEvent; no new privilege on the website.
2. Domain/catalogue: explicit approved defaults alongside the templates; bounded company/owner input and known template selection.
3. Operator adapter: local libpq service and password files (0600), verify-full CA validation, migration-operator and production-marker checks, one atomic create transaction. No credential or email arguments, echo, logs or error details.
4. Command: interactive company names/key/template and owner name/email, non-email confirmation before write, fixed outcome plus business key; no automatic invitation mail.
5. Verification: disposable database creation for every template, exact lists/no sample records, duplicate/mode/marker/operator/TLS denial, rollback, email privacy and existing verified-sign-in invitation claim. Full npm run check.
6. Production instructions and Builder report. Hosted acceptance remains Director-only; draft PR. Part 4b remains outstanding.
