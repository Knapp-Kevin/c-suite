# C-Suite architecture decision register

**Purpose:** the ultimate boardroom of agentic advisors for strategic business guidance. This is the canonical proposed target architecture, not a claim of implementation. Current implementation is documented in [architecture.md](../architecture.md). Owner direction on 2026-12-05 establishes a least-capable-first release sequence. Further technology choices are proposals pending the corresponding qualification gates.

## Protected principles

- Decision quality and evidence sufficiency outrank token count and visual polish.
- Complete portable personas, core/crossover skill integrity, principal decision authority, local-first data boundary and explicit provider consent.
- One meeting state, one artifact/decision model, multiple optional views; no native or 3D rewrite of intelligence.
- Ordinary text-only LLMs can propose structured documents and deterministic chart data; no image generation or multimodal inference requirement.
- No GitHub Actions. Qualify with local tests, actual browser/provider/user evidence when authorized. Keep earlier release independent of later optional features.

## Release sequence and gate

| Lane | Scope | Entry/exit gate |
|---|---|---|
| W1 Executive workspace | Text, documents, tables, deterministic charts, register, isolated local knowledge, typed state/events, adaptive methods and provider contracts | Source continuity; actual local browser journey, artifact/schema and decision approval/isolation, decision-quality and live-provider qualification. |
| W2 Conference | Same state, original still portraits, active speaker, shared artifact surface; optional animation and voice | W1 accepted; still portrait and view-switch acceptance independent of audio/animation. |
| W3 Immersive | Optional Verdant candidate, portable assets, seated view, camera and spatial audio as later enhancement | W2 accepted; renderer spike and fallback proof, asset rights, real performance evidence. |
| Optional lanes | Scenario simulation, desktop shell, local inference | Independent business value and qualification; do not gate W1 or W2. |

## Decision register

| Record | Tracking issue | Lane |
|---|---|---|
| [ADR-001: Browser-first product and staged release architecture](adr-001.md) | [#4](https://github.com/Knapp-Kevin/c-suite/issues/4) | See record |
| [ADR-002: Incremental TypeScript application foundation](adr-002.md) | [#5](https://github.com/Knapp-Kevin/c-suite/issues/5) | See record |
| [ADR-003: Meeting event protocol and bounded streaming](adr-003.md) | [#6](https://github.com/Knapp-Kevin/c-suite/issues/6) | See record |
| [ADR-004: Executive workspace, document artifacts and decision register](adr-004.md) | [#7](https://github.com/Knapp-Kevin/c-suite/issues/7) | See record |
| [ADR-005: Deterministic analytical visualization contract](adr-005.md) | [#8](https://github.com/Knapp-Kevin/c-suite/issues/8) | See record |
| [ADR-006: Organization-isolated knowledge and decision persistence](adr-006.md) | [#9](https://github.com/Knapp-Kevin/c-suite/issues/9) | See record |
| [ADR-007: Context optimization and indexed executive expertise](adr-007.md) | [#10](https://github.com/Knapp-Kevin/c-suite/issues/10) | See record |
| [ADR-008: Inference provider boundary and local AI integration](adr-008.md) | [#11](https://github.com/Knapp-Kevin/c-suite/issues/11) | See record |
| [ADR-009: Conference mode and original executive portraits](adr-009.md) | [#12](https://github.com/Knapp-Kevin/c-suite/issues/12) | See record |
| [ADR-010: Optional voice and accessible speech interaction](adr-010.md) | [#13](https://github.com/Knapp-Kevin/c-suite/issues/13) | See record |
| [ADR-011: Verdant engine rendering qualification and immersion](adr-011.md) | [#14](https://github.com/Knapp-Kevin/c-suite/issues/14) | See record |
| [ADR-012: Portable 3D presentation identity and embodiment](adr-012.md) | [#15](https://github.com/Knapp-Kevin/c-suite/issues/15) | See record |
| [ADR-013: Strategic simulation and evidence-based progression](adr-013.md) | [#16](https://github.com/Knapp-Kevin/c-suite/issues/16) | See record |
| [ADR-014: Conditional desktop packaging and native boundary](adr-014.md) | [#17](https://github.com/Knapp-Kevin/c-suite/issues/17) | See record |
| [ADR-015: Release qualification and decision-quality gates](adr-015.md) | [#18](https://github.com/Knapp-Kevin/c-suite/issues/18) | See record |
| [ADR-016: Dual-delivery browser and Tauri v2 (Rust) desktop architecture](adr-016.md) | [#17](https://github.com/Knapp-Kevin/c-suite/issues/17) | Dual-delivery |
| [ADR-017: Portable persona Markdown integrity and manifest decoupling](adr-017.md) | [#2](https://github.com/Knapp-Kevin/c-suite/issues/2) | W1 |

## Implementation order

1. W1 foundation: ADR-001, ADR-002, ADR-003; retain existing runtime and accessible UI as fallback.
2. W1 workspace: ADR-006 (minimal persistence), ADR-004, ADR-005. Start with plain text, tables, line/bar charts; expand chart types incrementally.
3. W1 intelligence and qualification: ADR-007, ADR-008, ADR-015; parallel where dependencies permit. No automatic provider or paid fallback.
4. W2: ADR-009; optional ADR-010 only after basic conference works.
5. W3: ADR-011 qualification before ADR-012 advanced embodiment.
6. ADR-013 and ADR-014 separate optional lanes after W1; neither delays conference nor requires immersion.

Existing [#1](https://github.com/Knapp-Kevin/c-suite/issues/1) and [#2](https://github.com/Knapp-Kevin/c-suite/issues/2) remain umbrella obligations. Each ADR has one individual issue; issues track implementation and acceptance, the versioned documents govern design. Changes to accepted scope require a successor record or explicit owner-approved amendment. No release is implied by creating these records.
