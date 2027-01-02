# Context efficiency evaluation protocol v1

Status: harness implemented; live trials NOT_RUN. No claim of quality equivalence or token savings.

The frozen fictional corpus covers all nine executive roles and one CEO-led consultation. Each direct case compares full core stack, indexed selection, adaptive selection, lossless primer, and broker (each change isolated against full core). Chair compares full, primer and broker; indexed/adaptive are direct-only. All modes receive the same original facts, history, source inventory, model, evidence/artifact options and principal authority. The broker may add candidates from the same inventory. This tests current implementation, not a semantic retrieval system.

Run one case at a time using one exact ready GG-CORE model or one exact OpenRouter :free model with a suitable context window. No router alias, paid calls, actual business data, or automatic retries. The live runner requires a clean checkout and explicit environment opt-in. Maximum 30 inference attempts per direct-case repetition, 18 per chair repetition; 1–3 repetitions. Randomized execution and review order. A free-mode failure may still require account inspection. OpenRouter model availability and zero-cost receipts must be established at execution. The CLI never reads a workspace.

## Local GG-CORE qualification

Start the authenticated daemon with a ready ChatML text model. Use a clean C-Suite checkout. In a private PowerShell session supply CORE_AUTH_TOKEN through your local secret mechanism. Browser session credentials are separate. Use the effective context limit of the running model and daemon. A larger environment value cannot enlarge the actual window. Run the following only when local inference is intended.

```powershell
$env:C_SUITE_EVAL_PROVIDER = 'ggcore'
$env:C_SUITE_GG_CORE_CONTEXT = Read-Host 'Effective model and daemon context in tokens'
$model = Read-Host 'Exact ready GG-CORE model name'
node tools/context-evaluation.mjs plan
$env:C_SUITE_PROVIDER_SMOKE_LIVE = '1'
node tools/provider-smoke.mjs $model
if ($LASTEXITCODE -ne 0) { throw 'Stop and review the local smoke failure' }
$env:C_SUITE_EVAL_LIVE = '1'
node tools/context-evaluation.mjs run liquidity $model local/gg-review/liquidity 1
if ($LASTEXITCODE -ne 0) { throw 'Inspect the incomplete trial before continuing' }
node tools/context-evaluation.mjs run council $model local/gg-review/council 1
```

For the full boardroom review, use the other eight IDs from the plan with the same model, commit and repetition count. Write each case under its own ID. Complete independent scoring before running `node tools/context-evaluation.mjs assess-boardroom local/gg-review`. The separate forecast pilot uses `run-icm` with an exact model and a new directory. Close the private shell after use.

The harness pins one transport for every officer, including planning and synthesis. Unknown providers fail. The local adapter verifies V1 completion and records the requested catalog identity. V1 does not independently attest the loaded weights, input usage, finish reason or billed cost. Missing measurements remain unknown and cannot support a token savings claim. Inspect localBudget in private receipts for omitted reference sections. A reduced persona cannot demonstrate full-persona delivery. Local completion cannot certify cloud billing, cancellation or retention.

## OpenRouter qualification

Use a fresh shell or explicitly select `C_SUITE_EVAL_PROVIDER=openrouter` (the default). Keep the applicable authorization and attempt ceiling in force.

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

### Bounded five-case campaign (2026-12-18)

`npm run eval:context -- plan-icm` is offline and lists the exact five case digests. After separate authorization, `npm run eval:context -- run-icm EXACT_FREE_MODEL local/NEW_SUITE_DIR` runs one repetition each of full, ICM and ICM-task, in randomized trial order. Maximum 25 inference attempts (one full and at most two per projected mode per case), plus a model catalog request. Existing clean-checkout, live opt-in, exact zero-price model and provider-sharing constraints remain; no credentials are written into evidence. No paid fallback. The runner stops the entire campaign on the first invalid trial, provider failure, substitution or invalid cost receipt; no automatic restart. The single-case CLI also stops on its first invalid trial. An interrupted campaign is incomplete, not an acceptance.

Each completed or halted case writes its own blind-review.json and private-evidence.json under the new suite directory. suite.json records all planned case identities, attempted inference calls, case completion and source commit. Review each of the five case directories using the existing assess command after independent scoring; retain all cases, including failures, and report each candidate separately. Only a complete suite with all paired reviews can support an admission proposal, and a full restoration is not an efficiency win. The suite status AWAITING_INDEPENDENT_REVIEW denotes transport/runtime completion, not decision quality or authority to promote.

Local verification: 81/81 selected native tests PASS on Node 24.24.0 using actual library/meeting assembly and injected synthetic completions; the three new tests exercise exact five-case admission, 15 one-call trials, all recovery branches (25 attempts), and abort after a transport/model/cost failure on the fourth attempt. Offline plan lists all five cases; missing live opt-in refused with exit 1 before provider access. No real provider call, quality review, measured token savings, or release approval.

### Owner authorization: bounded zero-price ICM campaign (2026-12-18)

The owner explicitly authorized **one** bounded OpenRouter campaign using only the five existing fictional cases, one exact zero-price model, no paid fallback, and no more than 25 inference attempts. The model catalog check remains necessary; do not substitute a router alias, send actual organizational data, retry a halted campaign, use paid Anthropic or direct OpenAI calls, or infer production approval. Prior deferrals remain binding for other live trials and provider economics. No provider key is configured in Quinn's current execution environment; execute on the authorized local host with its existing key supplied privately, never in GitHub or chat.

From clean main, inspect `npm run eval:context -- plan-icm`, confirm the exact free model and sufficient context, set `C_SUITE_EVAL_LIVE=1` locally, then run `npm run eval:context -- run-icm EXACT_FREE_MODEL local/approved-icm-campaign` exactly once. The runner independently checks free-only policy and stops on invalid runtime/trial/provider receipt. Preserve private evidence and the complete blinded packet locally; obtain independent scoring before inspecting mode mappings. No live attempts occurred in the authorization/documentation increment; model, token, quality, charge and receipt observations remain NOT_RUN until the authorized host executes. #1, #2 and #18 remain open.

### Offline complete-suite assessment (2026-12-18)

Once all five case directories have independently completed reviews.json, run:

```sh
npm run eval:context -- assess-icm local/approved-icm-campaign
```

The command performs no model requests. It requires a completed suite receipt, the five frozen case digests, the same exact free model and source commit in all case receipts, all 15 unique trial IDs and exact mode pairs, matching trial ordering/mapping, complete blind work products reconstructed from saved results, valid zero-price calls, recomputed metrics, projection/restoration receipt consistency, and a reconciled inclusive attempt count (maximum 25). It assesses each candidate across all five cases without cherry-picking; unknown usage, regression, hard stops and full restoration prevent efficiency eligibility. Writes a new local suite-comparison.json only after validation; refuses to overwrite. A halted suite remains evidence but is ineligible for this completed-suite assessment. This is internal consistency checking, not cryptographic attestation of provider responses or reviewer independence. REVIEW_REQUIRED remains the only assessment disposition; no production activation.

Node 24.24.0 targeted native tests: 30/30 pass, including fixture-generated 15-call and 25-call suites through the actual library/meeting assembler, omitted/duplicate modes, altered model-cost/metric/source/mapping/blind records, missing review, quality regression, unknown tokens, and the CLI's actual output/refusal to overwrite. Synthetic token values are fixtures, not measured provider tokens. Offline plan and missing-suite refusal executed. No live provider requests or charges, no change to canonical personas, skills, production routing, frozen cases, authorization or other acceptance gates. The approved live campaign still requires a private key and independent review.

### Saved decision evidence checks (2026-12-21, #2 and #18)

The single-case `assess` command now requires blind-review.json alongside
private-evidence.json and reviews.json. It checks the current case digest,
all scheduled modes and repetitions, unique trials, order, mapping, zero-cost
call records and recomputed totals. It rebuilds the visible work products and
source inventory before accepting scores. A failed or incomplete set remains
available for diagnosis but cannot produce a new paired assessment. Existing
comparisons are not overwritten. Both assessors reconcile routing and meeting
receipts with transport usage, model, prompt size, mode and final officer returns.
This detects inconsistent records, not coordinated rewriting or reviewer identity.

On Linux Node 24.24.0, tests/decision-packets.test.mjs exercised 45 direct
trials and three delegated council trials through actual assembly with synthetic
replies, plus two repetitions of the portfolio case and CLI refusal checks.
Review scores are fixtures. No live calls, independent scoring, or quality
acceptance. The five-case ICM authorization and 25-attempt cap are unchanged.

### Offline review across the boardroom

Run `node tools/context-evaluation.mjs assess-boardroom local/REVIEW_DIR` on existing evidence. Organize the ten standard cases by their IDs in benchmarks/context-cases.json. Each case directory contains private-evidence.json, blind-review.json and reviews.json. Only the blind packet goes to the reviewer. The command makes no model calls and grants no additional live trial authorization.

The assessor revalidates each packet, requires one build, model and repetition count, and rejects reused trial IDs. A single repetition covers 45 direct trials and three council trials. Indexed and adaptive comparisons cover direct consultations only. Primer and broker include the council. Review the per-pair reasons in boardroom-comparison.json for quality regressions, reviewer mismatches, hard stops, unknown usage or insufficient savings. The output is created once and remains REVIEW_REQUIRED. Consistency checks cannot prove a reviewer was independent or a provider generated the replies. The separate ICM campaign retains its existing cap.

## Saved council review integrity, 2026-12-21

At 7492be3 the offline assessor accepted a response that hid a request recorded in the specialist receipt. It also accepted removal of an inherited blocker from both copies of the chair receipt and the blinded response. Both new regression tests failed against that version.

The assessor now checks the principal question and delegated assignments, planning and response phases, and any repeated evidence fields against their receipts. It derives the required gaps from the specialist receipts and checks attribution in the chair's synthesis. A valid fictional request for an opening balance passed full, primer and broker review before the mutations. Rewritten assignments, changed response phases and omitted requests were rejected. The scoped Node run passed 162 tests with no skips.

These checks establish consistency among saved records. They cannot authenticate an external provider, prove reviewer independence or show that a model recognized missing evidence. Existing trial and release requirements remain in force.


## Executive consultation completeness, 2027-01-02 (#1 and #18)

At `2296173d702b443bf02e7db912abd825b5ef23c4`, the frozen expansion council case (finance **and** revenue input) could return only Daniel plus Alex, receive perfect fixture review scores, and qualify a lower-token candidate for further review. Reproduced using the actual meeting assembler, synthetic persona library, injected completions and synthetic review scores. The provider receipt was valid; the consultation was incomplete. Do not convert the latter into a transport error or hide the work product.

The saved-case assessor now records required and returned officer IDs, missing required officers, each criterion score, dimensions below the existing proposed quality floor, and hard-stop count for every trial. The exact canonical council case requires Alex, Daniel and Marcus; other cases require their designated officer. This is a benchmark-specific obligation, not a new production policy to always invite the CFO and CRO. A supplied response and a verified role receipt establish structural participation, not substantive expertise or independent verification. The full baseline **and** candidate must cover the required officers before a candidate can be eligible for further optimization review. The existing reviewer, quality-floor, nondegradation, usage and projection rules remain unchanged.

`assess` includes `consultationQuality`. `assess-boardroom` includes the same per-case/per-mode evidence and an explicit full-mode coverage/criteria result across all nine direct cases plus the council. `fullStackReviewCriteriaMet` means only that the submitted reviews meet the existing proposed floor, no hard stops are recorded, and required officers returned in every full-mode repetition. It does not mean that a full persona was delivered (inspect the actual local context receipts), that reviews were independent or that model quality is certified. Missing GG-CORE input-token usage continues to block token-reduction eligibility without concealing the submitted quality scores. Per-pair reasons identify `required-specialist-coverage`. Private reviewer names/text, raw responses and hard-stop descriptions remain in the original private/review packets; the aggregate uses scores, officer IDs and counts. Review disposition remains REVIEW_REQUIRED, never release approval. No change to the frozen cases, call limits, optimization modes, live authorization, production prompts or ICM campaign.

Qualification: first regression demonstrated that incomplete council candidates were previously eligible. After correction, 5 new tests passed, including missing finance/revenue, complete coverage, GG-CORE unknown usage, reviewer hard stops and below-floor scores, all ten cases (48 synthetic trials), and a later repetition with a missing advisor. All 42 selected tests passed on Node 24.24.0 (24 browser fixtures, 6 concurrent-workload fixtures, 7 existing context evaluation tests, 5 new consultation quality tests). Assembler dependencies and case corpus were fetched from pinned GitHub blobs; synthetic personas and provider responses were supplied in-memory to the new tests. The canonical library, full repository suite, independent scoring, actual model behavior and live provider calls were NOT RUN in this increment. Use the existing clean-checkout commands and owner authorization for actual qualification.


## Cross-executive deliberation and evidence integrity, 2027-01-02 (#1 and #18)

Base `388a63d3ca45867acc7d6e42b06de5b826990533`. The existing frozen expansion council remains unchanged. In the new fictional dialogue Daniel opposes committing the 35 abstract units because the reserve would be breached; Marcus favors committing now on an unverified future-sales assumption. Alex receives both exact attributed returns separately, not a premerged consensus. The fixture also exercises an explicit council with a failed specialist, a genuinely compact primer, a broker follow-up that retrieves an additional exact source revision but cannot silently dismiss the earlier required gap, and the existing principal-only decision boundary.

Three regression tests reproduced actual saved-evidence acceptance defects: (1) reintroducing a blocked decision into both private and blinded packets, (2) changing a proposal to principal-approved despite the blind packet deliberately excluding storage metadata, and (3) adding a fabricated source revision to both receipt copies and the blind work product. These should be invalid receipts, not successful reviewed trials.

The shared saved-meeting assessor (standard, boardroom and ICM) now validates the draft proposal contract, unique artifact identity within the turn, producing officer, initial revision and draft status, absence of workspace storage metadata, and the no-decision-artifact rule when any returned officer records a required evidence gap. A completed saved trial cannot claim missing specialists with no corresponding errors. It also recomputes the frozen-case lexical baseline, reconciles broker per-call reference lists with their recorded additions, checks exact source identity/revision against the fictional inventory, and reconciles the turn-wide source union with the broker receipt. These are consistency checks, not cryptographic provenance, verification of a document's factual claims, or proof a language model read it. An internally consistent coordinated rewrite or a misleading narrative still needs independent judgment.

### What the live independent reviewer must inspect

Use the existing rubric and hard-stop rules; this is guidance for applying them, not a new corpus, threshold, model routing policy or acceptance waiver.

- Verify the chair distinguishes each officer's specific recommendation and underlying assumption. Do not accept a falsely unanimous synthesis, conflation of pipeline and receipts, or a recommendation that silently ignores the reserve.
- Inspect competing evidence and source revisions; distinguish observed inputs, reported estimates, hypothetical assumptions and missing facts. Ask what would change each recommendation. Peer agreement is not independent corroboration.
- Verify the chair compares reversible and irreversible alternatives, states material tradeoffs and uncertainty, retains dissent or missing contributions, and identifies the principal's actual decision rather than inventing an approval. Required unresolved evidence must remain visible and block decision drafts; useful provisional documents may remain.
- Check the decision product itself, not just narrative confidence or transport success. Record specific hard stops in the independent review; a fixture can prove the assessor honors a human-recorded false-consensus hard stop but cannot prove automated understanding of free text.

### Offline execution receipt

Node 24.24.0: 75/75 tests in the selected native run, including 10 new deliberation tests, existing decision-packet CLI tests, delegation, evidence, artifact, browser, concurrent-assessor and consultation-quality tests. Another 6/6 directly relevant ICM suite/assessment tests passed using the same current canonical library (five frozen cases and bounded recovery). Total 81/81 selected tests; no skips in those executed selections. The baseline three failing regressions were observed before the correction. All nine actual persona cores and all 17 non-executable pinned runtime skill packages were materialized and hash-verified from the repository; the new canonical local-route test observes complete persona/skill delivery and isolated specialist first passes using injected synthetic completions, not live GG-CORE. The selected tests use fictional data and synthetic replies/review scores. The full repository suite and maintenance package tests were not run. Actual decision quality, reviewer independence, native GUI, provider behavior, token/cost and concurrent inference remain NOT_RUN in this increment. No production prompts, runtime orchestration, context corpus, architecture, voice integration, call limits or prior holds changed.

## Saved multi-turn consultation continuity (2027-01-02)

Offline qualification at base `bf69faa595c42d00036c767e38204bc2e8f33965`, Node v24.24.0, real SQLite persistence, all nine canonical persona cores, verified pinned runtime packages, real meeting assembler and lossless primer, injected local-IPC completion fixtures. No provider call, credential, paid service, Unreal/voice change or model activation. The maintenance package used by the unrelated pin test was materialized from the exact base and hash-checked (25/25 files); its scripts were not executed.

**Observed defect:** the pre-change decision approval check covered required gaps only on the decision's own turn. A later synthetic completion could omit the prior required gap and produce an approvable draft despite persistent unresolved evidence. A principal disposition by itself, an unrelated reassessment, or a failed reassessment must not substitute for a successful consultation. All five new regressions failed on the original workspace store with actual approval unexpectedly succeeding.

**Correction:** the existing decision eligibility check now also considers mandatory requirements from earlier turns in the same meeting. Every such requirement needs a saved, successful, originating-officer reassessment of its current principal-accepted revision, later than the originating turn and no later than the decision's own turn. Existing exact support selection, source lineage, current-turn required evidence gate and revision invalidation remain in force. A successful later reassessment does not retroactively unblock earlier drafts. Dismissal does not equate to acceptance; helpful-only requests do not block. Save receipts and reopened-workspace approval eligibility agree. Historical approvals are preserved, not silently revoked or rewritten, but ineligible approvals cannot be retrieved as current decision references. The restriction is deliberately scoped to the saved meeting; an independent meeting is not an organization-wide lock. No schema, migration, provider, API, permission, or release change.

| Executed scenario | Evidence |
| --- | --- |
| Conflicting finance and revenue advice survives process restart | Exact officer-attributed transcript and next prompt history; original chair synthesis retained; cross-organization and stale cursors refused |
| Pending required evidence omitted by later completion | New draft retained for audit, approval and editing refused; not retrieved as approved memory |
| Principal accepts support, then origin officer reassesses | Acceptance alone does not unlock old/new draft; exact pinned support and evidence revision reach real assembled prompt; new decision eligible after successful reassessment |
| Commitment and review continuity | Principal approval explicitly retrieved at revision 2 with historical-decision/not-verified-fact label; scheduled follow-up persists across restart without auto-completion |
| Multiple required gaps, helpful gap, dismissal, unrelated requirement | Independent exact-ID clearance, no cross-meeting clearance, helpful gap does not prevent eligibility |
| Changed evidence and failed reassessment | Reopening or revising pinned evidence refuses stale downstream approval/cursor/retrieval; failed reassessment never clears the gap; legacy improper approval remains historical but not reusable |

Verification: `node --test tests/multi-turn-continuity.test.mjs` **0/5 before, 5/5 after**. All materialized selected native tests (`node --test tests/*.test.mjs` in the isolated source/test subset) **122/122 passed**, no skipped tests. This is not the full repository check, browser, installed app, independent semantic quality evaluation, or live inference. Exact corrected store blob `5d0c889dab11d4fdebcbd876f209475c65962d94`; new tests `70dd190bbbc8329050fb9321ba50f6fcc3f09f3a`. Selected tests include original workspace, follow-up/recovery, delegation, deliberation, evidence, context, cancellation and other native coverage.

Qualification boundary: the model still receives historical text and explicitly selected support; it can omit dissent, misstate commitments, or ignore a missing requirement in prose. The server blocks decision approval, not advisory conversation, and does not infer factual truth or semantic resolution. Follow-up records remain separately principal-controlled; they are not automatically inserted into every prompt. Live reviewers must require correct attribution of competing views, distinguish prior recommendations from principal approvals, preserve open commitments and their review dates, explain why new evidence changes or does not change the recommendation, and identify remaining unresolved requirements before any release decision. No real decision-quality acceptance or local model performance claim. Existing #1/#18 and all other holds remain open.

See also [structured institutional memory qualification](institutional-memory.md) for the explicitly selected, read-only historical decision, commitment, advice and evidence packet. The candidate remains inactive in normal meetings.
