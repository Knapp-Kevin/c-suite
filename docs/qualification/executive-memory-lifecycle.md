# Executive institutional memory lifecycle qualification

**Disposition:** offline rehearsal PASS; production admission DEFERRED. Exact base `c203772d89e16fe37a5898ff8fd538031d3a81ba`. Node 24.24.0, native SQLite, existing source subset, $0.00 incremental cost. No transport calls, live inference, installations, dependencies, application routes, runtime schema, CI or release changes.

## What was built

`tools/executive-memory-lifecycle.mjs` creates **only a new disposable temporary fixture** and exposes a directly executable offline rehearsal:

1. `review` verifies the explicitly reviewed pool, exact organization, task, model budget, pins, direct/council specialist plan and empty-peer phase preview; returns an attempt-specific consent fingerprint.
2. `authorize` requires the exact consent fingerprint, checks the pool again, and permits only this reviewed attempt. `next` rebuilds and admits the actual complete candidate prompt at every phase; its unique phase ticket binds the attempt, officer, index, nonce and qualification receipt.
3. `accept` revalidates before accepting a synthetic reply. It validates proposal and evidence-request shapes using the existing validators. A duplicate, cross-attempt, stale or cancelled reply cannot replace current advice. Alex receives only the actually accepted reviewed specialist returns, not a fabricated aggregate; the synthesis preview and actual peer-inclusive budget are checked independently.
4. `interrupt` retires the attempt and discards its uncommitted returns. A redirected consultation requires a new reviewed scope and consent. `restart` drops all uncommitted attempts; persisted drafts retain their fixture receipt.
5. `commit` revalidates all phases and memory again inside the same synchronous SQLite writer transaction as the native `WorkspaceStore.save` and a qualification-only sidecar receipt insert. Nested fixture operations use savepoints; native production transaction behavior is unchanged. New required gaps, unresolved historical requirements or stale selected historical lineage withhold all decision proposals without discarding advice, evidence requests or dissent. A superseded decision is historical, not active authority; the reviewed replacement and its provenance must be present. Outstanding recorded reviews remain obligations, not proof of execution or automatic prohibition of other decisions.
6. `reviewDraft` and `approve` require the exact saved draft, native saved-turn fingerprint, reviewed memory pool, receipt and separate explicit principal approval fingerprint. Revalidate inside the same fixture writer transaction as native approval. Any edited draft, changed evidence, revised decision/commitment or missing receipt demands regeneration.

The fixture uses the real memory projection and executive prompt assembly; historical seed consults use real `runMeeting` with local synthetic completions. The new lifecycle coordinator is **not** wired into `runMeeting` or public routes and consumes synthetic replies directly. Scope fingerprints support qualification, not authentication, encryption, an adversarial DB integrity guarantee or actual end-user consent. Receipt metadata exists solely in the disposable database; no existing user database is opened or migrated. Native source references do not promote historical material to current verified evidence.

## Executed evidence

| Boundary / scenario | Observed disposition |
|---|---|
| Reviewed council, prior opposing opinions, scheduled commitment, accepted specialist returns, explicit principal approval after fixture restart | PASS |
| Wrong consent, other organization, unreviewed specialist | REFUSED |
| Document revocation at five boundaries: before consent, before dispatch, in-flight, before draft commit, after draft review/before approval (including restart) | REFUSED; no unintended persistence/disposition |
| Accepted and reassessed support revised before commit; fresh review identifies the required gap | PASS; stale attempt refused; advice retained; decision withheld |
| Accepted support not reassessed, then reopened between specialists | PASS; no implicit clearance, synthesis refused until new review |
| Previously approved decision superseded during response and before saved-draft approval | REFUSED; newly reviewed successor and old historical decision both retained |
| Scheduled review subsequently completed, cancelled or rescheduled | PASS; prior scope invalidated; new review records exact principal disposition, not verified completion |
| Historical meeting receives another turn; organization context changes | REFUSED stale scope |
| Interruption mid-phase and after all responses; late, duplicate and foreign reply, redirected task and restart | PASS; no interrupted meeting/artifact/receipt commit; fresh consent required |
| Required gap raised by specialist despite a proposed synthesis decision | PASS; all three decision proposals withheld, requesting officer and requirement persist after restart |
| Injected receipt-write failure after native save | PASS; native saved turn, artifacts, requirements and receipt atomically rolled back |
| Native approval event write failure | PASS; approval rolls back, immutable draft/receipt remains eligible for explicit retry |
| Native draft edit or modified stored turn/receipt fingerprint | REFUSED |
| Actual four specialist returns exceed synthesis context despite fitting previews | REFUSED; no truncation or partial commit |
| Counterfactual native store approval after selected historical follow-up changed | Native control accepted; guarded fixture refused |

**23/23** new native lifecycle tests; **170/170** selected native regression tests, zero failures/skips, syntax checks passed. The new suite includes five separately executed revocation-boundary cases, two review terminal-disposition cases and separate rollback injections. Test inputs are fictional. An earlier context-overflow fixture did not actually exceed the largest phase's context bound; the corrected four-specialist fixture does exceed the bound, and the test asserts refusal rather than assuming overload. A case-sensitive refusal assertion was also corrected. No runtime throughput, real-time cancellation timing, semantic quality or inference measurements.

Exact tested source blobs:

- `tools/executive-memory-lifecycle.mjs`: `8782b973ad7150bc2182968f36cb91a0784e1fb3`
- `tests/executive-memory-lifecycle.test.mjs`: `181f6f82adaee4abbfd95fb2a1a3b45c41420091`
- `tools/executive-memory-relevance.mjs`: `70aff2b4b5ee7825643b6ab3d0b6d18bb0bbddfa`
- `tools/institutional-memory.mjs`: `1294cf16fd8cad7bd1d6394115c693487dad2925`
- `src/workspace-store.mjs`: `5d0c889dab11d4fdebcbd876f209475c65962d94`
- `src/meeting.mjs`: `c397d6094e7a707b2f7dd4a1ea6aebf34e84a6eb`

Reproduce: `node --test tests/executive-memory-lifecycle.test.mjs`. The 170 tests ran against the existing pinned local source subset, not the full repository, installed app, browser or GG-CORE.

## Admission gaps and constraints

The control is evidence of the missing **candidate memory-to-draft binding**, not a claim that ordinary production meetings currently use or bypass the memory selector. The native store still has its existing context, evidence and source checks; it does not know the offline candidate's historical follow-up receipt. The fixture's additional approval path must not be mistaken for enforcement on normal application routes.

The rehearsal consciously limits new consultations to fresh direct and explicitly reviewed council turns. It does not qualify dynamic chair planning, adaptive routing, multi-provider or actual new/continued session consent, transitive receipt lineage for later decisions relying on already approved fixture records, runtime persistence migrations, authorization/races across processes, transport reconnect or live cancellation, browser/packaged UX, source semantics, or model adherence. Conservative checking of the complete reviewed pool may refuse on changes to unselected reviewed records, and stale historical material may make a draft ineligible even if it is useful as advisory context. Exact memory revalidation does not prove relevance or identify every off-scope change. Recorded completion is not verified performance. The temporary DB hash is a consistency receipt, not a defense against an actor with direct DB access.

Next offline priority: build a blind paired executive-quality corpus with explicit contradiction/decision lineage, stale source, incomplete review, interruption and reassessment cases; prepare scoring and refusal controls independent of the model. Only later run on admitted GG-CORE and compare against no-memory baseline. Preserve six open issues (#1, #13, #14, #15, #17, #18), runtime/3D/voice/feature freeze, decision-quality/live inference/installed-release gates, and independent C-Suite and Game Builder Deluxe ownership. No production activation or closure authorized.

**Offline decision-quality corpus follow-up:** [Paired executive decision-quality evaluation](executive-memory-evaluation.md) supplies the 12-case two-arm corpus, actual SQLite/prompt assembly, fixed-denominator blind review and context boundary evidence. Live model quality and production admission remain held.
