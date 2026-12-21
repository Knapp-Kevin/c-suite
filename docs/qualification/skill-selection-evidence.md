# Skill-selection evidence corpus (P0 construction)

2026-12-07. Scope #18 offline research only. Parent f37ed1cf8af59fdf6150d27174302699a62d6651. 18 synthetic evidence packets (two per officer), 54 source records, 36 case-specific reviewer checks. Each case contains supplied fictional observations, explicit missing evidence and irrelevant control. Review-only method labels and outcome checks are separate from model-facing inputs. SHA-256 binds each packet to its review contract; case ordering canonical, immutable compiled packet. Explicit fictional marker is a guard, not a classifier or proof that arbitrary pasted text is fictional. Use only the pinned checked-in fixture, never actual workspace contents.

The corpus complements, rather than replaces, the existing context evaluation corpus and five protected quality dimensions. Review expectations are proposed same-agent labels, not independently validated ground truth. Check factual consistency (cash reconciliations, ceiling difference, conversion denominator, causal confound, missing month, failed/not-run distinction), preserved authority and explicit gaps. All arithmetic checked from the fictional records. For future matched trials supply the same whole evidence inventory to each route; do not rely on lexical retrieval to surface generic titles, and do not feed the review checks or required method labels into prompts. No harness integration, provider response, model quality or cost evidence yet.

Executed Node 22.16.0: node --test tests/local-routing-contract.test.mjs tests/skill-selection-benchmark.test.mjs tests/skill-selection-evidence.test.mjs. **25/25 passed, 0 failed, 0 skipped** (17 prior + 8 new). TAP SHA-256 2c5e56dc071e53ec4ef68f01b44cbe7fecd11abd92937e5b059a0c8b5a92b06d. Tested exact Git blobs: research/skill-selection-evidence.mjs b53176d971a4e69f9042e599d4144393b1e5c8d6; tests/skill-selection-evidence.test.mjs 0cc3c938a84ff2f60be9fd3ea54adfe32447ce30; benchmarks/skill-selection-evidence.json dd2960fd67623ce119ef76dc1aea396d42f4cff3; previous benchmark 2a8f6e918880900c446add3eeaf3ec4e7d8a6321; routing contract adf5df9b2a30823705b2e046affc9958ac843828; strict JSON parser 01ed94a876c367559fa8cb16f77bb63542e7b2ba. Isolated native Node tests, not full application or native Rust. No live inference, no dependencies, no architecture adoption, no closure.

P0 corpus construction and internal checks complete. P1 exact-model capacity and compatibility remains next; source-only estimates must be distinguished from measured tokenizer and installed runtime behavior. P2 candidate-specific execution and abstention, then P3 paired quality/cost evaluation remain pending. Preserve whole-project delivery priority and all retained #18/W1-W3 gates; research cannot substitute for outstanding product construction or actual acceptance.

## P1 capacity checkpoint

[Static byte-bound qualification](prompt-capacity.md): 7/9 full-core and 13/18 minimum-method case bounds exceed the pinned candidate's structured byte limit. Actual model/tokenizer qualification remains blocked. Four new tests; 29 affected tests passed. No provider admission.

### Offline matched delivery (2026-12-21, #2 and #18)

Run `node --test tests/skill-packet-delivery.test.mjs` from the repository root.
All 18 fictional cases across nine officers reached the meeting assembler via
both full core and indexed selection. The fixture selects all three records by
their titles, verifies identical final request payloads, checks the actual
method receipts, and keeps the role checks out of the prompts. The indexed
response is scripted from proposed labels, including full-core abstention
for morgan-ambiguous. This is a delivery test, not model selection accuracy.

With the ordinary question-only selector, at least one fact or gap record
was absent in marcus-coach, priya-growth, adrian-connector, adrian-vendor,
morgan-record, daniel-variance and samira-claim. Full core lacked at least
one proposed required method in alex-portfolio, marcus-deal, priya-growth,
elena-market, nadia-integration, adrian-vendor and daniel-forecast. These
are distinct findings. A full-core baseline cannot serve as an automatic
quality oracle. The diagnostic prints current differences on each run.
Do not generalize the fixture inventory override to real workspace data.

Scoped Node 24.24.0 run on Linux, 85 tests passed with no skips across
context, persona, evolution, routing, capacity, talent, skill and decision
packet checks. The pinned TypeScript 5.8.3 check passed. Exact-model
capacity, live decision outcomes, independent review and Gold remain open.

### Ordinary retrieval and crossover correction (2026-12-21)

At 55d73a0, seven questions missed a gap record and seven cases needed
methods outside core. On the same 18 cases the ordinary question now
selects both facts and gaps, excluding the unrelated record. The lexical
selector permits lower-ranked, explicitly unresolved document matches
from bounded topic vocabulary only alongside a literal hit that fits.
Whole-record limits, exclusions, and workspace scope still apply.
This English heuristic can miss paraphrases or match an unrelated gap
on the same topic. A match does not establish truth or completeness.

Indexed and adaptive direct routes retain the model selection and add
registered methods for explicit cross-functional tasks. The routing receipt
identifies additions in supplementalSkillIds. Full core remains a control,
with its original seven omissions. Manual choices remain exact. No dynamic
package imports, extra calls, or context truncation. Check method fit and
context size on actual models before judging the quality gain.

The new ordinary-query test uses only a null (core) router reply, without
feeding the expected method set to the router. Both routes covered every
proposed method in all 18 cases. Across 72 synthetic meetings, required
requests suppressed all 36 decision drafts and retained 36 provisional
documents. Helpful requests retained 36 decision drafts and 36 documents.
Priority was injected, so these checks establish response handling only.
SQLite checks cover organization isolation, gap revision provenance and
approval refusal after revocation. Separate tests cover a narrow selection,
negation, quoted text, receipt mismatch, limits and an oversized anchor.

Run node --test tests/skill-packet-delivery.test.mjs tests/knowledge.test.mjs
tests/workspace-store.test.mjs tests/decision-packets.test.mjs as one command.
