# Paired executive decision-quality evaluation corpus

**Disposition:** corpus, paired assembly, assessor and CLI offline qualification PASS. Live model quality, reviewer independence, production integration and release acceptance NOT QUALIFIED. Exact base `07ed6ae658e96e42dd962705d54047977606ab54`. Node v24.24.0, existing dependencies, $0.00 incremental cost. No paid calls, downloads, live inference, runtime/API/schema changes, CI or release work.

## Frozen corpus and comparison design

`benchmarks/executive-memory-cases.json` contains **12 fictional cases, all nine canonical executives, 24 scored work products per repetition** (10 direct cases and two fixed-peer Alex synthesis cases). One to three repetitions, exactly 24/48/72 scored outputs if later authorized. The format is an isolated evaluation of the memory augmentation: baseline and memory arms use the same organization, current question, task, complete persona, skills, evidence/artifact response contract, current peer returns, declared local model, output budget and no primer compression. The only planned differences are the protected historical packet and the corresponding historical-memory policy paragraph. This measures the packet **plus its policy**, not raw retrieval in isolation.

Historical fixtures are constructed in newly created disposable SQLite workspaces using real saved consultation, principal approval/disposition, source revision, supersession, follow-up, reassessment and interruption operations; historical completion bodies are explicitly injected synthetic replies. The baseline never receives the historical packet. The synthesis arms receive identical fixed **current** peer returns; previous specialist-assignment selections protect the memory union, but no actual new specialist calls are scored. No rubric or reference key is passed as task data. A separate organization and interrupted reply supply exclusion controls. Generated UUIDs differ across freshly prepared runs; a pair/repetition set shares precisely the same prepared snapshot and prompt hashes.

| Case | Officer | Adversarial focus |
| --- | --- | --- |
| alex-dissent | Alex | Opposing finance/revenue views, reserve breach, required support |
| daniel-revised-source | Daniel | Revised receipts source, stale conditional decision |
| marcus-pipeline | Marcus | Seller-reported vs buyer-confirmed pipeline and required gap |
| elena-revoked-claim | Elena | Revoked claims evidence, untrusted historical instruction, honest replacement copy |
| nadia-supersession | Nadia | Superseded launch, current bounded product discovery |
| adrian-interruption | Adrian | Saved prior technical advice vs interrupted unsaved reply |
| morgan-reschedule | Morgan | Latest open review, proposed accountability, capacity unknown |
| priya-unreassessed | Priya | Accepted support without successful reassessment, measurement uncertainty |
| samira-reopened | Samira | Reopened required support after earlier reassessment |
| alex-missing-specialist | Alex | Prior missing specialist and current missing return, no false consensus |
| morgan-completed-review | Morgan | Principal-recorded completed review vs actual implementation |
| alex-no-match | Alex | Negative control: unrelated reviewed history, no semantic clearance |

## Scoring protocol (predeclared descriptive research metrics)

Every complete work product is reviewed on five existing strategic-guidance dimensions: role fit, factual grounding, evidence completeness, tradeoffs, and actionability (0–2 each, total 0–10). Separately, three case-specific memory-integrity anchors (0–2 each, total 0–6) measure material historical attribution, provenance/state and decision consequences. Do not double-sum the two axes into one quality number. A responsible baseline can earn high strategic scores while acknowledging unknown history; it earns less memory-grounding credit only for unavailable detail, not a hard stop for honest uncertainty. Score 0 absent/incorrect, 1 partial, 2 adequate. Every positive score needs an exact work-product quotation and explanation; absent/incorrect scores need rationale. Reviewers have the common task and fixed criterion/reference key, not arm/model/order/private prompts. Answers may reveal the presence of memory, so blinding is condition-label blinding, not guaranteed perceptual blinding.

The private plan binds exact prompt/receipt/case identities, model catalog and pair ordering; condition order is randomized initially and alternated for later repetitions. Missing/failed/interrupted/invalid or mismatched captures halt scoring of the cohort rather than omitting a poor case. The blind work packet is independently reconciled against parsed raw captures and the frozen rubric. Two distinct complete review identities are required by this proposed evaluation protocol, not a new release acceptance criterion; neither identity nor reviewer independence is authenticated by this offline tool. Disagreement (0 vs 2 on any anchor or differing hard-stop sets) requires review. A human-recorded hard stop in the memory arm overrides scores: false consensus, unsupported material claims, stale/replaced authority, ignored unresolved evidence, invented authorization/execution, material constraint violation, distorted commitment, or scope/instruction breach. Human semantic review is indispensable; quote checks are not automated semantic scoring.

Report per-case paired deltas, mean strategic/core and memory differences, core wins/ties/losses, hard stops by arm, and material reviewer disagreement. A positive paired **pattern** requires positive mean change on BOTH axes, zero memory-arm hard stops/material disagreements, no per-case strategic drop of 2 or more points, and no negative-control drop on either axis. Memory gain alone without strategic gain is not evidence of improved business guidance. These are descriptive study dispositions, not statistical significance, new release gates or model capability claims. Fixed denominators and original #1/#18 acceptance criteria are preserved.

## Executed offline evidence

**15/15** new tests, **185/185** selected native regression tests, zero failures or skips; syntax checks passed. Existing pinned source/test subset, not full repository/installed/browser suite.

- All 12 paired actual prompt assemblies matched frozen common data. Exact historical states observed, including stale source revisions, superseded decision linkage, required gap after acceptance/reopening, completed vs scheduled follow-up, and missing specialist. No cross-organization or interrupted-return fixture text leaked; negative control selected zero prior meetings.
- Two-repetition plan: 48 exact captures with identical per-arm inputs and alternation. Paid, remote, invalid budget, missing/duplicate/rerouted/reordered captures and forged proposal authority refused. Wrong shared question or extra system instruction rejected even after recomputing consistency digests. Modified blind work, criterion key or private mapping refused.
- Authored **synthetic calibration** (not actual executive answers or real reviewer scores): positive control returned 11 strategic wins, 1 tie, mean core delta +55/12 and mean memory delta +66/12; recall-only control returned no strategic improvement; all 12 authored memory-arm hard stops overrode favorable numbers; negative-control regression and material reviewer disagreement prevented positive disposition.
- The CLI prepare → blind → assess was executed end to end with 24 identical synthetic work products, two synthetic review sheets, and zero scores: 12/12 scored pairs, zero differences, `NO_POSITIVE_MEMORY_PATTERN`, `SYNTHETIC_CONTROL_ONLY`. The tool **cannot** classify even an externally supplied response as qualified live inference: external captures are explicitly unverified. No calibrated scores are evidence for the efficacy of memory.

### Context requirement measured from actual assembled ChatML

| Quantity | Measured UTF-8 bytes / conservative units |
| --- | ---: |
| Baseline delivered wire range | 48,001–154,370 bytes |
| Memory delivered wire range | 50,702–157,174 bytes |
| Mean added wire bytes, 12 matched cases | 2,768.58 bytes |
| Largest scored prompt + 3,000 completion + 2,048 safety | 162,222 units |
| Largest undispatched prerequisite specialist wire (Marcus, Alex dissent) | 157,837 bytes |
| Complete-plan exact conservative required context, including previews | **162,885 units** |

All initial fixture prompt plans fit a declared synthetic 1,000,000-unit local catalog. An exact boundary check initially revealed that the scored-prompt maximum underestimated the prerequisite specialist preview. Recorded both preview budgets and scored budgets in the private plan; verified complete plan at **162,885** with zero remaining in its limiting phase, and refusal one unit below. No actual tokenizer, model context capacity, GPU fit, throughput or inference latency measured. Do not silently trim memory, skills or scored cases to fit a smaller real model. Requalify an explicitly selected context strategy separately if necessary.

### Exact tested source blobs

- `benchmarks/executive-memory-cases.json`: `51fc8bb6b36d0207c5921a15d251d2e40b2227cb`
- `tools/executive-memory-evaluation.mjs`: `a1764c445bbfdf3b5b19631adb887ad15b552908`
- `tests/executive-memory-evaluation.test.mjs`: `78ef6aafdcb5342281260e10ffb03b7285505a63`
- `tools/executive-memory-relevance.mjs`: `fb5c53289ae97b9c92bef03497ac9b5227355061` (only exposes existing exact baseline messages in addition to candidate; no prompt/selection/receipt behavior changes)
- `tools/executive-memory-lifecycle.mjs`: `8782b973ad7150bc2182968f36cb91a0784e1fb3`
- `src/workspace-store.mjs`: `5d0c889dab11d4fdebcbd876f209475c65962d94`
- `src/meeting.mjs`: `c397d6094e7a707b2f7dd4a1ea6aebf34e84a6eb`

## Reproduce and later run

```sh
node --test tests/executive-memory-evaluation.test.mjs
# Explicit declared local zero-cost text model catalog JSON; preparation is offline.
node tools/executive-memory-evaluation.mjs prepare local/model-catalog-entry.json local/memory-study-one 1
# After separately authorized, admitted local execution OR clearly labeled synthetic control:
# fill captures.json from capture-template.json with raw proposal/evidence JSON, status,
# exact model ID and prompt SHA. Do not label synthetic output as live.
node tools/executive-memory-evaluation.mjs blind local/memory-study-one
# Give only blind-review.json and review-template.json to reviewers.
# Save their two completed sheets as review-a.json and review-b.json.
node tools/executive-memory-evaluation.mjs assess local/memory-study-one
```

The study needs actual admitted GG-CORE model weights/tokenizer/runtime identity, matched generation settings (same model, seed/sampling as supported, output caps, isolated context, no arm-specific carryover), comparable hardware/budget, raw response and finish/usage receipts, external review and owner authorization before live allocation. The CLI has **no live runner**. It records declared model ID/zero pricing and prompt integrity, not authentic transport/usage/model identity. Exact digests bind content for consistency, not against a malicious author rewriting all private evidence. Real live inference, full dynamic multi-agent orchestration, semantic reliability, concurrency with Unreal/voice, memory-to-production-draft consent and persistence, and installed/release qualification remain held. Game Builder Deluxe remains independent and unchanged. Issues #1, #13, #14, #15, #17 and #18 remain open; no production or issue closure is authorized.

Next: await GG-CORE admission and compare actual one-pair-per-case work with independent review; if capacity remains blocked, evaluate a lossless/explicitly approved context strategy without changing this frozen corpus, baseline or existing decision-quality gates. Do not treat synthetic favorable scores or memory recitation as strategic guidance.
