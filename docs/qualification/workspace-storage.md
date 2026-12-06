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
