# Structured executive continuity and institutional memory

**Status:** bounded offline candidate qualified; not activated in normal consultations. Issues #1 and #18 remain open. No live inference, paid costs, new dependencies, Actions, release admission, provider configuration, 3D/Unreal, voice or Game Builder Deluxe changes.

## Scope and evidence

Source baseline `bd638a8c03667d4f7ce3a6b9ba84ae0f8410f2d4` (saved-turn evidence gate). Concurrent worker head `5b51182b301ebdc725fe5d06d8ad53433ed9c1c5` was independently reconciled before publication: only three boardroom qualification evidence files changed, no candidate paths. Its two-workload report is independent evidence; three-workload GG-CORE remains deferred.

Native Node v24.24.0, actual SQLite workspace store, all nine canonical executive personas and pinned runtime packages, real meeting assembler, synthetic local completion fixtures for historical consultations. No model server or network transport called. Current lexical retrieval returns matching principal-supplied documents and approved decisions, not structured review dispositions, previous specialist advice, or requirement status. The new candidate fills that information-delivery gap without changing the normal retrieval or decision-approval path.

## Reusable candidate

[`tools/institutional-memory.mjs`](../../tools/institutional-memory.mjs) exports:
- `buildInstitutionalMemory(store, selection)`: coherent read-only snapshot, explicit organization revision, exact selected meeting cursors and approved decision revisions; deterministic SHA-256 receipt, counts and UTF-8 bytes.
- `revalidateInstitutionalMemory(store, selection, expectedSha256)`: rebuild and refuse stale/changed selections, dispositions, source status, follow-ups or meeting tails.
- `assembleInstitutionalMemoryPrompt(...)`: pure offline assembly through the actual `messages()` function with verification of selection receipt and exact organization, no completion invocation. It uses full core methods and puts historical data in the separate user-payload `institutionalMemory` field, not current peer returns or policy text.

Minimal programmatic use, on a disposable authorized fixture, not real organization data:

```js
const selection = {
  organizationId, organizationRevision: 1,
  meetings: [{ meetingId, expectedTurn: 3, fromTurn: 2 }],
  decisions: [{ artifactId, revision: 2 }]
};
const { packet, receipt } = buildInstitutionalMemory(store, selection);
const assembled = assembleInstitutionalMemoryPrompt({
  store, selection, expectedSha256: receipt.sha256,
  input, library, officerId: 'alex', phase: 'response'
});
// Inspect packet, receipt, and messages locally. No transport or save.
```

The packet retains:
- **Prior advice and dissent:** exact attributed returned text, original question/assignment, selected turn and source revisions, structured evidence requests and missing specialist errors. No inferred consensus, keyword dissent classification or independent corroboration claim.
- **Decisions:** exact approved revision, content revision and principal-edited versus officer-draft attribution, approval event, originating officer, source refs, organization context currency, supersession and reference eligibility. Stale/superseded approvals are historical context only, not current commitments.
- **Reviews:** latest principal-recorded scheduled/completed/cancelled event with due date, note, artifact binding and revision. An old schedule remains a record even if its binding is stale; nothing automatically executes or marks it complete. A completed review is a disposition, not independent proof of real-world implementation.
- **Evidence:** every requirement from selected meetings, including earlier turns whose verbatim advice the selector explicitly excludes; exact ID/revision, origin officer, priority, skill pin, source refs, origin currency, disposition and successful same-meeting reassessment turn (if present). Acceptance, dismissal, failed reassessment and actual recorded successful reassessment remain distinct. Required-attention counts are advisory and scoped, not a new organization-wide decision gate.

Bounds: at most 2 selected meetings, 4 selected approved decisions, 24 verbatim advice returns, 32 requirement records, 32 turns per selected meeting, 32,768 UTF-8 bytes. Explicit narrowing of advice marks earlier advice turns omitted; required evidence from the selected meeting cannot silently disappear. Oversized selections fail closed, without text truncation or selection fallback. Other meetings and decisions are not searched. Explicit selection is intentional: no organization-wide semantic retrieval, autonomous memory summarization, automatic source sharing, involuntary follow-up, or approval authority.

Two small optional assembler/primer additions preserve the separate literal memory field and static advisory guidance. The candidate is **not imported by the server or invoked by runMeeting**; ordinary public input cannot activate it, including by forging the internal field. Baseline ordinary behavior remains unchanged. No database schema migration, API/UI flag or actual store commit path for the candidate.

## Executed evidence

| Test | Disposition |
| --- | --- |
| SQLite read-only snapshot, exact dialogue/approval/review after restart, absence of unselected same-org and cross-org data | PASS |
| Exact packet in real direct/CEO plan/specialist/CEO synthesis/council assembly (5 phase combinations × full/lossless primer), hostile historical text only in user data, small context refuses | PASS |
| Ordinary meeting cannot activate candidate through public input | PASS |
| Latest completion/cancellation and new review invalidate prior digest | PASS |
| Stale source, supersession and changed organization context correctly labeled | PASS |
| Required evidence accepted, failed reassessment, exact successful reassessment, reopened; older advice window excluded but earlier evidence retained | PASS |
| Explicit scope, revision, draft/rejected, duplicate, cross-org, stale cursor refusal | PASS |
| Oversized packet refused; explicit advice narrowing preserves mandatory gaps | PASS |
| Missing specialist errors and incomplete synthesis retained without manufacturing consensus | PASS |
| Distinct same-named cross-consultation gaps and review commitments remain separate | PASS |
| Originating officer vs principal-edited content and approval revision, forged organization identity refused | PASS |

The actual original assembler dropped the candidate field (targeted test **0/1**). With the assembler hook but original compact primer the same control again failed (**0/1**). Both full and compact now preserve exact data. Native candidate tests **11/11**, selected source-subset native regressions **133/133** (no skipped), syntax checks passed. The fixture containing one meeting with three officer returns, one approved decision and scheduled review, one required gap occupied **3,211 bytes**. On the separate repeated-context direct assembly fixture, complete full prompt 58,227 bytes (user 12,743); lossless compact 52,037 bytes (user 6,162). These are actual prompt bytes, **not** model tokens, memory utilization, live latency or decision-quality gains. The selected local subset is not the full repo/browser/installed-app suite.

Exact tested blobs:
- tools/institutional-memory.mjs: `8e27f8625d941f782269a57db149d482cac97d34`
- tests/institutional-memory.test.mjs: `264ad09cd00f62996c0c8068d92de10aa638a14f`
- src/context-primer.mjs: `956271d5d5a9cf006d44c312053d0cd2b25ffcd0`
- src/meeting.mjs: `c397d6094e7a707b2f7dd4a1ea6aebf34e84a6eb`

## Remaining admission gates

Automatic relevance selection, scope consent per actual provider and executive, routing/adaptive/broker compatibility, source and memory receipt revalidation before any live inference and before subsequent saved decision, real workspace performance/resource limits, and browser review of selected scope/omitted data/stale bindings remain unqualified. The candidate reads the organization snapshot internally, although only explicitly selected material is emitted; production admission should consider scoped queries and real inventory scale. Prefix and context budget acceptance must be checked against the actual selected model; the test uses an intentionally roomy synthetic catalog. No claim of model adherence to the static guidance or of automatic relevance, live quality or operational memory.

When GG-CORE is ready, compare an identical fictional consultation without and with reviewed institutional memory. Human reviewers must hard-stop false consensus, swapped specialist attribution, an unapproved or superseded commitment treated as authority, missed mandatory gap, unverified claim treated as fact, fabricated follow-up completion, wrong scope or stale evidence. Require evidence-specific change rationale and ability to ask for missing support. Preserve previous decision-quality criteria and actual provider/model/runtime gates. Review privacy, explicit selection UX, end-to-end persistence/receipt contract and consent before any production activation. No live inference or rollout is authorized by this document.

**Offline relevance follow-up:** [Executive memory relevance and context-budget qualification](executive-memory-relevance.md) supplies a bounded conservative selector and phase-level synthesis rehearsal. Automatic production selection, provider/executive consent, live inference, persistence and actual-scale admission remain held.
