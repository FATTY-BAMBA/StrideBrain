# Order page contract

Issue #114, issue note 7653330023 and PR answer 8140221114.

- Keep one shared record header and stable Ask and tab positions. Reuse ProjectStageForm, its action and its existing stage restrictions. Only active, editable records offer the control.
- Show the list decision below Overview's tabs using its priority and destination. Use the Home issue label for an issuable draft and Open quote for a readable draft that cannot be issued. Leave Home and list presentation unchanged. Keep comparison secondary in the same left-aligned row. Stack both actions on phones per review 8142039113.
- Use the existing authorized workspace read for decision inputs and current quote status. No additional database trips. Show status and amounts only from the authorized quote observation.
- Keep editing with the facts. Show the artwork state and ticket, then newest versions, then upload and the HTTPS disclosure. Preserve storage, approval, removal, warnings, ticket content and role restrictions.
- Hide Actions for templates without comparison and return not-found on direct access. Keep internal review on comparison-enabled jobs.
- Cover both locales at 1440 and 390 pixels. Use only local synthetic data. No schema, fixture or hosted changes. Run npm run check.
