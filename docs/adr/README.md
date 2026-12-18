# C-Suite architecture decision register

**Purpose:** the ultimate boardroom of agentic advisors for strategic business guidance. This is the canonical architecture decision register; decision adoption, scoped implementation closure and release acceptance are separate. Current implementation is documented in [architecture.md](../architecture.md). Owner direction on 2026-12-05 establishes a least-capable-first release sequence. ADR-016 selects dual delivery; ADR-011 selects browser-native WebGL2 for optional immersion (qualification remains open). Other candidate choices remain subject to their corresponding qualification gates.

## Protected principles

- Decision quality and evidence sufficiency outrank token count and visual polish.
- Complete portable personas, core/crossover skill integrity, principal decision authority, local-first data boundary and explicit provider consent.
- One meeting state, one artifact/decision model, multiple optional views; no duplicate intelligence or logic in native or 3D frontends.
- Ordinary text-only LLMs can propose structured documents and deterministic chart data; no image generation or multimodal inference requirement.
- No GitHub Actions. Qualify with local tests, actual browser/provider/user evidence when authorized. Keep earlier release independent of later optional features.

## Release sequence and gate

| Lane | Scope | Entry/exit gate |
|---|---|---|
| W1 Executive workspace | Text, documents, tables, deterministic charts, register, isolated local knowledge, typed state/events, adaptive methods and provider contracts | Source continuity; actual local browser journey, artifact/schema and decision approval/isolation, decision-quality and live-provider qualification. |
| W2 Conference | Same state, original still portraits, active speaker, shared artifact surface; optional animation and voice | W1 accepted; still portrait and view-switch acceptance independent of audio/animation. |
| W3 Immersive | Optional browser-native WebGL2 renderer, portable assets, seated view, camera and spatial audio as later enhancement; Verdant research retained | W2 accepted; renderer spike and fallback proof, asset rights, real performance evidence. |
| Dual delivery | Browser remains first-class; Tauri v2 desktop shell with staged native backend migration (ADR-016) | Desktop-specific security, packaging and Windows lifecycle qualification; does not gate browser W1. |
| Optional lanes | Scenario simulation, local inference and optional presentation | Independent business value and qualification; do not gate W1 or W2. |

## Decision register

| Record | Tracking issue | Disposition (2026-12-18) |
|---|---|---|
| [ADR-001: Browser-first product and staged release architecture](adr-001.md) | [#4](https://github.com/Knapp-Kevin/c-suite/issues/4) | Closed; browser baseline |
| [ADR-002: Incremental TypeScript application foundation](adr-002.md) | [#5](https://github.com/Knapp-Kevin/c-suite/issues/5) | Closed; typed boundary |
| [ADR-003: Meeting event protocol and bounded streaming](adr-003.md) | [#6](https://github.com/Knapp-Kevin/c-suite/issues/6) | Closed; protocol |
| [ADR-004: Executive workspace, document artifacts and decision register](adr-004.md) | [#7](https://github.com/Knapp-Kevin/c-suite/issues/7) | Closed; workspace |
| [ADR-005: Deterministic analytical visualization contract](adr-005.md) | [#8](https://github.com/Knapp-Kevin/c-suite/issues/8) | Closed; deterministic charts |
| [ADR-006: Organization-isolated knowledge and decision persistence](adr-006.md) | [#9](https://github.com/Knapp-Kevin/c-suite/issues/9) | Closed; isolation |
| [ADR-007: Context optimization and indexed executive expertise](adr-007.md) | [#10](https://github.com/Knapp-Kevin/c-suite/issues/10) | Closed; build scope; live comparisons deferred |
| [ADR-008: Inference provider boundary and local AI integration](adr-008.md) | [#11](https://github.com/Knapp-Kevin/c-suite/issues/11) | Closed; build scope; live provider deferred |
| [ADR-009: Conference mode and original executive portraits](adr-009.md) | [#12](https://github.com/Knapp-Kevin/c-suite/issues/12) | Closed; conference baseline |
| [ADR-010: Optional voice and accessible speech interaction](adr-010.md) | [#13](https://github.com/Knapp-Kevin/c-suite/issues/13) | Open; local voice preview |
| [ADR-011: Verdant engine rendering qualification and immersion](adr-011.md) | [#14](https://github.com/Knapp-Kevin/c-suite/issues/14) | Browser-native selected; qualification open; Verdant research retained |
| [ADR-012: Portable 3D presentation identity and embodiment](adr-012.md) | [#15](https://github.com/Knapp-Kevin/c-suite/issues/15) | Open; presentation manifests, rig qualification pending |
| [ADR-013: Strategic simulation and evidence-based progression](adr-013.md) | [#16](https://github.com/Knapp-Kevin/c-suite/issues/16) | Closed; simulation baseline |
| [ADR-014: Conditional desktop packaging and native boundary](adr-014.md) | [#17](https://github.com/Knapp-Kevin/c-suite/issues/17) | Open; selection refined by ADR-016 |
| [ADR-015: Release qualification and decision-quality gates](adr-015.md) | [#18](https://github.com/Knapp-Kevin/c-suite/issues/18) | Open; cross-lane acceptance |
| [ADR-016: Dual-delivery browser and Tauri v2 (Rust) desktop architecture](adr-016.md) | [#17](https://github.com/Knapp-Kevin/c-suite/issues/17) | Accepted; source scaffold, native qualification open |
| [ADR-017: Portable persona Markdown integrity and manifest decoupling](adr-017.md) | [#2](https://github.com/Knapp-Kevin/c-suite/issues/2) | Implemented; #2 remains open |
| [ADR-018: Selective interpretable executive context](adr-018.md) | [#2](https://github.com/Knapp-Kevin/c-suite/issues/2), [#18](https://github.com/Knapp-Kevin/c-suite/issues/18) | Evaluation-only Marcus forecast pilot; production promotion withheld |

## Historical implementation order (initial architecture)

1. W1 foundation: ADR-001, ADR-002, ADR-003; retain existing runtime and accessible UI as fallback.
2. W1 workspace: ADR-006 (minimal persistence), ADR-004, ADR-005. Start with plain text, tables, line/bar charts; expand chart types incrementally.
3. W1 intelligence and qualification: ADR-007, ADR-008, ADR-015; parallel where dependencies permit. No automatic provider or paid fallback.
4. W2: ADR-009; optional ADR-010 only after basic conference works.
5. W3: ADR-011 qualification before ADR-012 advanced embodiment.
6. ADR-013 and ADR-014 separate optional lanes after W1; neither delays conference nor requires immersion.

Existing [#1](https://github.com/Knapp-Kevin/c-suite/issues/1) and [#2](https://github.com/Knapp-Kevin/c-suite/issues/2) remain umbrella obligations. Issues track implementation and acceptance; successor decisions may reuse existing issues (ADR-014/016 share #17, ADR-017 uses #2). Versioned records govern design. Changes to accepted scope require a successor record or explicit owner-approved amendment. No release is implied by creating these records.

## Current execution direction (2026-12-18)

- Prioritize usable browser inference and the hardened Stage 1 desktop shell in parallel with applicable W1 acceptance; existing gated operational checks remain deferred until explicitly authorized.
- Follow [ADR-016](adr-016.md) for native migration, desktop security and the proposed bounded Prism evaluation. No Prism dependency is selected or required for release.
- Follow the [current issue sequence](../qualification/issue-sequence.md#current-execution-order-2026-12-18). Preserve seven-issue ceiling; do not confuse an issue closure with production or assistive-technology acceptance.
