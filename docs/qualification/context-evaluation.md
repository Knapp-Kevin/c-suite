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
