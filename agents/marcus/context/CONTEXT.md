# Marcus | forecast-readiness context contract

**Status:** pilot / evaluation only. Entry point: [ADR-018](../../../docs/adr/adr-018.md). This folder indexes the canonical persona; it does not relocate or duplicate it.

## Inputs

- Reference: [canonical persona](../persona.md), [forecast section manifest](forecast.json), [pinned executive skills](../../stacks.json).
- Working: [fictional forecast fixture](../../../benchmarks/icm-case.json) and [adversarial forecast fixtures](../../../benchmarks/icm-adversarial-cases.json). The actual request, history and organization-scoped source packet remain in the meeting runtime; no persistent data is read by this context contract.
- Do not generalize the route to a real request, another officer, or a broader commercial task.

## Process

1. Preserve the full persona and stack as the baseline.
2. Verify the complete source digest and every selected contiguous range before assembling exact text.
3. Apply the existing host policy, mandate, evidence and artifact contracts, and the same complete pinned skills without change.
4. On changed source, altered default skill identity/content, or unsupported route use the original full persona and invalidate the projected candidate. If a valid projected response requests `NEED_FULL_PERSONA`, make at most one full-persona retry with the same provider and source packet, preserving unresolved evidence gaps. A recovered full response is not a successful projection or token-saving claim.
5. Record source/section/projection digests, selected and deferred exact range coverage and byte counts privately; retain the ordinary evidence and artifact receipts.

## Outputs and check

The output is an in-memory prompt plus private evaluation receipt; normal workspace state is unchanged. Run `node --test tests/persona-context.test.mjs` from the repository root. Synthetic transport and byte checks are not live behavioral acceptance. The paired quality gate in the [evaluation protocol](../../../docs/qualification/context-evaluation.md) remains mandatory. No live calls until separately authorized.

The forecast manifest now binds three reviewed dependency groups to exact source ranges and the two complete ordered default skill content digests. This is a bounded contract for the frozen forecast task, not a claim that the dependency map covers every revenue task. Missing methods trigger a structured response status, separate from missing business evidence. The full retry cannot request another persona expansion, bypass context capacity, emit an incomplete initial draft, change provider, or approve a decision. A failed retry has no result; attempt receipts are retained.

The optional `icm-task` evaluation candidate binds a whole-skill partition in the same manifest: complete MEDDPICC Opportunity Assurance loaded, complete Sandler Conversation Strategist deferred. The original default stack is still verified in full before any narrower delivery. This is not a deletion, a general-purpose router, or a quality-qualified instruction substitution. Full recovery restores all default skills and the complete persona. See [ADR-018](../../../docs/adr/adr-018.md#whole-skill-task-delivery-comparator).
