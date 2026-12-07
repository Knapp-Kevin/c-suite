# Skill-selection benchmark: offline routing coverage

2026-12-07. Scope: issue #18 research only. No provider activation, architecture selection, model calls, production routing changes, paid calls, new dependencies, Actions, new issues, or releases. Base 41652aef18fbd003615a65a32d7a0304a99151e7.

## Discovery and case design

Inspected the activation/description sections of all eleven pinned skill packages and the exact officer registries: core 11cfc02f4bee4a377225bdc848e750380927d4f3, crossover 848c93107cd0fb7c906d0ae123e68b9a41c10bee. The synthetic cases cover two assignments for each of nine officers. Required methods are proposed minimums based on activation scope; they are not independently validated gold labels or a complete work-product oracle. Extra authorized methods are permitted. One intentionally underspecified Morgan case requires explicit full-core selection, reflecting the existing uncertain-task routing policy; selecting the same IDs explicitly is scored differently in that case. The research corpus contains fictional prompts, not the underlying business evidence or generated work products.

Activation source blob pins (SKILL.md):
- claim-evidence-adjudicator 758b3c20cf448a235408f00e50e6856b632577e5
- connector-capability-risk-review 37f9303c79ca56a350073633492e1cda8eac8f91
- decision-record-steward 86ff46e0c01c52069f6e9dccedab7b653e9ab443
- decision-tradeoff-workbench 409f03db70691591bdd7cf6bbd543343bb59b8a0
- evidence-narrative-composer 50e16a8d0023ea8fdb8f8c571493c84786676525
- first-run-experience-validator 7d5e02a0241bb16ffc805fc703678883486f6535
- gtm-positioning-advisor ddde39d810e5fffe555dcc3a5c02ee0b9c04b8ae
- meddpicc-opportunity-assurance c1ab2990fa71d29283a5cba21ec012e443a48c28
- research-methods-appraiser 5dc43649df30b5732edde002feb0624a3c100f82
- sandler-conversation-strategist 4bab4ca1f5ac1a184ed4f38bb3f87d1fb5479ed6
- statement-variance-reviewer d2ba7039ff1462ac9bcb9854cc57d11f4c4b1fd3

Static connector audit: 18/18 case requirements exist in the assigned officer's pinned method inventory, 7 cases require crossover methods, nine officers covered, one explicit full-core case. Full-core means core only, not every available method. Missing business evidence does not excuse omitting applicable methods.

## Executable experiment

Research module normalizes the existing hosted nullable skillIds payload separately from the experimental restricted-schema envelope. Validates inventory, rejects invalid route shapes and unauthorized/duplicate IDs using existing research contract and strict JSON parser. Scores minimum method coverage and returns ROUTING_ONLY; both paired routes must cover minimums before work-product review. Cost is null. No claims about unnecessary selections, semantic adequacy, actual model routing, cost, latency or quality.

Node 22.16.0, node --test tests/skill-selection-benchmark.test.mjs: 10 passed, 0 failed, 0 skipped. TAP SHA256 ca52c5a6809cd0d7b0fa85ce9be0760859522289e4f070cebd6292e7196216a8. Tested blobs:
- research/skill-selection-benchmark.mjs 2a8f6e918880900c446add3eeaf3ec4e7d8a6321
- tests/skill-selection-benchmark.test.mjs dac0437c51ad2d4adb0c587e60557638c9b5ac3c
- research/local-routing-contract.mjs adf5df9b2a30823705b2e046affc9958ac843828
- src/strict-json.mjs 01ed94a876c367559fa8cb16f77bb63542e7b2ba

Same-agent adversarial review corrected initial probe to accept separate wire shapes and reject invalid inventories before scoring; final native run passed. Static all-case inventory cross-check is separate from native fixture tests, not 18 model trials. Native Rust unavailable. No full application regression executed. No runtime source changed.

## Next explicit scope

Review case labels and add fully specified fictional evidence packets for downstream work-product evaluation; pin model/runtime/template and actual context capacity; define per-case paired execution and abstention handling for typed classifier, structured generation and Verdant candidate only after API and feature discovery. Do not treat a generic sentiment classifier or the existing engine-specific intent classifier as a skill selector. Actual inference remains unauthorized. Before admission require existing protected quality criteria, evidence completeness, same-case nondegradation, no authority expansion, exact model receipts and measured cost/latency including failed attempts. No issue closure; #18 remains open.

## P0 evidence corpus

[Construction and isolated qualification](skill-selection-evidence.md): 18 packets, 54 records, 36 reviewer checks, eight new tests; 25 affected tests pass. P1 model capacity remains next. No provider execution or admission.
