# Inference provider qualification

ADR-008 / #11. Baseline `1a3de8f2a3a07068402b0a9e912bb88a8a7ec87d`. Scope: hosted provider adapters, no local GG-CORE integration.

## Native evidence

Node 22.16.0, isolated source bundle from main. The three existing provider modules and pricing, errors and JSON dependencies were materialized locally and Git blob identity checked. Candidate OpenRouter/direct adapters close redirect and omitted-authorization gaps, validate request bounds and roles and reject malformed output blocks with controlled errors. Explicit free-only model IDs are required; a direct adapter requires an explicit false freeOnly flag, subordinate to server authorization and consent. No fallback or retry is added.

37/37 targeted native tests passed (28 prior bundle tests, two existing direct-provider tests, five new adversarial tests, two smoke-runner tests). Native timeout tests substitute a 5ms native timeout for the configured 60s deadline, assert the configured duration and TimeoutError, and use synthetic fetchers. No real network redirects, remote provider behavior or full application checkout are claimed. Existing transport scenarios use synthetic library and meeting orchestration. All runtime provider paths are exercised with synthetic responses. Missing direct-provider usage is explicitly unknown; free OpenRouter usage must have a valid zero cost. Synthetic tests include role/tool/refusal/null blocks, missing opt-in, exact model, rate limits, HTTP errors, cancellation before/during fetch and response decoding, timeout and zero-dispatch invalid requests.

Candidate Git blobs verified before integration:

| File | Git blob |
|---|---|
| src/openrouter.mjs | a6cbd0ac89d97239ab5b70d7bd7aba7d087a7232 |
| src/direct-provider.mjs | c11e5927ab77559e44d5d368cf77051483f3f58c |
| src/provider-smoke.mjs | cf57a34f510dbe913a78c32f1d268e84205dc87e |
| tools/provider-smoke.mjs | cda5ca8b9008bb7162c71a3765a9533de037b568 |
| tests/provider-adversarial.test.mjs | 61bf23650a371775a2668068cb2881096b89adfd |
| tests/provider-smoke.test.mjs | 20e5f315f82a49fef51d2a6461edcd3091b4b2d8 |

## Approved live smoke gate: NOT_RUN

The local runner requires an explicit environment opt-in and one exact free text model ID. Configure the OpenRouter key in the ignored local .env, not in chat or a repository commit. Select a currently eligible model from the application catalog, set C_SUITE_PROVIDER_SMOKE_LIVE=1 in your shell, then execute:

```sh
npm run smoke:provider -- EXACT_FREE_MODEL_ID
```

One catalog request and at most one completion (400 requested output tokens); fixed fictional values A=2 and B=3; no workspace or persona data. The runner rejects alias routing, unavailable/nonzero-price models, actual-model mismatch, non-stop completion, missing/nonzero cost and invalid or numerically incorrect chart proposals. It prints a metadata-only receipt on success; absent token counts remain null. The runner does not save or approve any decisions. No automatic retries. A valid zero-price response receipt is not a guarantee against every account charge; inspect the provider account if the smoke fails.

No provider credential is available in the execution environment. Actual model availability, reported live cost and live text artifact behavior remain unobserved. The smoke runner is fixture-qualified, not a live pass. Live provider abort behavior, direct paid provider behavior, full checkout, actual browser and independent quality remain unqualified. #11 stays open; dependency #6 remains open. GG-CORE is deferred until separate local egress, hardware, license and parity acceptance. No paid or live calls, new runtime dependencies, or Actions.
