# Executive memory relevance and context-budget qualification

**Disposition:** offline candidate PASS; production admission DEFERRED. Base: `46348a6ca01002d5e690b8eca157558541fd4545`. Zero incremental cost; Node 24.24.0, existing SQLite store, synthetic historical completions and native tests. No live inference, provider calls, new dependencies, server/runtime activation or architectural change.

## Reusable candidate

- `tools/institutional-memory.mjs`: `buildReviewedMemoryPool` reads a principal-reviewed explicit inventory within one organization and one SQLite snapshot; full meetings only, exact decisions/revisions, outstanding reviews, evidence dispositions and historical advice with source identities. Counts unreviewed linked approved/superseded decisions without emitting their contents.
- `tools/executive-memory-relevance.mjs`: `qualifyExecutiveMemory` ranks reviewed records from the current principal question and executive assignment using deterministic normalized literal tokens (anchor matches weighted above text matches; role is a tie-break only). Any positive match, explicit pin, unresolved required evidence, outstanding recorded review, or transitive decision/meeting/source link protects a complete record group. Dissent, opposing and failed advice, commitments, and linked evidence stay together. Do not claim that a zero-match group is semantically irrelevant. An absent required reviewed link refuses the packet instead of broadening scope.
- `revalidateExecutiveMemory` rebuilds the reviewed inventory, packet, task and context receipt; stale or changed inputs fail digest validation. `qualifyExecutiveMemoryRound` rehearses reviewed chair/council phases, retains protected specialist selections in Alex's synthesis, and refuses a combined set that exceeds budget. It does not submit a consultation or persist a decision.
- Context accounting uses the existing GG-CORE ChatML wire budget, including escaped delimiters, actual prompt envelopes, full skills, requested completion and 2,048-unit safety reserve. Reserve 500 for plan, 3,000 for artifact response, 1,200 for ordinary response. An explicitly enabled lossless compact primer can reduce duplication, never delete protected memory. Reject nonlocal/paid or undeclared-budget model candidates. A baseline overflow is distinct from a protected-memory overflow; neither drops the persona or mandatory material to force a fit.

### Bounds and failure policy

| Scope | Full meetings | Decisions | Advice returns | Requirements | UTF-8 bytes |
|---|---:|---:|---:|---:|---:|
| Reviewed inventory | 6 | 12 | 96 | 96 | 262,144 |
| Protected prompt packet | 2 | 4 | 24 | 32 | 32,768 |

Inventory meetings: maximum 32 turns each. Maximum 96 unique task terms. Caller may lower the packet bounds. All literal positives are protected rather than top-K truncated; this deliberately favors refusal over silent omission. Zero-match unprotected groups are listed with explicit exclusion reasons in the offline audit trace, not certified irrelevant. Source references are recorded identities, not verification of document claims or inclusion of their full bodies.

## Executed evidence

| Scenario | Result |
|---|---|
| Actual SQLite historical records and reload; whole-group retention preserves opposing officer's dissent, commitments and nonmatching later advice | PASS |
| Pending, stale, reopened, dismissed or accepted-but-unreassessed mandatory evidence; outstanding review without literal match | PASS |
| Exact reviewed pins, Unicode lexical matching, role tie-break, no-match disclosure | PASS |
| Missing origin, linked approval, superseding decision or decision-source identity; wrong organization | PASS (refusal) |
| Inventory and protected packet size/count overflow; no partial meeting truncation | PASS (refusal) |
| Exact ChatML escaping, full persona and output/safety reserve; boundary fit and one-unit overflow | PASS |
| Normal core prompt envelope parity against actual synthetic runMeeting across ten phase/option combinations | PASS |
| All nine canonical executive identities; receipt invalidation after changed scope, task, records or context | PASS |
| Chair/council specialist memory carried into synthesis; union overflow and invalid participants | PASS |
| Counterfactual flattened text retrieval selects matching Daniel text but loses nonmatching Marcus dissent | FAIL control; atomic candidate retains both (not a claim of a production defect) |

New candidate tests **14/14**; prior institutional-memory tests **11/11**; selected native subset regression **147/147** (0 failures or skips), syntax checks passed.

Measured fixture results:
- Reviewed pool **3,718 bytes**, protected candidate **3,268 bytes**; four reviewed groups, three protected selected.
- Synthetic larger reviewed inventory **43,198 bytes** to **1,247 bytes** after omitting three no-match unprotected meetings and keeping the relevant meeting (~97.1% reduction of this fixture's memory packet only).
- Exact ChatML wire fixture **62,904 full** vs **54,922 compact** UTF-8 bytes (~12.7% reduction). With 3,000 completion units plus 2,048 safety units, declared boundary **59,970** fits exactly; one unit less refuses. Full prompt cannot fit that bound. This is the existing conservative byte accounting, not measured tokenizer output, inference throughput or model capacity.
- No protected record was discarded to achieve a fit.

Exact tested blobs:
- `tools/institutional-memory.mjs`: `1294cf16fd8cad7bd1d6394115c693487dad2925`
- `tools/executive-memory-relevance.mjs`: `70aff2b4b5ee7825643b6ab3d0b6d18bb0bbddfa`
- `tests/executive-memory-relevance.test.mjs`: `7d5580f9e68f7d127eeea8f7cefce80901a64060`

Reproduce in the repository: `node --test tests/institutional-memory.test.mjs tests/executive-memory-relevance.test.mjs`. The 147-test selection was an exact-source local subset, not the full repository, browser, installed-app or live-model suite.

## Holds and remaining gates

This is an offline tool candidate with explicit inputs, not automatic memory retrieval in ordinary consultations. Literal relevance misses synonyms and implicit connections; broad lexical hits may produce conservative refusal. The store still reads the organization's snapshot internally; actual workspace scale, scoped queries and model-specific capacity are unqualified. Model adherence, substantive executive reasoning, correct synthesis, inference latency, concurrency and memory/resource behavior are unmeasured. No live GG-CORE, Unreal/voice work, Game Builder Deluxe integration, commercial charges or dependencies. Do not change runtime routing/adaptive/broker, consent, source authorization, saved-decision authority, user interface, deployment or acceptance holds. Issues #1, #13, #14, #15, #17 and #18 remain open.

Next offline gate: end-to-end emulated consultation admission and persistence rehearsal with explicit scope consent, stale/revoked memory and evidence checks immediately before each phase and decision write, cancellation/retry and no unauthorized approved record. Prepare a blind paired decision-quality corpus for actual GG-CORE (without/with reviewed memory); reviewers must check dissent attribution, open commitments, unresolved evidence, stale source rejection, decision authority and revision rationale. Live execution remains held.

**Offline lifecycle follow-up:** [Executive institutional memory lifecycle qualification](executive-memory-lifecycle.md) rehearses consent, per-phase revalidation, interruptions, atomic fixture receipt/draft persistence and separately guarded principal approval. The measured native control demonstrates why normal production admission must remain held until the memory receipt is bound to real persistence and approval.
