# Lane D: Prism / PrismPM Evaluation and Bounded Stage 2 Rust Parity (#17)

Status: **Evaluated from live upstream source (2026-12-18). Disposition: DO NOT ADOPT Prism/PrismPM/Prism Console as a C-Suite dependency; proceed with zero-dependency native Rust Stage 2 modules.**

## Inspected upstream repositories

1. **`UOR-Foundation/prism`** (`22e0bf989d700781aceb0caf4acc3fa297c98a41`, **MIT**):
   - Workspace crates: `uor-prism`, `uor-prism-crypto`, `uor-prism-fhe`, `uor-prism-numerics`, `uor-prism-tensor`, `uor-prism-verify`.
2. **`UOR-Foundation/prismpm`** (`2df74e26199fe99a005c4a99b1c2ba52d36ed26b`, **Apache-2.0**):
   - Workspace crates: `conformance`, `model`, `prismpm`; includes `lean-toolchain`, `lakefile.toml`, `standards.lock`, and `vendor/` build infrastructure.
3. **Prism Console search (`orgs/UOR-Foundation/repos`)**:
   - No public `prism-console` repository exists under `UOR-Foundation`. Related IDE/UI repos (`prism-code`, `PrismZED`, `prism-devrel`, `prism-app-store`) report `NOASSERTION` license metadata, and `prism-registry` / `prism-webview` have no license metadata.

## Bounded cash-flow kernel comparison

Target contract: [src/scenario-cashflow.mjs](../../src/scenario-cashflow.mjs) (`hypothetical-cashflow-v1`, integer `USD-cent` arithmetic up to `1_000_000_000_000`, conservative basis-point rounding, `hyp-<sha256>` deterministic scenario ID, sensitivity comparison, and strict adverse-input rejection).

| Implementation | External deps | Parity & assurance | Footprint & maintenance |
| --- | --- | --- | --- |
| Existing JS ([src/scenario-cashflow.mjs](../../src/scenario-cashflow.mjs)) | 0 (`node:crypto`) | Qualified W1/W2 baseline | 56 lines; requires Node runtime |
| Zero-dep Rust ([src-tauri/src/scenario_cashflow.rs](../../src-tauri/src/scenario_cashflow.rs)) | 0 (`std` only; `i128` + FIPS 180-4 SHA-256) | Exact `scenarioId`, `closingCash`, `firstNegativeMonth`, `closingCashDelta`, and `rustc -D warnings --emit=metadata` clean | ~255 lines; compiles offline inside `src-tauri/` |
| Prism / PrismPM candidate | Multi-crate workspace + Lean 4 toolchain (`prismpm`) | No built-in business cash-flow domain semantics; would still require wrapping C-Suite's exact schema and rounding rules | Disproportionate dependency/build/WDAC surface |

## Architectural decision

- **Do not adopt** Prism, PrismPM, or Prism Console as a dependency for C-Suite. No measurable correctness, portability, or maintainability advantage was found over zero-dependency Rust.
- **Stage 2 direction:** continue porting bounded deterministic modules behind shared typed contracts into `src-tauri/src/` with exact JS/Rust parity fixtures (`tests/stage2-cashflow-parity.test.mjs`), keeping Node.js (`src/server.mjs`) as the qualified dual-delivery fallback until complete parity and WDAC-exempted native execution are established.
