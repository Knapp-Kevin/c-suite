# Workspace storage qualification

Date: 2026-12-05. Source baseline: `6521bb0b28b86a13e54b00a9d6833a840b214c63`. Implementation: `dd17ee28f80f1e9e65b0c86d5ac8d4a29f98a1f1`. Tracking: #7, #9, #18.

## Observed results

- Native Node.js v22.16.0, built-in SQLite (experimental warning): `node --test tests/workspace-store.test.mjs`: 2 tests passed, 0 failed. The four manually materialized source/test files were verified by Git blob hash against the repository before execution. No database or production data committed.
- Native loopback HTTP + SQLite isolated integration: 27/27 assertions passed against exact server source and the above real SQLite implementation. Library, meeting and provider were synthetic test substitutes; no live provider, full library load or full server suite claimed. Exercised cross-origin denial, no GET access, duplicate names, context mismatch and stale revision rejection, save, wrong-org approval denial, terminal decision state, unsaved mode and forbidden command.
- Browser DOM fixtures: 54/54 assertions passed across two scenarios against repository browser source, using synthetic API responses. Actual browser rendering not exercised. Saved workspace switching clears prior history, preferences and records; explicit confirmation required; unsaved draft cannot be approved; failed-save error remains visible.

## Verified blobs

| Path | Git blob SHA-1 |
|---|---|
| src/workspace-store.mjs | a2bfb068492c41e6ec52f6aacafd872827e224b7 |
| src/artifacts.mjs | 45071dd8539aaf81a0dcd34f4b9f7f6d9a14e73a |
| src/strict-json.mjs | a38714b4e89e22495d78588d51ea46b673c9ae64 |
| tests/workspace-store.test.mjs | 8cfe0293fe90c5b11eeffdf4645132f3d71eaa1c |
| src/server.mjs | 2eecea38008785b931c9eae101ad95d7e785e79e |

## Qualification boundary

Run `npm run check` in a complete repository checkout on supported Node. The complete server test was extended but not executed here. Native storage is local single-principal application isolation, not multi-tenant authentication, encryption at rest or protection from privileged local processes. The register records principal actions, not real-world execution or verified truth. It currently enforces artifact revision, not the original organization context revision at approval. Add provenance binding and stale-context review, document editing/supersession, controlled knowledge retrieval, backup and deletion, and real browser and live model qualification before closing the related issues. No hosted Actions used.

## Successor: schema v2 and retrieval

Implementation `a84c27308f270ec3e252af2ba731da529fcecdf4`, revocation/isolation successor `9b2afedbdeebfa28b26a23567e2f425545fa2daa`. Node.js v22.16.0 ran `node --test tests/workspace-store.test.mjs tests/knowledge.test.mjs`: 7/7 tests passed, including native v1 database migration, unknown legacy provenance, cross-organization retrieval, deterministic selection, context revision denial, source revocation and indirect decision ancestry. Git blob SHA-1 verified against the committed source: store `4c34c2c8956b52bb69ad44e0be8e7623c79db51e`, knowledge `269dce01329eb11efbe1e2022fa2f9c7ae82454f`, store tests `3ad07413e955cbe0a1fef9c5e6d523e82edb2797`, knowledge tests `3c92f093f9deb0db61a84be0b644782efcfc6064`. Browser source DOM fixtures passed 57/57 assertions across two scenarios, including unsent prompt and retrieval opt-in reset on organization switch. This is not real browser or end-to-end provider evidence. The bounded-lineage successor `fcb3ab68e7ff09053a7d39cc33260d843b2d9534` was requalified against exact store blob `12209416a75f80fe598029c1c910dc8b31f8fa51`: the same 7/7 native tests passed. The visit-limit exhaustion branch itself is not yet directly exercised.

## Successor: document and meeting lifecycle (schema v4)

Source baseline `b2e96d1f791ebe450c60c5a2a7ef2554b5c17fad`. Document revision/supersession `34f7baf5b7829e2f66bf750b50c782274981eb60`; authoritative turns `5e0c46f29029a939796e5b4ce271a721cbb90b11`. Native Node v22.16.0 with built-in experimental SQLite: 6/6 targeted independently authored local test scenarios passed against the exact four materialized source blobs (not the complete repository suite). Cases: document revision and organization isolation; supersession and dependent approval denial; replacement-dependency rollback; authoritative turns/source inheritance/archive/stale cursor/forged snapshot; transaction rollback on duplicate artifacts; v1 migration directly to v4 and disk reopening. Source Git blob hashes checked using git hash-object:

- `src/workspace-store.mjs`: `a955910c726b66b18db923d6e4243d9691576ee3`
- `src/artifacts.mjs`: `45071dd8539aaf81a0dcd34f4b9f7f6d9a14e73a`
- `src/strict-json.mjs`: `a38714b4e89e22495d78588d51e46b673c9ae64`
- `src/knowledge.mjs`: `269dce01329eb11efbe1e2022fa2f9c7ae82454f`

Browser DOM fixtures: 69/69 assertions passed across two scenarios against the existing browser source, including archive rendering and clearing on organization switch, without modifying active context. Source-level server HTTP regression updated, but native full HTTP suite and real browser/provider acceptance not run for this increment. Added native repository regressions remain to be run in a full checkout. Storage is single-principal local plaintext, not a multi-tenant security boundary. Known gaps: request idempotency after a lost first response, backup/restoration/deletion, archive pagination beyond 100, multi-process race qualification, and actual model outcomes. Receipt persistence may retain run-local preference information as historical evidence; it does not automatically restore preferences. No Actions used.

## Successor: local backup, recovery and scoped deletion

Source implementation `1659f93785886d3c2317654c454846fd1bf79caa`; sidecar/confirmation hardening `1da85faf59a9e036f3c3b5622d0b746baead5dfb`. Node v22.16.0 native SQLite executed 4/4 independently authored temporary-database test scenarios against exact materialized recovery and lifecycle modules, verified by `git hash-object`: recovery `fc9dbf417952dfa0f509b6608c3e4fc376db48c7`, lifecycle `e874c63d786c0d1ba1e63dd9dae4a48f85c21954`. The native harness recreated the eight schema-v4 tables and populated every table for two synthetic organizations. Verified complete snapshot and byte-identical restore, independent restored edits, exclusive destination denial, checksum mismatch and unsupported schema denial, stale journal/source/destination denial, row-level scope isolation, changed snapshot digest, foreign-key-ordered removal, transaction rollback and foreign-key integrity. No actual workspace data was accessed or removed. Exact store preview/removal methods (blob `aad4f0f3f76d0abfc149ccbf7449cf3e42aff84c`) passed 10/10 assertions with synthetic database and transaction dependencies. Browser DOM test bodies passed 118/118 assertions across seven scenarios, including identity entry, confirmation refusal, successful deletion response and UI clearing. This is not execution of the complete native repository suite or an actual browser/API recovery journey. Repository tests `tests/workspace-recovery.test.mjs` were added but not natively run as a full checkout. Backup is full-database, plaintext and trusted-local only; restore creates a separate file, not an in-place replacement. Logical removal does not guarantee media erasure or deletion from backups, exports, other tabs or inference providers. The checksum is not a signature, and schema checks cover version, table inventory and SQLite integrity/foreign keys, not arbitrary untrusted imports. Multi-process races, Windows permissions, full HTTP/browser qualification, granular retention and production-scale tests remain open. No Actions used.
