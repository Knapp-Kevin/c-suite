# Local inference compatibility discovery and qualification

2026-12-07. Source-only research and executable synthetic contract probe. No provider selection, admission, model execution, production change or release. C-Suite baseline 97c155cd20a1f6157bac13235c669449dc5d2bef. GG-CORE current main pin 921028d13a65ab9b55b8e75e37e0cca85447feef. Verdant candidate pin 9d22f5ac364db8352d12434e1c9c3dbed65ac6c9 remains the evaluated release, not moving upstream main.

## GG-CORE actual protocol and source

| Capability | Source evidence and qualification boundary |
|---|---|
| Authentication and IPC | [V1 schema](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/921028d13a65ab9b55b8e75e37e0cca85447feef/docs/IPC_PROTOCOL_SCHEMA.md), blob eb9917b88101c19515c9b0e14ef837e0db348f7c; [CLI handshake](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/921028d13a65ab9b55b8e75e37e0cca85447feef/core-runtime/src/cli/ipc_client_auth.rs), blob af8e8ffe71b9a5e15aeb4f6bfb02a11f35393546: connection-bound handshake, UTF-8 JSON, 4-byte LE framing, 16 MiB response limit, Unix sockets/Windows pipes. No actual daemon used here. |
| Cancellation/deadline | [handler](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/921028d13a65ab9b55b8e75e37e0cca85447feef/core-runtime/src/ipc/handler_inference.rs), blob f474854040f057ece59f47c685f6228536877ffa: controlled nonstreaming inference, cancel/disconnect/deadline, result can win a racing cancellation. Client must preserve existing local commit cancellation guard. |
| Typed inference | [typed protocol](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/921028d13a65ab9b55b8e75e37e0cca85447feef/core-runtime/src/ipc/protocol_typed.rs), blob fa5439a92f12b5f2ee567e65e6eb8b7c62a91791: advertised typed_inference_v1; closed embedding/classification tasks, single or batch text, explicit result kind. Not a generation provider. |
| Capability evidence | [snapshot](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/921028d13a65ab9b55b8e75e37e0cca85447feef/core-runtime/src/models/capability_snapshot.rs), blob 3a9c3450440cca17f0a3702fbfc3a93b0a453dfa: compiled, loaded, hardware, operator facts; qualified list constructed empty. Offline-only/no network listener are runtime facts, not proof of OS-enforced egress denial. Loaded model name and handle are not alone immutable model-byte attestation. |
| Prompt role boundary | [chat template](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/921028d13a65ab9b55b8e75e37e0cca85447feef/core-runtime/src/chat_template.rs), blob 7c3f706dc9d14e84440dc344ae4413e6c3a5667e: explicit Qwen2.5 single user turn + optional system formatter, rejects reserved delimiters; raw default. Not a generic structured multi-turn template path. C-Suite uses system/user/assistant messages. Research exact model/template, role control and context fidelity before a bridge. |

### Confirmed completion-evidence loss

[GGUF backend](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/921028d13a65ab9b55b8e75e37e0cca85447feef/core-runtime/src/engine/gguf/backend.rs#L378-L411), blob ec61c23a8de66c777d7df083eaa78feb6b7e183b, distinguishes Stop from MaxTokens. The effective limit is min(requested max, context room). [Engine](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/921028d13a65ab9b55b8e75e37e0cca85447feef/core-runtime/src/engine/inference.rs), blob 20e18b7b9268c08685c47b43a23cba0c464396ec, maps cancelled/timeout to errors, but all other Generation outputs to InferenceResult with finished:true, losing the stop reason. [Response type](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/921028d13a65ab9b55b8e75e37e0cca85447feef/core-runtime/src/ipc/protocol_types.rs), blob a06d969784e4198a827baaca326da0d3f541e50f, carries output, request ID, generated tokens, finished and error, not the original finish reason, observed model identity or input-token count. [Secure Runtime facade](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/921028d13a65ab9b55b8e75e37e0cca85447feef/core-runtime/src/runtime_facade.rs), blob 1da43eaa17162653d8dcfb392f0a535251be3b27, also returns InferenceResult. No direct bypass of the secure facade or model backend recommended. The simple rule tokens_generated < max_tokens is insufficient because context exhaustion can limit the count.

C-Suite's hosted guard requires normal stop, actual exact model, explicit known zero hosted charge in free mode, and cancellation safety. Do not coerce V1 finished into stop or manufacture missing identity/usage. A local route would require its own proven local-cost/no-egress semantics, actual identity binding and normal-termination evidence rather than copying hosted receipts. Possible upstream additive evidence extension or separately supported secure interface is a research question, not an approved design. Do not change GG-CORE in this C-Suite increment.

## Verdant native/read-only boundary

[Wasm manifest](https://github.com/afflom/verdant-engine/blob/9d22f5ac364db8352d12434e1c9c3dbed65ac6c9/crates/verdant-wasm/Cargo.toml) blob 55b149c1a8befd68c5a167ef22eb2514f8a79b26 has default features empty; wasm32 core default features disabled. [Wasm bridge](https://github.com/afflom/verdant-engine/blob/9d22f5ac364db8352d12434e1c9c3dbed65ac6c9/crates/verdant-wasm/src/lib.rs) blob 8d89f3d0b25d97cd03a234c95a3108688f2deb5a gates exports_uorc and studio exports on non-wasm32 or uorc-decoder. [Exports](https://github.com/afflom/verdant-engine/blob/9d22f5ac364db8352d12434e1c9c3dbed65ac6c9/crates/verdant-wasm/src/exports_uorc.rs) blob f5380c747408920c895d47c5c58eeeca1e6c302b call the stateful observer conversation path. Default cold browser build therefore cannot be presumed to expose the desired dialogue path.

[Language evaluation](https://github.com/afflom/verdant-engine/blob/9d22f5ac364db8352d12434e1c9c3dbed65ac6c9/crates/verdant-core/src/observer_language.rs) blob 4bd712fae8c0ce55a5c3834b44f2c7acb99c8007 takes shared references to self/domain/catalog, returns a proposed directive index and world_mutated flag for requests; the returned flag does not itself demonstrate mutation in this evaluator. [Observer wrapper](https://github.com/afflom/verdant-engine/blob/9d22f5ac364db8352d12434e1c9c3dbed65ac6c9/crates/verdant-core/src/observer_comms.rs) blob 7268bdb3c6a8b26dec96a846f047d98727d8e822 takes &mut self, records communication and applies the proposed directive via set_npc_directive. Source-level distinction supports investigating a read-only computational surface, not calling the current stateful bridge against company data. Even the evaluator depends on domain and catalog types; isolated passage-only API, target feature closure, model/asset rights and real native/Wasm behavior remain unverified.

## Executed local contract probe

Linux Node 22.16.0. Actual command node --test tests/local-inference-contract.test.mjs. **6 passed, 0 failed, 0 skipped**. Raw TAP SHA-256 298850960283a08906b964157b7225671f5c75839495a3379fd6c0cd1ccc1ff2.

Source copied verbatim from connector, local git hash-object verified:
- src/openrouter.mjs a6cbd0ac89d97239ab5b70d7bd7aba7d087a7232
- src/pricing.mjs 38fc3db9ef39d86c64eedb247b6ea085d97e643f
- src/errors.mjs 6a65dd945ff4d7a9413bd79c760e67926752a45f
- src/meeting-cancellation.mjs 663b2131beb1aa4129a4f4130526bb55819c7e68
- tests/local-inference-contract.test.mjs 37154fd8aaf2b5d6c892fa4a19c32f2d2749965e

Two tests demonstrate the source-derived projection ambiguity and context-limit counterexample; four execute the unchanged actual hosted provider adapter with injected synthetic responses to establish existing completion, identity, usage and cancellation safeguards. The synthetic projection is not executed GG-CORE code, and the hosted payload is a test vehicle, not a proposed local provider translation. No external requests. Cargo/rustc absent, no native GG-CORE/Verdant execution, no complete C-Suite regression run or measured model output. Same-agent review identified no authority change; this research test intentionally does not attempt to admit a local provider.

## Next research obligations

- Examine exact model manifests, GGUF context and multi-turn template capability, and upstream evidence-preserving response alternatives without weakening the secure runtime.
- Compare typed local classification/embedding (separate tasks) against existing local retrieval and paid skill routing on representative synthetic cases; no assumed savings for replacing already-local work.
- Native Verdant: qualify the isolated shared-reference evaluator and separate mutation path with a declared toolchain, feature/dependency inventory, >16 passages, unknown/contradiction/negation and multilingual cases. No engine session or custody adoption inferred.
- Preserve the existing quality floors, no per-case degradation, authority/isolation, bounded calls, explicit admission and actual measured outcomes. No live inference authorized. Track operational admission under #18; no new issues or closures.

## Successor integration discovery

The protected-main findings above remain valid at their pin. Separate GG-CORE Campaign A candidate 28ef4147 adds usage/termination evidence and structured generation, with remaining filter distinction, identity and qualification gaps. [Successor research and executed routing contract probe](local-routing-candidate.md). No runtime adoption.
