# P1 prompt capacity: necessary byte-bound research

2026-12-07. C-Suite 9ca75b3f3add8639df341b8eb7f2110444a3d3f6; candidate GG-CORE Campaign A 28ef4147d12adc49b809697624735e9fce41ab4d, not adopted or released. P1 partial: static byte bound completed; actual model identity, tokenizer and runtime capacity blocked.

[Structured wire](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/28ef4147d12adc49b809697624735e9fce41ab4d/core-runtime/src/ipc/protocol_structured.rs) rejects prompt length greater than MAX_TEXT_BYTES. [Input validator](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/28ef4147d12adc49b809697624735e9fce41ab4d/core-runtime/src/engine/input.rs) sets 65536 UTF-8 bytes (blob 2286faa1afca54ffb915cc17b1c890dd5a13c309). This is separate from token context. [Config](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/28ef4147d12adc49b809697624735e9fce41ab4d/core-runtime/src/config.rs) defaults max context and queue context to 4096; [GGUF settings](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/28ef4147d12adc49b809697624735e9fce41ab4d/core-runtime/src/config_gguf.rs) default GG_CORE_N_CTX 2048. These are defaults, not observed exact installed settings. [Structured admission](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/28ef4147d12adc49b809697624735e9fce41ab4d/core-runtime/src/engine/inference_structured.rs) validates text and context; [native backend](https://github.com/MythologIQ-Labs-LLC/GG-CORE/blob/28ef4147d12adc49b809697624735e9fce41ab4d/core-runtime/src/engine/gguf/execute_structured.rs) tokenizes, checks prompt room and bounds generation by remaining context. Model card or configured n_ctx alone cannot prove fit. No blanket claim about all other provider paths.

Actual nontruncated C-Suite Git tree at the source pin used for exact UTF-8 blob sizes. Library loader concatenates pinned package entrypoints with two LF bytes; verify each entrypoint tree SHA against registry, and add only persona bytes plus complete selected method bodies (no policy, wrappers, context, preference, template, role or output allowance). Existing meeting.mjs sends the entire persona and selected method content. These are necessary lower bounds, not token counts, prompt sizes or actual quality. Role-index routing uses compact metadata instead of the full persona and remains separately eligible for research.

| Officer | Persona bytes | Full core lower bound | All available methods lower bound |
|---|---:|---:|---:|
| alex | 66745 | 93026 | 151869 |
| marcus | 74748 | 147605 | 188911 |
| priya | 74681 | 86639 | 173676 |
| elena | 71294 | 96928 | 213173 |
| nadia | 67201 | 129399 | 168313 |
| adrian | 58194 | 70225 | 162367 |
| morgan | 28909 | 40767 | 125011 |
| daniel | 31783 | 41798 | 124691 |
| samira | 29192 | 73010 | 157181 |

7/9 full-core lower bounds, 9/9 all-method lower bounds and 13/18 benchmark minimum-method lower bounds exceed the structured byte cap even before overhead. Other cases are unknown, not passes. The 5 remaining minimum-method cases are morgan-record, morgan-ambiguous, daniel-variance, samira-claim, samira-injection. Do not strip persona, methods, evidence, or bypass security to fit. Reassess exact supported higher-capacity path or upstream limit changes with evidence and owner decision; use existing hosted routing policy until admission. This result does not establish quality parity or disqualify compact task-specific skill routing. No architecture determination.

Executed Node 22.16.0 four research suites: 29/29 passed, 4 new. TAP SHA-256 655c4e5f867621894c399982195a6bf2f7d210402b6a123f18d38218f466b051. Exact inventory blob 4beff01a3456379bfd12d9f919d83e1db06f2276, research module 33dc085dc15adbf15721fc5d21899a415065d548, tests c4ec97d959131a1d5b10e5f45fce9297b20ec4f6. Static connector inventory checks and local synthetic evaluator tests distinct. No full suite, native tokenizer, Rust or model execution. No actual model selected; no license or context claim from filenames. P1 needs exact model bytes/runtime/template, full formatted packet and actual tokenizer/installed configuration before promotion; P2/P3 live evaluation not authorized. Keep independent product construction moving where qualification permits; no open issue closure or ratchet change.
