# Incremental TypeScript foundation qualification

Scope: ADR-002 / #5. Baseline `3a3617cc6b9e51af9a818645c27d1279d17cb1cf`. Strict compile-time boundaries are added to five existing production modules through JSDoc and shared TypeScript contracts. No alternate runtime, emitted JavaScript, generated bindings, React/Vite or Rust rewrite. The original JavaScript exports and runtime validators remain authoritative. TypeScript is a development tool only.

## Developer workflow

Runtime and original offline checks are dependency-free. For the optional strict type gate, install the exact compiler in a trusted developer environment:

```sh
npm install --no-save --package-lock=false typescript@5.8.3
npm run check:types
npm run check:all
```

Alternatively set `C_SUITE_TSC_JS` to the trusted installed TypeScript 5.8.3 compiler entrypoint and run the same scripts. The wrapper checks the exact version, fails closed on missing or mismatched tooling, uses Node rather than a shell executable, and never downloads a compiler. There are no package dependencies or changed package pins. The optional compiler is pinned by version, not by a checked-in dependency integrity lock. The normal runtime does not require this installation. No files are emitted by the strict check.

## Evidence

- Local Node 22.16.0 and installed TypeScript 5.8.3: strict check of five production JavaScript modules, two TypeScript files, and their inferred public contracts: PASS. No emitted files.
- Five deliberately invalid consumer examples: remove expected-error directives in temporary copy and compile; exactly five errors (unknown JSON access, incompatible price return, string revision, unsupported evidence destination, boolean query). Restore directives; strict check PASS.
- Baseline five production blobs verified against the repository. AST comparison using the installed TypeScript parser ignores JSDoc/trivia and redundant parenthesized expressions. All five executable syntax trees equal. Pricing adds only grouping around a JSDoc assertion. All other production modules remain byte-identical. Runtime price, call, authority, context and schema checks are not replaced by types.
- Native Node targeted regression bundle: 28/28 tests passed after replacing only the five modules in the previously qualified local harness. Includes storage/recovery, native loopback HTTP, cancellation, replay and provider price/response boundary. Synthetic library and meeting orchestration in transport tests; no live provider, actual browser or complete checkout. Existing source packages unchanged.
- Candidate blobs must match tested local files before integration; exact hashes are recorded below.

| File | Tested Git blob |
|---|---|
| src/pricing.mjs | 38fc3db9ef39d86c64eedb247b6ea085d97e643f |
| src/knowledge.mjs | 825e73d3d738faabfed57cff589c15181d00efe0 |
| src/errors.mjs | 6a65dd945ff4d7a9413bd79c760e67926752a45f |
| src/strict-json.mjs | 01ed94a876c367559fa8cb16f77bb63542e7b2ba |
| src/context-broker.mjs | 3bc2bd65da16b8822633ed52c37eee920eec8964 |
| types/contracts.ts | 90f088b52dbfc8659ad05db1c0cd51ae3e9422a3 |
| types/contract-checks.ts | 8cfbe7cb02cb57bd90f150850faaf4bc44f75a0d |
| tsconfig.json | 4163b4c721680565975f6e064ffdc60e593bb93c |
| tools/check-types.mjs | ea4ce3e80b7094a68835612012c0c118b8421fe8 |

## Disposition

This is a scoped strict TypeScript foundation, not whole-application TypeScript coverage. The original implementation is the only runtime path; reverting annotations and developer tooling restores the prior source interface. The proof of runtime parity covers all changed executable modules; other runtime guards and skill package contents are unchanged. Complete native checkout, browser, live provider and independent release qualification remain #18 obligations. No Actions, live inference, or production dependencies.
