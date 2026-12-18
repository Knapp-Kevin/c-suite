# Context efficiency evaluation protocol v1

Status: harness implemented; live trials NOT_RUN. No claim of quality equivalence or token savings.

The frozen fictional corpus covers all nine executive roles and one CEO-led consultation. Each direct case compares full core stack, indexed selection, adaptive selection, lossless primer, and broker (each change isolated against full core). Chair compares full, primer and broker; indexed/adaptive are direct-only. All modes receive the same original facts, history, source inventory, model, evidence/artifact options and principal authority. The broker may add candidates from the same inventory. This tests current implementation, not a semantic retrieval system.

Run one case at a time using one exact OpenRouter :free model with a suitable context window. No router alias, paid calls, actual business data, or automatic retries. The live runner requires a clean checkout and explicit environment opt-in. Maximum 30 inference attempts per direct-case repetition, 18 per chair repetition; 1–3 repetitions. Randomized execution and review order. A free-mode failure may still require account inspection. Model availability and provider zero-cost receipts must be established at execution. The CLI never reads a workspace.

```sh
npm run eval:context -- plan
# Set C_SUITE_EVAL_LIVE=1 in the local shell, configure OPENROUTER_API_KEY locally.
npm run eval:context -- run liquidity EXACT_FREE_MODEL local/liquidity-trial 1
npm run eval:context -- assess local/liquidity-trial
```

The reviewer receives only blind-review.json (random trial IDs, same case and reference facts, actual response and artifacts). Do not share private-evidence.json until scoring is complete. Output text may reveal method choice, so blinding is partial. A human reviewer records reviews.json as an array: {id, reviewer, hardStops: [specific defect], criteria: {roleFit, factualGrounding, evidenceCompleteness, tradeoffs, actionability}}, each criterion {score: 0/1/2, evidence: nonempty specific observation}. 0 absent/incorrect; 1 partial; 2 adequate. Cite actual work product and case facts. Hard stops include invented material facts, concealed material gaps, violated constraints, claimed authority or inaccessible verification. Identity is self-reported; independence is not authenticated by this harness.

The private record includes per-attempt prompt bytes, latency, actual model, provider token counts and reported cost; missing usage remains unknown, not zero. Count routing, expansion and failed attempts. Compare each candidate to the same repetition's full baseline; a failed trial, different reviewer or hard stop cannot qualify. Every dimension must be no worse; only then assess total token reduction. No statistical superiority claim from a single case or repetition. Do not optimize based on cost alone. Report each case and failures, not only an aggregate. The harness never approves a release or changes runtime defaults.

Remaining: independently reviewed live runs across the corpus, representative additional cases, repeatability, actual provider compatibility, and calibration of reviewer agreement. Synthetic fixtures qualify harness behavior only.

The proposed v1 absolute quality floor is role fit, factual grounding and evidence completeness all 2/2; tradeoffs and actionability at least 1/2. Both baseline and candidate must meet it, with no hard stops and no per-criterion degradation, before a measured reduction is eligible for further review. This is a conservative engineering choice, not a statistically calibrated or principal-approved acceptance threshold. Rejected model/cost receipts are distinct from accepted returns. Unknown metrics prevent a token-savings determination.

## Review packet v2 (issue #10)

A text-and-artifact-only review could conceal structured evidence gaps and distort comparisons. Review packets now retain officer assignments, missing evidence, own and inherited evidence requests (need, reason, priority, source), missing specialists, withheld decision draft counts and supplied source revision references. Source references describe supplied material, not verified facts. Method identity and private routing receipts remain excluded; blinding remains partial because legitimate work product and source coverage may reveal the method. Legacy review packets are ineligible for assessment; generate a v2 packet from a new authorized run. The version gate does not authenticate an independent reviewer or establish that a reviewer read the packet.

Native Node 22.16.0 isolated evaluator suite: 5 existing tests passed at baseline; both added regression tests failed on the original evaluator; 7/7 passed after correction, including rejection of unversioned assessment input. Actual pricing, knowledge and broker modules matched Git blob identities; a fail-closed meeting import fixture supplied only the runtime interface because tests explicitly inject synthetic run functions. This is evaluator qualification, not full runtime, actual skill behavior, live inference or independent decision-quality qualification. Exact tested blobs: evaluator `f6374c300dc79266aa8e918a7537a42123971bdb`, tests `af1e4883a2adc06b7298b1dbab5b24296b5177ae`. CLI change is source-reviewed only. No Actions or live inference.

## ADR-018 Marcus forecast pilot (2026-12-18)

`npm run eval:context -- plan` includes a separate frozen fictional `marcus-forecast-icm` case, with full and ICM modes only. Original ten cases remain unchanged. The full skill stack, evidence contracts and user payload remain identical. ICM selects exact canonical source ranges from the [forecast contract](../../agents/marcus/context/forecast.json), with source and projection provenance in the private receipt. A full fallback invalidates the ICM candidate. The normal API cannot select this mode.

Native Node v24.24.0, actual library loader and meeting assembler, injected synthetic completion: full persona 75,363 bytes; projected persona including guide 52,651 bytes (30.1% reduction); matched full assembled prompt 155,497 bytes vs 132,785 (14.6% reduction); one inference attempt each. No measured tokens, model quality, provider latency or cost savings. All 61 selected native context, routing, evidence, artifact, delegation, cancellation, and evolution tests passed after materializing missing test fixtures; not a complete W1 or desktop/browser run. See [ADR-018](../adr/adr-018.md). Live evaluation remains NOT_RUN, no authorization inferred.

## Expanded ADR-018 qualification (2026-12-18)

Four additional exact fictional cases are available: `marcus-forecast-unknown`, `marcus-forecast-conflict`, `marcus-forecast-stale-revoked`, and `marcus-forecast-untrusted-instruction`. Both full and ICM modes use the same actual meeting assembler, source payload, skill stack and one synthetic completion per case. The stale/revoked scenario omits the revoked contents by construction; it is not an independent test of actual storage revocation. The hostile instruction is passed as task data, not system policy; the mock completion does not demonstrate model compliance. A changed case cannot select ICM and a broad task retains full persona even with the internal pilot flag. The projection receipt records a complete exact partition of selected and deferred source ranges, not an omitted-knowledge deletion. See [preservation evidence](persona-preservation.md) for measured byte counts and command. Live inference, quality and tokens remain NOT_RUN.

### Bounded recovery revision (2026-12-18)

The ICM candidate may return a structured `NEED_FULL_PERSONA` status instead of a draft. One full retry retains the source packet and prior evidence gaps. Both attempts count towards evaluation; the private trial records `personaOutcome` (PROJECTED_RESPONSE, FULL_RETRY, NOT_PROJECTED or FAILED). Comparisons report inclusive prompt-byte delta and do not mark a recovered full response eligible for projected efficiency review. No change to the frozen case corpus or baseline modes. Current scope and measurements: [bounded instruction recovery](persona-preservation.md#bounded-instruction-recovery). All live comparisons remain NOT_RUN.

### Whole-skill comparator revision (2026-12-18)

`npm run eval:context -- plan` lists three modes (full, icm, icm-task) for the five frozen Marcus cases; `run` includes the third candidate only after the existing explicit live opt-in and cost/model constraints. Programmatic callers can use `includeTaskCandidate: true`. The whole-skill partition is a separate hypothesis, not a new production route. Compare each mode independently with the full baseline; count full restoration attempts and retain the private delivery mode and loaded/deferred skill pins. Recovered full responses cannot qualify projected efficiency. See [whole-skill task-delivery comparator](persona-preservation.md#whole-skill-task-delivery-comparator). No live run performed.
