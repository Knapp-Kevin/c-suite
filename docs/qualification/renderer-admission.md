# Renderer candidate admission review (#14)

Status: PINNED / NOT ADOPTED. No renderer code or binary imported. No benchmark run.

Authoritative upstream: [afflom/verdant-engine v2.22.4](https://github.com/afflom/verdant-engine/releases/tag/v2.22.4), published 2026-11-25. Git tag directly resolves to [9d22f5ac364db8352d12434e1c9c3dbed65ac6c9](https://github.com/afflom/verdant-engine/tree/9d22f5ac364db8352d12434e1c9c3dbed65ac6c9). Root LICENSE explicitly MIT OR Apache-2.0, blob 06daab1434a2b27becb232da5272efc4e93de299. MIT and Apache texts present. This is repository-level evidence, not blanket rights for every asset or bundled dependency.

Pinned Cargo.lock blob a2e898bf94b46dccc43baceb2a75fab85694f1c9 contains two distinct Git source pins:
- [uor-matmul c00aa3bb](https://github.com/UOR-Foundation/uor-matmul/tree/c00aa3bb34bdc7e8b0348879b5c32b4e842b1c4a), LICENSE MIT (blob 3bd0b7d2d3135ff1c197e1f30fdd41ff9a16615a).
- [compression 88bfaf1d](https://github.com/UOR-Foundation/compression/tree/88bfaf1d7ff1709b65c923966a009c9078720665), workspace license MIT OR Apache-2.0; both license texts read at pin.

Upstream deny.toml blob 2f9d98d31d3a8a13428b0ee559ab87433a35425f permits MIT, Apache-2.0, CC0-1.0, Unicode-3.0 and Zlib, includes generated-code license clarifications and denies unknown Git sources. This is policy, not an observed cargo-deny pass. Complete resolved target-feature dependency inventory, registry license/notices, generated code and asset provenance, advisory and binary/source correspondence remain NOT_RUN.

## Smallest candidate surface

Inspect the standalone site/scene-renderer.mjs at blob 869440d39f5f98f00f35ddc56b4f70d4c7450683 (exports WebGL and canvas renderer constructors) and the wasm32 verdant-wasm target with verdant-core default features disabled (manifest blob 55b149c1a8befd68c5a167ef22eb2514f8a79b26). Do not bundle the upstream demo, network, custody, identity, inference, audio, or storage stack as part of the renderer evaluation. This is a renderer isolation boundary, not a rejection of separately researched local inference capabilities. See [intelligence discovery](verdant-intelligence-discovery.md). No engine-owned authority, credentials or organization data. Compare a renderer-only adapter against existing portrait baseline; if dependency/asset isolation cannot be demonstrated, retain baseline and evaluate a smaller renderer.

## Benchmark protocol proposal (not owner-approved)

Use an actual declared Windows desktop browser with hardware/GPU/driver/browser version recorded and a lower-capability baseline separately declared before measuring. Use identical nine-seat synthetic scene, assets, viewport and interaction script; compare cold startup, first usable transcript, frame intervals p50/p95, peak JS/Wasm/GPU memory where observable, selection/speaker accuracy, context-loss recovery and still portrait fallback. Keep the transcript and controls usable during loading/failure. Proposed p95 frame budget remains 33.3 ms per ADR-011; do not invent startup/memory budgets or treat unavailable counters as zero. Owner approval of devices and limits required before acceptance. No W3 acceptance until W2 acceptance. No live inference, Actions, new dependency, download or deployment. #14 remains open.
