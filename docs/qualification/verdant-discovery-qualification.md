# Verdant intelligence research qualification increment

2026-12-07. Source baseline 9359fbbaf522b25770d605eecb018094dfaa34cd; no production runtime change or provider activation.

## Additional native source discovery

At Verdant pin 9d22f5ac364db8352d12434e1c9c3dbed65ac6c9:

- [observer_language.rs](https://github.com/afflom/verdant-engine/blob/9d22f5ac364db8352d12434e1c9c3dbed65ac6c9/crates/verdant-core/src/observer_language.rs), blob 4bd712fae8c0ce55a5c3834b44f2c7acb99c8007, implements a separate VerdantLanguageEngine, with a source-constructed identity projection, ASCII lexical features, subject-token filtering, overlap-ranked catalog facts and ledger passages, 16 modulo slots for logits, best-passage verbatim response, at most two cited fact IDs and explicit abstention if no matches. Matching counts and normalized logits are not entailment or calibrated confidence. Request classification can produce world-mutation intents; do not give that path business authority.
- [engine/core.rs](https://github.com/afflom/verdant-engine/blob/9d22f5ac364db8352d12434e1c9c3dbed65ac6c9/crates/conformance/tests/engine/core.rs#L1439-L1510), blob 40317b10a071d9112d4a0248ef7790e9aade07e3: VE-22 source tests two routes, empty prompt refusal and container denial.
- [engine/world.rs](https://github.com/afflom/verdant-engine/blob/9d22f5ac364db8352d12434e1c9c3dbed65ac6c9/crates/conformance/tests/engine/world.rs#L2576-L2685), blob 371076b7d929254ef5b5407cb8abca5ff5b03b8d: VE-39 source tests all 16 engine intents, one grounded catalog question with citations, one disjoint unstated question with Unknown, and a world-mutating directive. These are observed test definitions, not newly executed upstream passes. No general advisory generation or business-domain quality evidence.
- [GG-CORE README at 921028d13a65ab9b55b8e75e37e0cca85447feef](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/921028d13a65ab9b55b8e75e37e0cca85447feef/README.md), blob c1d8ee64a80ce6f8d96f5142bc84f74f0c9ffef5: documented authenticated local IPC, GGUF generation via llama.cpp and conditional ONNX embedding/classification. These are candidate capabilities per upstream documentation; actual integration, model-specific behavior and quality are not qualified here. Inspect protocol and exact supported builds next.

## Executed differential probe

Linux Node 22.16.0; node --test tests/verdant-discovery.test.mjs, 8 passed, 0 failed, 0 skipped. Actual baseline src/knowledge.mjs copied exactly from connector output and independently hashed with git hash-object: 825e73d3d738faabfed57cff589c15181d00efe0. Research test blob 4617c75a0facea616e428f15df7ebb37e9509cab. Observed TAP SHA-256 a658080a64bd29b4cafacb736b453da8e4ebbe4cd834bd6f9e05561a5eef9a76.

The candidate is an independently written JavaScript probe of the inspected ASCII tokenizer and pre-logit overlap/tie rules, mapping document bodies to passages. It omits subject filtering, quantized logits, act classification, domain/ledger assembly and actual reply generation. It does not execute Verdant. Cargo/rustc unavailable in this environment. No native Rust results inferred.

| Fictional case | Actual baseline | Source-derived probe |
|---|---|---|
| Singular invoice / plural invoices | No hit | Invoice hit |
| Japanese exact term | Hit | No hit |
| Repeated cash term | Specific record first | Repeated-term record first |
| Contradictory restriction | Both candidates | Both; order-dependent first |
| Disjoint payroll question | No hit | No hit |
| Title-only relevance | Hit | No hit under body-only mapping |
| Overlap but missing amount | Hit | Hit, not proof of answer |
| Exclusion and bounded coverage | Excludes source, 4 of 5 returned, 1 omitted | 6 lexical hits; probe lacks wrapper guards |

A passing test means the behavior/gap was reproduced, not candidate acceptance. This small intentionally adversarial corpus cannot support statistical performance or model-quality conclusions. Existing retrieval is already local, so moving it alone does not save paid calls.

## Next research gates

Investigate exact native feature closure and isolated read-only dialogue API with synthetic data, without any engine session/custody/mutation dependency; add matched question/answer and source-sufficiency tests across negation, contradictions, unknowns, multilingual cases and >16 passages. Examine the GG-CORE local IPC contract and supported model manifest against C-Suite provider contracts; compare separately from Verdant kernels. Define any task-specific candidate only after capability inventory. Actual inference and cost/quality comparisons remain deferred until separately authorized. No replacement, no adopted dependency, no new issue, no closure or release claim. Retain #18 qualification.
