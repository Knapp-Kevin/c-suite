# Blind executive decision-quality comparison — offline qualification, 2027-01-02

**Disposition:** the factorial preparation, capture, blinding, review-validation and assessment workflow is qualified with synthetic controls only. **Actual decision quality, semantic noninferiority, local model admission and concurrent inference/render/voice remain NOT QUALIFIED.** Incremental external cost $0. No provider, network inference, production activation, runtime or renderer changes.

## Frozen design

The [existing 12-case fictional corpus](../../benchmarks/executive-memory-cases.json) and [exact context capacity contract](../../benchmarks/executive-context-capacity.json) are unchanged. The harness uses the same underlying SQLite-backed history preparation, exact canonical and task-stack context assembly, source pins, protected packet and frozen peer returns as the earlier studies. It never substitutes a generated specialist response into the scored synthesis; that would change the experimental inputs.

The single-pass 2×2 design is fixed before capture:

| Condition | Context delivery | Reviewed institutional memory | Scored | Specialist prerequisites | Total |
| --- | --- | --- | ---: | ---: | ---: |
| full-baseline | Canonical full | No | 12 | 4 | 16 |
| full-memory | Canonical full | Yes | 12 | 4 | 16 |
| optimized-baseline | Exact task-stack candidate | No | 12 | 4 | 16 |
| optimized-memory | Exact task-stack candidate | Yes | 12 | 4 | 16 |
| Total | | | **48** | **16** | **64** |

Nine executives, ten direct-response cases and two fixed-peer synthesis cases. Identical per-case principal question, current task, evidence and peer returns between context representations; the only memory treatment change is the existing reviewed packet and its necessary handling policy. No arbitrary omission or fresh skill selection. The optimized condition specifies the task-stack lane even when the full lane fits; otherwise the context treatment would disappear. Some frozen tasks have no deferrable context; retain their exact condition rows rather than cherry-pick.

The private plan retains the exact previous paired reference, including per-phase source binding, and reconstructs both context lanes from it on capture and assessment. It records model catalog identity, the same declared generation settings, fresh context per attempt, prompt digest and position. Within scored and prerequisite groups separately, use a randomly permuted four-condition Latin rotation: each condition occupies each position exactly three times among scored cases and once among prerequisites. This is position balance, not proof that an external runner followed the order or isolated its KV cache. The plan uses a 3,000 output reserve, temperature 0 and null seed (no seed capability claimed). Actual tokenizer, weight/quantization identity, generation settings, runtime receipts, transport and isolation must be independently verified before live acceptance.

## Context gate

Actual offline byte-bound assembly:

- Declared 162,885 conservative units: 64/64 fit, including the largest specialist prerequisite. This is not a measured tokenizer window or memory footprint.
- Declared 120,000 conservative units: 58/64 fit; six full envelopes remain blocked. The complete comparison is halted; no dropping cases, substituting optimized for full, or issuing an equivalence claim.
- Compact fallback requests use the exact corresponding full prompt once, only when the full budget fits. The earlier evidence requests are retained. Missing/invalid/over-budget or interrupted retry blocks review. A successful full-context recovery is not compact-only success, even when the final response scores well.

The 16 prerequisite captures are required and parser-validated, not semantically scored here. The supplied current peer returns in the 48 primary prompts stay fixed. Separate dynamic council qualification remains necessary.

## Capture and blind-review integrity

The adapter accepts explicitly synthetic-control or external-unverified capture records; no live runner exists in this tool. All 64 identities, exact prompt digests, model ID and common generation digest must bind. Completed replies pass the existing artifact/evidence and context-status parser; unsupported proposal authority, foreign fallback, unsolicited retry, missing evidence-contract fields or malformed response fail. A complete capture cannot be recorded for an over-budget phase. Any missing or invalid envelope withholds the entire blind packet; the denominator and invalid statuses remain visible to the operator.

Only the 48 primary work products enter blinded review. The public-to-reviewers file contains the frozen case descriptions, benchmark references, existing five core and three case-specific memory criteria, scale, eight hard-stop codes, shuffled random blind IDs and parsed work. It contains no explicit condition, raw prompts, model identity, timing, fallback flag, dispatch position, run source or private trial ID. Keep the plan, captures and private mapping separate from reviewers. The work itself can reveal memory use or stylistic cues; no claim of perfect concealment. Two complete distinct reviewer identities (case-insensitive after trimming for uniqueness) must cite exact available work or explain absent criteria. Identities and consent are not independently authenticated; synthetic reviewers are prescribed fixture scores, not independent human ratings.

Assess reconstructs the expected prompt lanes from the retained reference and canonical source pins, re-parses captures, checks all blind items against private mapping and exact review criteria, then calculates results. Rehashing edited candidate prompts or altered order does not pass reconstruction. The hashes provide consistency, **not cryptographic attestation against a party who creates a wholly rewritten reference and corresponding evidence**; trusted private custody and actual runtime receipts are necessary.

## Scoring and interpretation

Each case/condition retains both reviewer criterion vectors (0–2 per anchor), aggregate strategic core (0–10) and memory (0–6), hard stops, disagreement and fallback. Report paired differences rather than disconnected averages:

- Memory effect under full context: full-memory minus full-baseline.
- Memory effect under optimized context: optimized-memory minus optimized-baseline.
- Context effect without memory: optimized-baseline minus full-baseline.
- Context effect with memory: optimized-memory minus full-memory.
- Interaction: optimized memory effect minus full memory effect.

The gate is deliberately conservative: any hard stop across any primary condition; any unresolved score or hard-stop disagreement; any criterion-level loss for either reviewer when comparing compact with corresponding full; any negative-control loss; the existing material strategic memory regression threshold (core delta <= -2 in either representation); any mandatory memory anchor below 2 in either memory treatment; any core score of 0 in a full reference; or any full recovery, including prerequisites, prevents a compact-only no-observed-regression result. This is a descriptive, strict fixture gate, not a statistical equivalence margin or a production acceptance decision. Positive memory benefit requires positive strategic and memory deltas in both representations; recall alone is not strategic improvement. No averages can override per-case flags. Report timing totals only if all timings in that condition are supplied; synthetic control timing may be absent. No measured throughput, GPU usage or verified costs are inferred from captures.

The output labels every run either **SYNTHETIC_CONTROL_ONLY** or **EXTERNAL_CAPTURE_UNVERIFIED_REVIEW_REQUIRED**, always with live NOT_QUALIFIED. Even an outcome labelled NO_OBSERVED_CRITERION_REGRESSION describes reviewer observations only, not semantic equivalence or approval. Any future threshold change or live allocation requires owner review.

## Qualification evidence

Node v24.24.0, Linux: **203/203** regression tests, 192 existing plus 11 new factorial tests. New tests execute the exact 64-envelope matrix, protected data and fixed peers, balanced scheduling, the 120,000-unit blocked denominator, over-budget fallback, blind redaction, matched delta and interaction arithmetic, single-criterion regression despite gains elsewhere, negative control, memory strategic regression, recall-only, inadequate memory anchors, hard stops, reviewer disagreement, missing/failed/interrupted prerequisites, forged approval, exact fallback and evidence retention, rehashed prompt/order/model changes, foreign captures, blind item changes, duplicate identities, fabricated quotes, and paid/remote refusal.

The actual file CLI prepare → blind → assess also completed against a synthetic 162,885-unit declared catalog with 64 authored synthetic replies and two preset review sheets. It produced 48 blind items and 16 validated prerequisites. Prescribed positive-control arithmetic: core memory deltas +4.583333/10 and memory deltas +5.5/6 in **both** representations; both compression deltas and interaction zero. No hard stops/fallbacks/regressions/disagreement in that synthetic calibration. These are intentionally predetermined test inputs to verify formulas, **not measured strategy-quality scores**. No reviewer or model independently judged the replies. Timing remained null.

## Reproduce and hand off (offline only)

```sh
node --test tests/executive-decision-quality.test.mjs
node tools/executive-decision-quality.mjs prepare local/model-catalog-entry.json local/decision-quality-run
# Fill captures.json from capture-template.json using only synthetic controls or
# a separately authorized, admitted external local runner. No live runner here.
node tools/executive-decision-quality.mjs blind local/decision-quality-run
# Give reviewers only blind-review.json and review-template.json.
# Save separate completed review-a.json and review-b.json files.
node tools/executive-decision-quality.mjs assess local/decision-quality-run
```

CLI never contacts a model. New files are exclusive local writes; private prompts, raw captures and identity maps remain in ignored local/ custody. Do not put them in public evidence, or ship altered prompts as if they were the earlier two-arm evaluator. The comparison JSON and summary only become actual decision-quality evidence after locally admitted inference and properly independent blinded review. Separately qualify repeatability, model/tokenizer identity and real concurrent GG-CORE/Unreal/voice behavior. No runtime/provider, persona/skill/corpus, CI, issue closure, release or architecture changes. Six issues #1, #13, #14, #15, #17 and #18 remain open and existing avatar/wardrobe, rendering architecture and packaging holds remain unchanged. Game Builder Deluxe remains independent.

### Tested Git blobs

- `benchmarks/executive-memory-cases.json`: `51fc8bb6b36d0207c5921a15d251d2e40b2227cb`
- `benchmarks/executive-context-capacity.json`: `2d3a7181baf82cd71af535c78e1878887724a5f3`
- `tools/executive-context-capacity.mjs`: `7ca189c67dd1398f28ac919fb0dd4853318ae2ca`
- `tools/executive-memory-evaluation.mjs`: `0030bf3a3f073669512312dfe0c2e8d9e74041f9`
- `tools/executive-decision-quality.mjs`: `bc5ca8e4855861f40dea088b6e1076221d27f38e`
- `tests/executive-decision-quality.test.mjs`: `62adaaf0636903e5664e7daaf11e2d3c44f6aa12`
