# Cash-flow scenario calculation increment (#16)

First proposed scenario: constant monthly cash receipts/payments over 1–60 months, starting with nonnegative opening cash. Money is integer USD cents, each assumption requires explicit provenance text. Inputs are hypothetical; provenance is an asserted reference, not independent verification. Alternatives compare the same horizon with changed assumptions or adverse receipt/payment shocks of 0–10,000 basis points. Receipts round down and payments round up to cents. Cash may become negative; the first shortfall month is retained. SHA-256 content identity binds canonical assumptions and shocks. No probability, confidence interval, accrual accounting, seasonality, borrowing, taxes, financing, recommendation or actual outcome is implied. This initial scope is a construction choice pending owner review, not removal of other simulation requirements.

Native Node 22.16.0: node --test tests/scenario-cashflow.test.mjs, 6 passed, 0 failed, 0 skipped. Tested Git blobs:
- src/scenario-cashflow.mjs: 9701904e8f6e808d1b9bddb203a7815ced844d1f
- tests/scenario-cashflow.test.mjs: e39edb2d5370630f4ef442ccbab1498b9b7d206c

Same-agent adversarial review rejected silent horizon or actual-kind overrides; exact arithmetic, shortfall, invalid amounts/units/provenance, conservative rounding, immutable results, duplicate alternatives and bounds tested. No existing app import, storage, register, inference, provider or UI change. Separate hypothetical durable store, organization isolation/authorization, immutable authorized retrospective records, executive challenge, accessible scenario/uncertainty UI and integration tests remain OPEN. No actual forecast validation or W1 acceptance inferred. No issue closure.

## Successor persistence construction

[Scenario records and retrospective qualification](simulation-records.md): v7 isolated storage, calendar identity, principal attestation and append-only history, recovery/deletion integration. Ten native SQLite contract tests and six calculation regressions passed. Full WorkspaceStore/HTTP/UI regression remains NOT_RUN. Issue #16 remains open.
