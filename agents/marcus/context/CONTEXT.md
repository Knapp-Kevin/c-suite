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
4. On changed source or unsupported route use the original full persona. A fallback is not valid evidence of a successful projection.
5. Record source/section/projection digests, selected and deferred exact range coverage and byte counts privately; retain the ordinary evidence and artifact receipts.

## Outputs and check

The output is an in-memory prompt plus private evaluation receipt; normal workspace state is unchanged. Run `node --test tests/persona-context.test.mjs` from the repository root. Synthetic transport and byte checks are not live behavioral acceptance. The paired quality gate in the [evaluation protocol](../../../docs/qualification/context-evaluation.md) remains mandatory. No live calls until separately authorized.
