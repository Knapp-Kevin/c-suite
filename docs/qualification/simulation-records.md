# #16 scenario persistence construction

2026-12-07. Parent bc5ecfc1150f45a19cd59c997aa77d635245fd39. Scope: deterministic cash-flow records, separate hypothetical/actual-evidence linkage, organization boundary, local database lifecycle. No UI, new provider or dependency, inference, production release, or closure.

## Implementation

- Version 7 migration adds two STRICT tables. Existing organization-scoped transactions and current context revision gate all writes. Calendar start month and kernel content digest determine a distinct hyp-run identity. Immutable forecast result revalidated against its deterministic calculation on reads; duplicates refused, 200 forecasts per organization. No actual-register or knowledge writes.
- Retrospectives compare a completed UTC calendar month against a forecast saved before that month ended. Principal must explicitly confirm the exact scenario, amount in integer USD cents, current organization revision, active scoped document revision, and note. Source content digest, revision and context captured; label principal-attested-unverified, not independent verification or automatically observed fact. Corrections append with expected prior revision, up to 100 per period/1000 per organization. Prior records retained; current source/context validity shown separately. No approval, milestone, source mutation, or verified business outcome inferred.
- New workspace commands createScenario/listScenarios/getScenario/retrospectScenario use existing local same-origin command boundary. Read-only commands do not clear meeting replay. Normal workspace open and knowledge retrieval unchanged; scenario records not injected into existing meeting context or register.
- Child-first deletion scope and preview digest include both new tables. Backup/restore accepts v4-v7 and validates schema-specific exact table inventories. Older-version test fixtures explicitly drop new tables before setting their historical versions; retain actual v4/v5/v6 verification expectations. Back up before upgrade; older code refuses v7.

## Executed qualification

Native Node 22.16.0, actual SQLite, command: node --test tests/scenario-cashflow.test.mjs tests/scenario-records.test.mjs. 16/16 pass, zero failures or skips; six original kernel tests plus ten new contract tests. TAP SHA-256 72ea6b49c26573d78ae47522b8c7990b3bafe232c2daef1e50ca89fe9069cf18.

Exact tested blobs:
- src/scenario-cashflow.mjs 9701904e8f6e808d1b9bddb203a7815ced844d1f
- src/scenario-records.mjs 12fd333f4ae0d10dfefa014aea54af2163da377e
- src/workspace-lifecycle.mjs 2c93d2154c5ff478f1482705a353767d613f1112
- src/workspace-recovery.mjs 2d5db0d2263a4c108b59203990494258de5b5bc6
- tests/scenario-cashflow.test.mjs e39edb2d5370630f4ef442ccbab1498b9b7d206c
- tests/scenario-records.test.mjs 8899c8b2f695e4eaa58b3d6e2ac958b3665aabf0

Contract tests exercise actual records module, new DDL, SQLite, lifecycle and recovery with a bounded v6 schema fixture and scoped transaction seam, not the entire WorkspaceStore. Verified restart, deterministic identity, cross-org denial, stale/extra fields, pre-end vs completed month, immutable revisions, current-source invalidation, tampered forecast refusal, unchanged old-table snapshots, deletion digest and backup/restore. New real WorkspaceStore command regression and adjusted historical migration tests authored, NOT_RUN in this isolated checkout; source wiring inspected against exact prior file. No full suite, HTTP, browser, or user workflow claim. Node SQLite experimental warning expected.

## Remaining delivery

Run complete WorkspaceStore/recovery/HTTP/native suite on exact integrated source, add scenario comparison and export UI (including adverse values/units/provenance and stale evidence), explicit executive challenge without automatic real-register or inference-context contamination, accessible actual browser acceptance. Date anchoring to completed UTC calendar months, bounded initial cash-flow assumptions and record limits are construction choices; no expansion into general forecasting or accounting claimed. Single-principal local application authorization, not multi-tenant auth or forensic immutability against same-user database edits. #16 remains open and W1-W3 acceptance order retained.
