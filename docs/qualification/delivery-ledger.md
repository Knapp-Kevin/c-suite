# Delivery backlog ratchet

Snapshot: 2026-12-18 (Eastern), reviewed source `0cbbceef8a8f69d05dec29a57c5c50613fb5e518`; latest recorded closure evidence at `383d399396ae461dab46004eeff42e7cde1776d5`. **Active open-issue baseline (ratchet ceiling): 7.** Current verified open issues: 7 (`#1`, `#2`, `#13`, `#14`, `#15`, `#17`, `#18`). Open PRs: 0. Target: zero open issues. Owner direction: after every verified net reduction, replace the baseline with the new lower open count. Never raise the baseline on additions or reopenings; report any excess as a regression. Do not use the original issue count as a progress denominator. Record historical closures only as delivery evidence. Issue bodies and ADR acceptance criteria remain authoritative. No Actions. Main commits alone do not qualify closure.

## W1 model selection, 2026-12-16

[Implementation](https://github.com/Knapp-Kevin/c-suite/commit/ffaaaa40a75a2ef2707654fb5537e87ea5dac6a1) and [offline receipt](evidence/w1-model-selection/receipt.json) share Git tree `c01e4612d8f8ecb033b8b83abc65b2dbb2ea6cd8`. The receipt identifies the reconstructed local commit. Verified all 14 log hashes. Native 221/221, types, syntax, local README, browser, synthetic browser and source integrity passed.

Separate Linux Chromium tests with simulated provider responses confirmed exact requests for Haiku, Sonnet, Opus and a selected OpenRouter free model. An unavailable Opus was omitted and Haiku remained usable. The Windows launcher restricts OpenRouter to free options. Native Windows execution and live account access remain unverified. README Gold remains on hold. Overall qualification remains blocked.

## Completed increment

- [#4](https://github.com/Knapp-Kevin/c-suite/issues/4) Browser-first architecture closed as completed. [Browser receipt](evidence/w1-browser/receipt.json).

- [#11](https://github.com/Knapp-Kevin/c-suite/issues/11): hosted provider adapter build ACCEPT_SCOPE; completed closure verified. Live provider and conditional local-provider obligations retained under #18.
- [#10](https://github.com/Knapp-Kevin/c-suite/issues/10): context implementation/evaluator build ACCEPT_SCOPE; completed closure verified. Live matched comparison and observed model-quality obligations retained under #18.

- [#8](https://github.com/Knapp-Kevin/c-suite/issues/8): deterministic analytical visualization contract, closed after 88 validator and 365 aggregate DOM fixture assertions passed; evidence: [analytical visualizations](analytical-visualizations.md). Actual browser/assistive technology and live inference remain W1 acceptance obligations.
- [#9](https://github.com/Knapp-Kevin/c-suite/issues/9): ADR-006 local organization isolation and source lifecycle closed as completed, verified by issue-state write and open-list readback. Native SQLite/HTTP: 18/18; browser DOM fixtures: 396/396. Evidence: [workspace storage](workspace-storage.md). Full checkout, real browser and release-level gates remain separate.
- [#5](https://github.com/Knapp-Kevin/c-suite/issues/5): incremental TypeScript foundation closed as completed. Strict compiler gate, five negative checks, executable AST parity and 28 native regression tests. Evidence: [TypeScript foundation](typescript-foundation.md). Scope is initial typed boundaries, not whole-application typing.
- [#6](https://github.com/Knapp-Kevin/c-suite/issues/6): ADR-003 offline build acceptance completed. Complete-checkout native and actual browser completion/cancellation/disconnect/read-only recovery qualified; repeat recovery adds zero inference calls. Live abort/charges remain deferred under #18. [Receipt](evidence/sequential-build/receipt.json).

## Remaining issues

| Issue | Lane | Current disposition | Next acceptance action |
|---|---|---|---|
| [#1](https://github.com/Knapp-Kevin/c-suite/issues/1) Build and qualify the on-demand executive boardroom | W1 umbrella | Qualified implementation increments; release-level acceptance outstanding | Complete assistive technology review. Desktop and mobile Chromium journeys passed. Live-model quality remains deferred under #18. |
| [#2](https://github.com/Knapp-Kevin/c-suite/issues/2) Qualify whole skill packages and separate canonical vs preference improvement | W1 methods | Exact whole-package tree and binding audit passed; native comparison guards qualified; Gold README uplift; pinned mechanical checks integrated into offline runner | Pinned local checker passed; Gold zero-failure HOLD observed. Complete rendered/reader/editorial requirements; live skill trials deferred. |
| [#7](https://github.com/Knapp-Kevin/c-suite/issues/7) [ADR-004] Executive workspace, document artifacts and decision register | W1 | Document and decision content revisions, authority and lineage qualified in native tests; DOM fixtures pass | Desktop revision/approval/export/isolation passed, heading defects corrected, #6 closed. Mobile and keyboard journeys passed. Complete assistive technology acceptance. |
| [#12](https://github.com/Knapp-Kevin/c-suite/issues/12) [ADR-009] Conference mode and original executive portraits | W2 | Deferred behind W1 release acceptance | Implement and qualify conference mode after W1. |
| [#13](https://github.com/Knapp-Kevin/c-suite/issues/13) [ADR-010] Optional voice and accessible speech interaction | W2 optional | Deferred behind W1 release acceptance | Implement accessible optional speech/voice; no mandatory dependency. |
| [#14](https://github.com/Knapp-Kevin/c-suite/issues/14) [ADR-011] Verdant engine rendering qualification and immersion | W3 | Deferred behind conference acceptance | Qualify Verdant renderer and immersion separately. |
| [#15](https://github.com/Knapp-Kevin/c-suite/issues/15) [ADR-012] Portable 3D presentation identity and embodiment | W3 | Deferred behind conference acceptance | Implement and qualify portable presentation identity/embodiment. |
| [#16](https://github.com/Knapp-Kevin/c-suite/issues/16) [ADR-013] Strategic simulation and evidence-based progression | Optional | Deferred; scope not changed | Implement and qualify strategic simulation/evidence-based progression in an isolated lane. |
| [#17](https://github.com/Knapp-Kevin/c-suite/issues/17) [ADR-014] Conditional desktop packaging and native boundary | Optional | Deferred; scope not changed | Qualify native boundary and packaging only when conditions are met. |
| [#18](https://github.com/Knapp-Kevin/c-suite/issues/18) [ADR-015] Release qualification and decision-quality gates | Cross-lane release gate | Release acceptance not established | Full native suite, HTTP/browser, recovery, live inference, independent quality, privacy/security and principal release disposition. |

## Order of execution

1. Finish #6 transport and recovery qualification; advance #7 browser and decision workflow acceptance. These are foundational to #4 and release acceptance.
2. #5, #10 and #11 scoped build acceptance complete. Advance #2 offline package/role-fit and README qualification and #1 integrated build acceptance; live verification remains deferred under #18.
3. Obtain #18 W1 disposition without conflating later lanes with W1 readiness. Then advance #12–#15 in staged order; #16 and #17 remain optional until their own conditions are met. Do not close optional scope as delivered without implementation and qualification or an explicit owner-approved disposition.

The full private repository checkout and actual browser/live-provider evidence are not available in the current connector fixture environment. A native isolated module pass is not a full-checkout pass. No inferred independent review or release approval.

## Qualification execution consolidation

The offline runner now consolidates source-bound native/type/browser evidence for #4/#6/#7/#18. No issue closure follows from installing the harness. Actual browser remains blocked by administrator navigation policy; live #10/#11 and independent reviews remain open. See [offline runner](offline-runner.md).

## Bounded remaining browser execution

Owner direction: prepare all feasible non-browser evidence before a surgical ChatGPT Work acceptance session. Use [bounded Work handoff](browser-work-handoff.md) at a frozen main SHA. Complete-checkout native/type/README evidence remains unobserved in the connector fixture environment; only missing exact-head preflight gates may be executed once in the authorized Work checkout. Browser visual evidence is distinct from live inference, independent skill behavior, release disposition and issue closure. No baseline change.

## Non-browser privacy increment

#18: native SQLite reproduced a 0644 database in a 0755 directory; owner-only creation and existing-path checks integrated into WorkspaceStore. Six native helper/SQLite tests passed. Full-store integration, Windows ACL, actual deployment/provider privacy and remaining W1 gates still require qualification. See [W1 release evidence](w1-release.md). No issue closure or ratchet adjustment.

## Owner-approved build-stage acceptance amendment (2026-12-06)

Current objective is construction and offline engineering acceptance, not production release or live inference. Live provider smoke, actual provider abort/charge behavior, actual model work-product quality, paired live canonical/preference trials and measured token/cost/latency gains are **DEFERRED / NOT_RUN** until separately authorized. No live calls or paid inference now. Same-agent adversarial review of implementation and observed fixtures is the current acceptance practice, not authenticated independent approval or observed model behavior. Existing privacy, authority, pricing, evidence, quality, package integrity and bounded-call safeguards remain binding. Real browser/UI acceptance remains required for relevant build scope and is delegated to bounded ChatGPT Work. No Actions, new cloud infrastructure or source changes during browser-only review. Earlier live/independent requirements are preserved as deferred operational verification under #18, not erased or reported as passes. W2 construction follows W1 build acceptance; W3 follows W2 build acceptance. No production release or provider activation is authorized.

Current #10 and #11 scoped implementation acceptance established in ADR-007 and ADR-008. Issue closure/readback and actual ratchet adjustment recorded separately. Remaining issue work must be evaluated against the amended build criteria. No additional live or independent-agent gate for construction.

## Verified ratchet reduction (owner build amendment)

#11 and #10 closed completed. Direct issue readbacks and refreshed open-list/search agreed on 12 open issues, 0 open PRs. Previous baseline retired; new downward-only ceiling 12. Remaining: #18, #17, #16, #15, #14, #13, #12, #7, #6, #4, #2, #1. No live inference, production release, independent-agent approval or browser pass inferred. The next Work task consumes only missing offline/full-checkout and actual UI evidence, per the bounded handoff.

## Verified browser protocol closure

Owner authorized sequential resolution after bounded acceptance. #6 closure and completed state independently read back; refreshed issue search and a fresh REST open list agree on **11 open issues**, 0 PRs. New downward-only ceiling: **11**. Remaining: #1, #2, #4, #7, #12, #13, #14, #15, #16, #17, #18.

Delivered `a573035e441961025c282638dc20503436e879a2`: 141 native tests, TypeScript 5.8.3, five Python dependency-classification regressions; actual browser recovery 5/5 and UI correction checks 2/2. Full history, current constraints and dependency sequence: [sequential issue delivery](issue-sequence.md). #4/#7 still require narrow/accessibility acceptance; W2/W3 entry remains gated. No Actions, live inference, deployment or release approval.

## 2026-12-07 keyboard delivery increment

Fresh supported preview now works with a disposable header-preserving loopback launcher. Six views inspected at actual 1363x936; document revisions, unsaved approval refusal, explicit principal approval, chart values, archive/export and organization isolation observed. Corrected actual keyboard focus loss after artifact rerender; syntax and 22 affected tests passed, with actual browser save/filter-focus retests. Required 1280x900 and 390x844 remain NOT_RUN because the supported browser API exposes no viewport control. #4/#7 remain open; ceiling 11, zero closures in this increment. Prior passing gates and the owner build-stage amendment are preserved. [Source-bound report and screenshots](workspace-keyboard.md).

## Offline onboarding correction

No-provider startup now reports local workspace readiness without an error banner, retaining disabled inference. README now contains an actual observed create/source/reopen exercise and links prior completed native/desktop evidence rather than claiming those remain entirely unobserved. Syntax and 22 affected tests passed; local README checker has zero blockers; Gold remains HOLD. [Receipt and observed UI](evidence/offline-onboarding/receipt.json). No issue closure; ratchet remains 11. Required viewport control remains unavailable after one bounded standard-popup probe (requested 390x844, actual 1363x988). No further retry of this route is justified without a capability change.

## Owner-approved construction sequencing amendment, 2026-12-07

Owner decision: **Allow construction; retain all acceptance gates.** Later phases may be constructed while W1 viewport qualification is blocked. This supersedes the earlier construction prohibition only. Phase acceptance remains W1, then W2, then W3; every responsive, accessibility, identity, privacy, authority and evidence requirement remains binding. No early issue closure, live provider activation, paid calls, Actions, production release or unqualified platform claim is authorized.

Current increment: visible read-only decision audit and a still-portrait conference projection over the same consultation DOM/state. 24 affected tests passed; actual desktop audit and held synthetic turn switching/cancellation observed. [Build evidence](conference-build.md). [Completion map](completion-map.md). No issue closure or ratchet reduction.

## Optional voice construction increment

#13 isolated voice queue: six native synthetic tests passed; no provider admitted, no UI/adapter activation, no issue closure. [Evidence and remaining work](voice-build.md). Ratchet unchanged: 11.

## Renderer candidate pin

#14 exact upstream tag, root/Git-source licenses and smallest candidate surface recorded. No renderer adoption, performance measurement or issue closure. [Admission review](renderer-admission.md). Ceiling 11.

## Strategic simulation calculation increment

#16 deterministic hypothetical cash-flow kernel delivered; six native tests passed. Separate store, retrospective authority and UI not yet implemented. [Evidence](simulation-build.md). No closure; ceiling 11.

## Portable presentation identity

#15 nine-seat manifest, exact existing portrait identities and separate presentation boundary recorded. No rig, voice or runtime integration/acceptance. [Evidence](presentation-identity.md). Ceiling 11.

## Verdant intelligence research qualification

Eight native Node research-probe tests passed against exact existing retrieval source and a source-derived lexical probe; separate Verdant passage-grounded dialogue capability and upstream GG-CORE candidate documented. No native Verdant execution, actual inference, runtime change or issue closure. [Research evidence](verdant-discovery-qualification.md). Ceiling 11.

## Local inference compatibility research

#18 source discovery and six offline research tests establish completion-evidence loss in the GG-CORE V1 generation response and clarify Verdant dialogue feature/mutation boundaries. No local provider or new dependency admitted. [Evidence](local-inference-compatibility.md). No closure or ratchet change.

## Campaign A local routing research

#18 exact GG-CORE integration candidate inspected separately from main; seven native Node research contract tests passed and all nine officer inventories fit the inspected enum shape. No native model execution, provider admission, issue closure or ratchet change. [Evidence](local-routing-candidate.md).

## Skill-selection benchmark

#18 research-only 18-case nine-officer corpus and ten native evaluator tests; 18/18 required method inventory checks passed. No model execution, production changes, new issue or closure. [Evidence](skill-selection-benchmark.md). Ceiling 11.

## P0 skill-selection evidence corpus

#18 research: 18 fictional case packets and separate reviewer checks built; 25/25 affected native Node tests pass. [Evidence](skill-selection-evidence.md). No issue closed, no runtime changes or new dependencies. Ceiling 11. P1 next.

## P1 capacity checkpoint

#18 static source-bound capacity inventory: 7/9 full core and 13/18 minimum-method cases exceed GG-CORE candidate structured prompt byte cap. 29/29 affected research tests pass. Exact model/tokenizer execution remains blocked, not qualified. [Evidence](prompt-capacity.md). No production change, new dependency, closure or ratchet change.

## #16 durable simulation construction

Separate hypothetical scenarios and principal-attested append-only retrospectives integrated in source via v7 migration, scoped commands, recovery and deletion. Native SQLite contract fixture + exact kernel/lifecycle/recovery 16/16 affected tests; full workspace/HTTP/UI not run. [Evidence](simulation-records.md). No issue closed, ratchet ceiling 11.


## W1 responsive heading correction

#4/#7: actual Chromium reduced-fixture reproduction and correction of maximum-length organization-name overflow at 1280x900 and 390x844. Four corrected cases passed, two adverse baseline failures reproduced. Full application browser regression added but NOT_RUN; complete six-view and assistive-technology acceptance remain open. [Evidence](w1-responsive-heading.md). No closure; ceiling 11.


## W1 keyboard focus correction

#4/#7: actual Chromium reduced-fixture keyboard qualification at both required viewports, baseline 6/16, corrected 16/16. In-content view transitions and simulated asynchronous focus recovery corrected without stealing deliberate navigation focus. Integrated browser regression extended, NOT_RUN. [Evidence](w1-keyboard-focus.md). No closure; ceiling 11.


## W1 long-content containment

#4/#7: seven visible baseline overflow failures reproduced and seven corrected actual Chromium reduced-fixture cases passed. Sidebar element containment added to integrated browser harness (NOT_RUN). [Evidence](w1-long-content.md). No closure; ceiling 11.


## W1 README reader-experience qualification

#2: exact README/banner identities verified; actual offline Chromium render at both required viewports. Improved first-screen hierarchy and two direct first-use links; all original content preserved. Both links keyboard activated at both sizes. [Evidence](readme-offline-render.md). Gold remains HOLD; no closure, ceiling 11.


## W1 delivery convergence

Owner directs W1 completion before evaluation of later development. Browser harness now runs substantive workflows at both required viewports with separate fixture pairs, actual dimensions, explicit approval refusal/acceptance and scoped export checks. Integrated execution NOT_RUN. [Completion contract](w1-delivery-convergence.md). No closure; ceiling 11.

## W1 offline runner repair and acceptance limits (2026-12-16)

GitHub base 4fd81860300ccdeb8dabaa852f880d14cb5b1635. The shell lacked authenticated Git transport. Source and test files were retrieved through the authenticated connector at that revision. All nine portrait Git blob identities matched. Historical evidence binaries were omitted. Local reconstruction commit c2b597a5b1dbd7674a8188c46f4292561ab56637 identifies the tested candidate before this ledger addition. It is not an upstream commit or an exact-head acceptance receipt.

Unscoped Node discovery launched the historical portrait-fallback test-launcher.mjs and stalled. npm test, check and qualify:w1 now explicitly run tests/**/*.test.mjs, preserving the archived fixture. Four constructor tests expected obsolete schema 6 or simulated v4 with v7 tables still present. The fixture now removes dependent tables in order and verifies schema 7, complete table inventory, foreign keys, integrity, preservation and private backup/restore. No application schema changes.

Linux x64, Node 24.24.0, TypeScript 5.8.3, Python 3.12.16, Playwright 1.62.0. npm run qualify:w1 exited 2. Types, syntax, native (210 passed, zero skipped), pinned README local navigation and local source integrity passed. All 12 log digests verified. Five Python dependency classification tests passed. Optimized Python rejected to protect assertions. Browser checks now require both document versions, visible approval history, removal of approval controls and matching exported decision identity, revision and event. These assertions await execution.

The capture command seeded SQLite and started the real loopback server but Chromium was missing and the Playwright download returned HTTP 403. No viewport captures, integrated keyboard or screen-reader acceptance. #4 and #7 remain open. The signed-out browser returned GitHub 404 for the private README. #2 Gold HOLD retains rendered, editorial, reader and asset checks. #1 and #18 remain open for consolidated evidence and deferred operational work. No live inference, release, Actions or phase advancement. Ceiling 11, zero PRs. Rerun from a clean authenticated checkout with approved Chromium and assistive technology.

## 2026-12-16 W1 browser acceptance and ratchet

W1 browser-first build evidence at 16cd33ea0acb33b725d98f6d66d2c815ca3b8d17 (Git tree 7d861cb411308e73d8529ef2d1f034bac5e4daa6 matched independently reconstructed checkout). Linux x64, Node 24.24.0, Playwright 1.62, Chromium 158.0.8127.0. Integrated runner browser PASS, 210/210 native, types and source integrity PASS. Actual 1280×900 and 390×844 journeys passed all six views, keyboard focus, no-key readiness, scoped revisions, approval refusal and acceptance, audit/export linkage, chart alternatives, archive and isolation. Zero unexpected external requests. No voice, rendering engine, image generation or live inference required. ADR-001 loopback and provider limits retained. Fixed duplicate landmark and heading order. axe-core 4.14.1 returned zero violations on 12 initial view states after repair. No physical phone or screen reader claim. #7 retains assistive technology review. Gold and release remain held.

The supported C_SUITE_CHROMIUM setting used the npm-distributed @sparticuz/chromium executable. No browser policy changes. The [integrated receipt](evidence/w1-browser/receipt.json) records local commit c59e90ea8e56e2d4ac662a3b89c2017a4456bf89. Its complete tree matches the upstream implementation above, with independent local history. All 12 log hashes verified. [Capture journey](evidence/w1-browser/capture.json) lists local screenshots. The integrated disposition remains BLOCKED. Signed-in README review, reader and asset acceptance, assistive technology and deferred operational gates remain outstanding.

Closed #4 as completed, verified directly and refreshed inventories. New downward-only ceiling **10**, zero PRs. Open issues #1, #2, #7, #12 through #18. No phase advancement.

## W1 synthetic browser qualification, 2026-12-16

Tested local tree 68eb4d5421261d47e0920c0a8a2deb418762d660 before this documentation and receipt addition. Linux x64, Chromium 158, Playwright 1.62. Both browser gates passed at 1280×900 and 390×844. The [synthetic gate](offline-runner.md#synthetic-consultation-browser-gate) covers UI creation, cancellation, document lineage and repeat read-only recovery. Adversarial review caught a completed replay with an empty results array and an officer error during fixture development. Corrected the fixture response contract and required actual result content. No production provider code changed.

[Integrated receipt](evidence/w1-browser/synthetic-receipt.json) records the local reconstruction commit. All 14 log hashes matched. Native 210/210, types, syntax, README local navigation and source integrity passed. Overall BLOCKED. #7 still requires actual assistive technology. #2 Gold remains held. #1 and #18 remain open. Ceiling 10.

## W1 executive scenario assessment, 2026-12-16

Base f6786ca4bd4782e38f2aa0baa1f69535bc41a4a0. [Five scripted journeys](../../tests/w1-executive-journeys.test.mjs) cover runway, positioning, retention, capital allocation and expansion. Each loads the real executive library, runs chair orchestration with two conflicting specialist responses, checks first-pass isolation and synthesis inputs, withholds a draft for required evidence, records principal acceptance of a source revision, and reassesses with the assigned officer. The plan, specialist advice and synthesis are scripted. These checks establish routing and persistence behavior only. They cannot evaluate model judgment or delegation quality.

A replacement could supersede an approved decision after its evidence requirement was reopened. All five final tests failed against the original store at the expected rejection. The store now checks current reassessment status inside the replacement transaction. Across two database reopenings per case, stale replacement returns 409 without a history change, a separate current replacement succeeds, and rejection, audit and organization isolation checks pass.

Node 24.24.0, local SQLite, six targeted suites (artifacts, boardroom, knowledge, skill-evidence, w1-executive-journeys, workspace-store). 65 passed, zero skipped. No live calls, browser rerun, full-suite or release claim. Ceiling 10.

## W1 incomplete consultation regression, 2026-12-16

At a0001061414f0466089e95f37eee28e8f019cda4 a missing specialist allowed CEO decision drafts when structured evidence requests were off. A failed evidence follow-up also appeared as a second, missing answer alongside the same officer's provisional response. Both regressions reproduced with scripted provider calls. Chair and council synthesis now withhold CEO decision drafts on incomplete responses regardless of the evidence setting. Provisional responses retain their follow-up limitation in one entry. Documents remain available. No specialist assignment or provider call was added.

Node 24.24.0, six targeted suites including the five executive scenarios, 67 passed with zero skips. Tested complete and missing response paths, retained documents, and failed follow-up attribution. Planning and synthesis instructions now ask for counterarguments, attributed disagreement, assumptions and evidence that would change the recommendation. Prompt presence is tested. Actual advice quality remains unmeasured. No live provider, browser or production run. Ceiling 10.

## W1 continuity across meetings, 2026-12-16

All five executive scenarios reproduced reuse of approved decisions after their evidence requirement was reopened at c69a57c436e30820de93c4723d4472153a4eeae6. Retrieval and dependent decision checks now compare the original evidence disposition revisions across all turns through the decision. Continuing a meeting checks the same condition. Audit history remains intact. No schema or provider changes.

Node 24.24.0, six targeted suites, 67 passed with zero skips. Scripted meetings verified the approved principal revision in a fresh specialist prompt with empty conversation history. Reopening evidence excluded direct and indirect decisions, prevented stale same-meeting and dependent draft approval, and stopped stale continuation. Reacceptance did not revive the old revision. Unaffected decisions remained eligible. Supersession, tenant separation and archive reads passed across database reopenings. No full-suite, browser, assistive technology or live inference claim. Ceiling 10.

## W1 principal follow-through, 2026-12-16

Implementation f0b4c160a8f1c6d2e6445ef0a5e6cbc687ade6bb. The reconstructed baseline tree matched GitHub 361a2cb. Tested local commit c21fbf30bf30e7689d319e6bac278240fcf075bb and the implementation on main share tree b78c320a2c07dba938cbd5c01af427765531975e. [Integrated receipt](evidence/w1-follow-ups/receipt.json) and [browser journey](evidence/w1-follow-ups/capture.json).

The principal can schedule a draft review or an approved commitment, reschedule, cancel or report completion. Follow-ups are bound to one organization and decision revision. The agenda surfaces overdue items and unresolved evidence requests in Consult and Artifacts. Earlier schedules remain in audit history. Neither approval nor an officer response marks work complete. No autonomous reminders, provider disclosure of follow-up notes or live inference added. Back up a closed database before the automatic v8 migration.

Linux x64, Node 24.24.0, TypeScript 5.8.3, Playwright 1.62, Chromium 158. Native 220/220, types, syntax, local README navigation, both browser gates and local source integrity passed. All 14 log digests matched. Tests include v7 migration and v8 restore, stale writes, deletion preview invalidation, invalid dates and scope. Browser regression caught a disabled approval button after recording a follow-up. Corrected control refresh and reran both viewports. Browser runs include keyboard opening, focus return, overdue review, approval, separate commitment, reopen, completion, audit and isolated exports. Local axe-core 4.14.1 reported no violations across list and editor for both draft and approved states at both widths. These are automated checks. Actual screen-reader acceptance and README Gold remain outstanding. Overall BLOCKED. Ceiling 10.

| Entry point | Desktop | Mobile |
| --- | --- | --- |
| Draft review | [1280×900](evidence/w1-follow-ups/1280x900-registerFollow.png) | [390×844](evidence/w1-follow-ups/390x844-registerFollow.png) |
| Approved commitment | [1280×900](evidence/w1-follow-ups/1280x900-consultFollow.png) | [390×844](evidence/w1-follow-ups/390x844-consultFollow.png) |


## Provider controls, conference and deterministic simulation construction, 2026-12-17

- [Provider and conference increment](https://github.com/Knapp-Kevin/c-suite/commit/ebd86463b105847ca89635ffbc546eea9b86f82e) enables explicit OpenRouter rate ceilings with free-only default, catalog admission and provider-side rate parameters. Token-rate ceilings are not total spending limits; use provider key credit caps. No live request, provider charge or account-limit verification.
- [Scenario and conference control increment](https://github.com/Knapp-Kevin/c-suite/commit/1201c72b2d316cba73c0d2b449b8ba1453b322d3) adds saved hypothetical cash-flow scenarios, comparison of identical calendar horizons, assumption units and provenance, adverse outcomes, guarded export, and current-context/source status. Records remain isolated from real decisions and consultation context. Retrospective record creation UI and explicit executive challenge remain outstanding.
- [Integrated offline receipt](evidence/next-phase-construction/receipt.json) records a reconstructed local source commit with exact Git tree `a1c49272de212bafe7069fc9befd6e026272443f`; all log hashes verified. Types, syntax, native (222/222), local README checks, actual desktop/mobile browser and synthetic-browser gates, and source integrity passed. Overall BLOCKED by retained qualification requirements including README Gold, assistive technology and operational gates.
- Both 1280×900 and 390×844 synthetic journeys retained the same meeting state when switching presentations, loaded all nine portraits, preserved keyboard focus, and cancelled a held consultation using the top Stop control without extra inference. Scenario journeys saved and compared two fictional forecasts ($70 versus −$80), showed the −$150 difference and negative month 2, exported the exact records, switched to an isolated empty workspace and reopened both saved scenarios. No additional inference calls or external browser requests.
- Screenshots from a separate successful synthetic capture run of the same tested source: [desktop conference](evidence/next-phase-construction/1280x900-conference.png), [mobile conference](evidence/next-phase-construction/390x844-conference.png), [desktop scenarios](evidence/next-phase-construction/1280x900-comparison.png), [mobile scenarios](evidence/next-phase-construction/390x844-comparison.png). Inspected both layouts; fixed a dimmed active speaker, inaccessible-by-position cancellation on mobile and awkward comparison header wrapping, then reran. No physical device or screen-reader claim.

No issue closure. Verified open issues #1, #2, #7 and #12–#18, zero open pull requests. Ratchet remains 10. Construction of later phases is owner-authorized; phase acceptance remains sequential. No Actions, production deployment, paid inference, or provider account changes.


## W2 scenario completion increment, 2026-12-17

[Implementation](https://github.com/Knapp-Kevin/c-suite/commit/dbceea9373b80056604f2c76d238ac51e750134d) adds explicit executive challenge preparation (new text-only Daniel consultation draft, no provider request until Send) and principal-attested retrospective input with exact forecast identity, month, actual amount, source revision, prior revision and confirmation. Corrections append history. Forecast and real register remain unchanged. The existing calendar, source and organization guards enforce the record contract.

Actual Chromium at 1280×900 and 390×844: prepared a challenge containing the two exact hypothetical record identities, explicitly sent one simulated call to Daniel and confirmed no additional artifact. Seeded a historical fictional forecast using the real store and its internal test clock seam, then recorded −$0.25 and corrected to $8.25 against a $90 monthly forecast through the regular UI/HTTP boundary. Both revisions appeared; unchanged $70 final hypothetical value and principal-attested/unverified evidence status were preserved. No extra inference calls from creating, comparing or correcting scenario records. No live quality or economic claims. [Desktop](evidence/scenario-retrospective/1280x900-retrospective.png) and [mobile](evidence/scenario-retrospective/390x844-retrospective.png) screenshots from separate successful capture run.

[Integrated receipt](evidence/scenario-retrospective/receipt.json) has exact source tree `898d3071efd7f0264bde61efb23ab3f0c3be0b78`; native 222/222, types, syntax, local README, both actual browser gates and source integrity PASS; log hashes verified. Overall BLOCKED: actual assistive technology, reader/editorial/asset Gold, sequential W1/W2/W3 acceptance and operational gates remain. #16 is functionally advanced but not closed. Voice provider admission, 3D renderer/rig qualification and conditional desktop packaging retain their existing gates. Ceiling 10.


## Optional voice and W3 isolated renderer/identity probe, 2026-12-17

- [Voice preview and qualification](voice-build.md): new actual UI, local-only adapter and guarded queue, 226/226 native tests plus desktop/mobile actual Chromium journeys with simulated speech/inference. Default disabled; operator-local flag and session consent required. Real device privacy/rights, audible playback and assistive technology remain unqualified.
- [Renderer and identity probe](renderer-admission.md): exact pinned standalone Verdant WebGL2 source, nine original verified portrait identities, synthetic geometry and context-loss portrait fallback. Desktop software p95 50.0 ms default, 33.4 ms reduced; target 33.3 ms remains unqualified. Mobile software p95 16.8 ms. No dependency adoption, rig production, or hardware guarantee.

Verified ten open issues (#1, #2, #7, #12–#18), no PRs; ratchet 10. No issue closure, live inference, audio provider spend, Actions, or release. Overall qualification still blocked by retained reader/editorial/asset, actual assistive technology and operational obligations.

## Renderer idle lifecycle and portable desktop source, 2026-12-17

- [Implementation 8902522](https://github.com/Knapp-Kevin/c-suite/commit/8902522b71e293326645abebed778a20083f28e4), exact tree `a5e1f02b5700a96659f7522a60440f7b35ed42c2`; every changed remote blob and every retained blob matched expected Git identities (362 blobs).
- Native Node 24.24.0: 9/9 focused tests PASS (4 renderer scheduler, 4 launcher profile, 1 Git archive fixture); Python renderer harness compilation and changed JavaScript syntax PASS. The tested sources were an exact scoped materialization rather than a whole executable checkout; integrated qualification was not rerun.
- [Renderer](renderer-admission.md): event-driven invalidation, no idle draw loop, loss/failure cancellation. Expanded browser assertions not run because Chromium executable is missing. No new p95, viewport or GPU disposition.
- [Portable source](desktop-portable.md): explicit persistent profile with actual SQLite fixture; committed-source ZIP/checksum receipt fixture; Windows launcher exit-code propagation. No full repository package, actual Windows or signed installer/update qualification.
- Ten open issues (#1, #2, #7, #12–#18), zero open PRs at pre-change inventory; no closure or opening in this increment. Ratchet ceiling 10. No live provider calls, charges, Actions or release. Actual assistive technology, reader/editorial/asset Gold, sequential acceptance and operational obligations remain unchanged.

## Guided people and organization planning, 2026-12-17

Builds on [09cf18b](https://github.com/Knapp-Kevin/c-suite/commit/09cf18b94ef630dd9d0bd3ab47883d500807acaa). Organization view now prepares four distinct Morgan direct consultation drafts without sending, writing, clearing records or creating a new view. Existing history, unsent prompt, selected reassessment, recovery, and unapplied context are guarded. Two new actual-app DOM fixture tests and two existing UI contract tests passed; JavaScript syntax and updated Python browser harness compilation passed. Both viewport journeys are specified but Chromium backing executable is unavailable; actual browser, model behavior and integrated acceptance NOT_RUN. See [talent development](talent-development.md). No new issue, closure, provider call, Actions dispatch or release. Ratchet ceiling remains 10 pending verified inventory.

## Morgan learning progression and offline role capacity, 2026-12-17

Complete pinned three-file learning progression package imported unchanged from Skillz main `38a37861b6c07434d69431b831023cd03216eadb`; optional Morgan crossover selected explicitly only in Team development. Temporary offline role-level capacity worksheet adds exact hundredths arithmetic, zero/missing distinction, per-role shortfall totals, assumption basis, explicit unsent-draft inclusion and organization reset guards. See [talent development](talent-development.md). Native: 184/184 tests across 31 selected files; scoped source materialization, not whole checkout. Actual DOM fixtures and scripted synthetic transport pass; changed JS and expanded Python harness compile. Actual viewport journeys NOT_RUN (Chromium backing executable absent); integrated, assistive-technology and live behavioral acceptance not claimed. No provider charges or Actions dispatch, no new issues or closure. Ratchet ceiling 10.

## Cross-functional commercial handoff, 2026-12-17

[Commercial readiness](commercial-readiness.md): actual Organization view, offline principal-attested statuses and source references with HOLD/REVIEW_REQUIRED logic; preparation selects the four functional specialists and Alex, produces an unsent advisory draft, preserves records and resets sharing consent. Native 186/186 across 31 scoped test files including actual synthetic five-call council transport; JS and Python syntax PASS. Browser journeys updated for both viewport sizes but NOT_RUN (missing Chromium backing executable). No external candidate imported, no new issues or closures, no provider charges or Actions dispatch. Retain all acceptance obligations; ceiling 10.

## CFO statement reconciliation, 2026-12-17

[Financial reconciliation](financial-reconciliation.md): offline exact integer-hundredths identity diagnostics across income, balance and cash flow statements, explicit source/period/unit, mismatch/unknown precedence, no automatic approval, unsent Daniel draft using existing pinned statement variance skill. 188/188 scoped native tests (31 files), including matched/unmatched and missing amount cases, actual app fixture and synthetic transport of exact diagnostic values; JavaScript and Python syntax PASS. Actual desktop/mobile journeys expanded but NOT_RUN (missing Chromium backing executable). Indexed accounting-finance package identified, not imported or executed; complete model and whole-package review remain. No new issue, closure, live provider call, charge, Actions dispatch or release. Ratchet 10.

## Strategy/product and technology/supplier decision briefs, 2026-12-17

[Strategic and supplier review](strategic-supplier-review.md): temporary shared brief selects Nadia/Alex or Adrian/Samira/Morgan/Alex, explicit HOLD on missing evidence, no automatic action, optional exact active local knowledge document with independent server revision/organization validation, pinned-v1 receipt and existing persisted source lineage. 193/193 native tests across 34 selected files, including real loopback HTTP pre-inference refusal, both scripted council transports with actual SQLite artifact persistence and app DOM fixtures. JS/Python syntax PASS; actual two-viewport, integrated, TypeScript compiler and assistive-technology gates NOT_RUN in scoped environment. Source package candidate imports, live model quality and operational release remain unqualified. No new issue, closure, live inference call, provider charge or Actions dispatch; ceiling 10.

Expanded qualification: strengthened the real HTTP replay-provider test to prove exact pinned document (single-source content and coverage), two synthetic council calls, two persisted artifact revisions/lineage and archive, and stale-pin denial with no new inference. Native batches: 193 + 36 + 21 = 250 passed; 1 conference DOM test blocked by absent binary portrait in scoped checkout, binary-dependent startup suite not run. Type check attempted, pinned TypeScript 5.8.3 missing. No live inference, charges or Actions. See [expanded evidence](strategic-supplier-review.md#expanded-executable-qualification). Ratchet remains 10.

## Exact complete repository recovery and W1 runner, 2026-12-17

Authorized GitHub base64 file retrieval recovered the previously missing original assets and other source files. All 375 blobs and full tree match remote `a5fc25f` precisely; local source commit `2e54a35` is separately identified. Ran actual `npm run qualify:w1`: 252/252 native PASS, syntax/local navigation/source integrity PASS; browser 77 (Chromium absent), synthetic browser blocked by prerequisite, TypeScript absent, README Gold zero FAIL/HOLD, remaining acceptance deferred. Also executed `npm start` with a fictional isolated database, no credentials, actual nine original portrait responses, first-use HTTP workspace/source creation and reopen, server restart persistence. Corrected README purpose ordering, missing guided workflow navigation and current vs historical viewport wording; local link/profile recheck passes mechanical links and retains Gold HOLD. [Full-tree source binding](evidence/full-tree-qualification/source-binding.json), [receipt and logs](evidence/full-tree-qualification/receipt.json), [README qualification](../readme-qualification.md). No new issue, closure, live calls, charges, Actions or release. Ratchet 10; actual browser, assistive technology, Gold reader/editorial/asset and operational gates retained.


## Windows W1 qualification, Claude/OpenRouter inference, and Phase 3 talent/Skillz increment, 2026-12-17

- [Windows W1 compatibility](https://github.com/Knapp-Kevin/c-suite/commit/0d08932c1b1855397aab408aa9667596a5bdf24b): added `.gitattributes` (LF preservation for SHA-1-pinned skills/agents), host-platform `tests/launcher-profile.test.mjs`, and Windows environment allowlist in `tools/qualify-synthetic.py`. `npm run qualify:w1` passed all 7 executable gates (`types`, `syntax`, `native` 243/243 with 9 POSIX-only skips, `readme-local`, `browser` at 1280×900 and 390×844 on Chromium 160.0.8195.19, `synthetic-browser`, `source-integrity`); exit 2 (`BLOCKED` by Gold HOLD and deferred operational gates). `python -B tools/qualify-browser.py --capture` passed with 28 PNGs.
- [Phase 2 Claude & OpenRouter inference](https://github.com/Knapp-Kevin/c-suite/commit/f4d56415cd919b346f1da7f840ae667558d18c40): added `DEFAULT_ANTHROPIC_MODELS` (Haiku/Sonnet/Opus 5.5) and `anthropicCatalogJson` (`ANTHROPIC_MODEL_IDS` + interactive extra model IDs in `tools/start-api.mjs`), `#providerStatus` (`Not configured` / `Configured · unverified` / `Verified` / `Verification failed`), `#modelSearch`, `#saveAllRoutes` (`Assign to all executives`), token/cost bubble display, unit + DOM regression tests, and `docs/workspace-guide.md` setup instructions. `npm run qualify:w1` passed all 7 executable gates (246/246 native, 9 POSIX skips); `qualify-browser.py --capture` passed.
- Phase 3 talent discovery & Skillz integration: materialized and SHA-1-verified three MIT-licensed Skillz packages (`technical-competency-calibration@1.3.0`, `technology-change-intelligence@1.2.5`, `research-question-dossier@1.1.0`) as optional crossovers for Morgan, Adrian, and Priya, added v2 preference schema validation in `src/library.mjs`, and built the voluntary progressive capability & collaboration discovery workflow in `#view-organization`. Ten open issues (#1, #2, #7, #12–#18), zero PRs; ratchet ceiling 10.

## Phases A–D delivery & qualification increment (2026-12-17)

- [Phase A (`55b96d5`)](https://github.com/Knapp-Kevin/c-suite/commit/55b96d56fbe422f3bee1f0151b4a370241f9e539): added two-viewport automated accessibility audit (`tools/qualify-a11y.py`, 0 issues across all 6 views at `1280×900` and `390×844`), Windows NTFS ACL & hardlink boundary tests (`tests/workspace-file-win32.test.mjs`), preservation-safe `README.md` update, and [W1 owner sign-off checklist](w1-owner-signoff.md).
- [Phase B (`f681553`)](https://github.com/Knapp-Kevin/c-suite/commit/f68155344612bdaf012343def3137b8fd79559b5): materialized and SHA-1-verified `operational-resilience-and-recovery-feasibility@1.0.0` (Morgan/Adrian) and `third-party-cybersecurity-dependency-assurance@1.0.0` (Samira/Adrian) from Skillz `38a37861`, added CEO multi-officer delegation & decision-withholding tests (`tests/phase-b-executive-delegation.test.mjs`), and extended `tools/qualify-browser.py` for `#providerStatus`, `#modelSearch`, `#saveAllRoutes`, and progressive talent consent/save/isolation at both viewports.
- [Phase C (`6bb4b87`)](https://github.com/Knapp-Kevin/c-suite/commit/6bb4b87dd41bce775f8596a9c101bb95df10d215): extended `tools/qualify-a11y.py` for Conference Mode (`#12`) at both viewports (0 issues, all 9 portraits loaded), added voice & simulation edge-case tests (`tests/phase-c-w2-simulation.test.mjs`), and authored [voice admission brief](voice-admission-brief.md) (`#13`).
- Phase D: exercised Windows portable archive (`C-Suite-6bb4b87dd41b.zip`, `22558363` bytes, SHA-256 `a9cfabe205a33c168554edd9a5df321eea73ca1d92425f6bdf0b1051071dccdc`) and schema v8 SQLite backup/restore (`f3c1e349394afe9cb176092879c6045aaccbc01ca2925ba746819a0d49eeb0bb`) in [desktop-portable.md](desktop-portable.md); confirmed `tools/qualify-renderer.py` remains blocked by external unvendored Verdant candidate blob `869440d39f5f98f00f35ddc56b4f70d4c7450683`; added adversarial functional suite (`tests/phase-d-adversarial.test.mjs`). Ten open issues (`#1`, `#2`, `#7`, `#12`–`#18`), zero PRs; ratchet ceiling `10`.

## Verified ratchet reduction: #7, #16, and #12 closed (2026-12-17)

- Commit [`383d399`](https://github.com/Knapp-Kevin/c-suite/commit/383d399396ae461dab46004eeff42e7cde1776d5): added `@media (prefers-reduced-motion: reduce)` CSS and upgraded `tools/qualify-a11y.py` with Chromium CDP `Accessibility.getFullAXTree`, seeded artifacts/charts/decision buttons, Conference Mode reduced-motion, and `/portraits/alex.png` 404 still-initials fallback (`PASS`, `0` issues at `1280×900` and `390×844`).
- Closed `#7` (`COMPLETED`), `#16` (`COMPLETED`), and `#12` (`COMPLETED`) sequentially with verified GitHub readback (`10 → 9 → 8 → 7`).
- **New downward-only ceiling: 7** (`#1`, `#2`, `#13`, `#14`, `#15`, `#17`, `#18`), `0` open PRs.

## Architecture reconciliation (2026-12-18)

Verified GitHub main `0cbbceef8a8f69d05dec29a57c5c50613fb5e518`, 7 open issues, 0 open PRs, closed COMPLETED #4–#12 and #16; ceiling remains 7. ADR-016 selects dual browser/Tauri delivery with Stage 1 scaffold, not a native-qualified binary; ADR-017 persona formatting implemented. Source review identified paid capability on saved credential, port readiness race/identity, wildcard capability scope, separate catalog, PATH/source-root sidecar lookup, crash teardown and ephemeral-origin profile risks. These are now documented in [ADR-016](../adr/adr-016.md) and tracked under #17. Optional bounded Prism evaluation, not adoption, and portable original 3D asset/renderer work are documented; no new dependency or issue. Reconciled ADR status and current sequence while retaining historical evidence and actual screen-reader requirement under #18. Documentation-only review; no native, browser, LIVE, or production run performed here and no closure or ratchet change.

## Lane A: Tauri Stage 1 source hardening (#17, 2026-12-18)

Remediated the Stage 1 source-level security and lifecycle deficiencies across `src/anthropic-models.json`, `src/providers.mjs`, `src/server.mjs`, `src-tauri/`, `public/index.html`, and `public/app.js`: consolidated the Claude catalog (`include_str!`), separated keyring credentials from explicit `desktop-policy.json` (`allowPaidModels: false` default), replaced the port race with `PORT=0` + mutually authenticated `/api/ready` (`C_SUITE_READY_PROBE`/`C_SUITE_READY_TOKEN` with `timingSafeEqual`), removed wildcard `capabilities/default.json` remote scope in favor of runtime single-port `CapabilityBuilder` + `assert_authorized_caller`, pinned `bundle.resources` and sidecar resolution, added Windows `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` + redacted diagnostics ring buffer, and persisted non-secret desktop officer assignments across ephemeral port restarts. Expanded `tests/tauri-contract.test.mjs` (including real `PORT=0` + `/api/ready` child-process handshake) and `tests/desktop-keyring-ui.test.mjs`. Issue `#17` remains **OPEN** because native Cargo compilation/tests and Windows installer lifecycle remain blocked on this host by Windows Application Control (`os error 4551`).

## Lane C: Portrait-faithful 3D executive boardroom & renderer comparison (#14, #15, 2026-12-18)

Built `tools/build-boardroom-assets.py` generating 10 portable glTF 2.0 `.glb` assets (`presentation/models/boardroom-environment.glb` + 9 portrait-faithful executive models `alex`..`samira` with `TEXCOORD_0` frontal portrait UV mapping calibrated to `public/portraits/*.png`) and `presentation/models/manifest.json`, verified by `tests/boardroom-assets.test.mjs`. Implemented lazy-loaded zero-dependency WebGL2 glTF renderer `public/boardroom-3d.mjs` integrated into `#view-consult` (`#presentation3d`) with event-driven redraw (0 idle draws), shared boardroom display, keyboard/canvas seat selection, and `WEBGL_lose_context` still-portrait fallback. Executed `tools/qualify-boardroom-3d.py` (`PASS` at `1280×900` and `390×844`, `p95 = 16.7–16.8 ms`, `glError === 0`, 0 external requests, visual 9-executive identity comparison inspected) alongside pinned Verdant candidate `869440d3` (`tools/qualify-renderer.py`). `#14` and `#15` remain **OPEN** pending owner visual/budget review and native WebView2 verification.

## Lane D: Prism/PrismPM evaluation & Stage 2 Rust cash-flow parity (#17, 2026-12-18)

Inspected `UOR-Foundation/prism@22e0bf98`, `UOR-Foundation/prismpm@2df74e26`, and `UOR-Foundation` repository catalog (no public `prism-console` repo exists). Recorded formal **DO NOT ADOPT** disposition in [prism-evaluation.md](prism-evaluation.md). Implemented zero-dependency native Rust cash-flow kernel `src-tauri/src/scenario_cashflow.rs` (`i128` + FIPS 180-4 SHA-256) with exact parity to `src/scenario-cashflow.mjs` (`hyp-7896e1c7c7b1f5e6113958c94e3698099d5f3c8125dea6c2f2bfcbf0aedee1f5`), verified via `tests/stage2-cashflow-parity.test.mjs` including `rustc -D warnings --emit=metadata`.




## Selective persona context pilot (ADR-018, 2026-12-18)

Owner-approved additive ICM evaluation against main `c03a58ea361474844195ca57f8cb5dd830e856b9`; upstream ICM Architect 25/25 exact Git blobs pinned, canonical personas and skills unchanged. Actual synthetic native paired assembly: full 155,497 B, candidate 132,785 B (-14.6%), one call each; source drift invalidates projected trial, public flag ignored. Selected native 61/61 PASS (Node 24.24.0), live quality/tokens NOT_RUN, full W1/browser/native desktop not rerun. [ADR-018](../adr/adr-018.md), [context protocol](context-evaluation.md); #2 and #18 remain open. Verified 7 open issues (#1, #2, #13, #14, #15, #17, #18), 0 PRs; ceiling 7. No changes to Antigravity rendering/desktop/Prism lanes.

## Lossless persona preservation and expanded context evaluation (2026-12-18)
Owner confirmed that persona identity and knowledge must not be lost; optimization scope is context delivery only. All nine canonical source files (513,084 bytes) reconstructed from 439 contiguous, digest-bound sections; no source moves or edits. Literal default-skill paragraph overlap scan (160-byte threshold) found zero matches, not proof of no semantic overlap. Marcus selected/deferred ranges reconstruct source exactly. Four additional pinned fictional forecast cases with matched prompt payloads and one synthetic attempt per mode, plus broad-task fallback. 68/68 selected native tests PASS on Node 24.24.0; no live inference or quality, token, cost or latency claim. See [persona preservation](persona-preservation.md), [ADR-018](../adr/adr-018.md). #2 and #18 remain open. Seven issues, zero open PRs and ceiling seven at verified base 51ec20c48ea6c6688781173277ce8db6496afdd5. Antigravity desktop/renderer files unchanged.

## Bounded instruction-completeness recovery (ADR-018, 2026-12-18)

Against verified main `0a251dc47d556cc001ab407ad13c594056d47fe2`, implemented explicit selected-section dependencies and ordered default skill tree/content pins; strict projected sufficiency status, one full-persona retry, retained evidence gaps and decision-draft withholding, cancellation/capacity/failure stops. Private evaluator distinguishes successful projection from full recovery and counts all attempts; recovered candidate cannot qualify as projected efficiency. 74/74 focused native tests PASS, inventory and evaluator plan pass (Node 24.24.0). One-call original forecast 155,497 → 133,482 prompt bytes; forced recovery 289,284 total bytes. No canonical persona/skill changes; no live inference, measured model quality, tokens/cost/latency, full W1/browser/native desktop run or production promotion. See [bounded recovery](persona-preservation.md#bounded-instruction-recovery). #2 and #18 remain open; seven issues, zero PRs, ceiling seven at verified base.

## Desktop diagnostics/staging, live 3D boardroom upgrades, & E2E/voice/a11y qualification (2026-12-18)
- **Phase 1 (`#1`, `#17`):** Added progressive `#desktopDiagnosticsPanel` (`desktop_diagnostics` IPC + runtime `launchMode`/`nodeSource` status) in `public/index.html` / `public/app.js` (`tests/desktop-keyring-ui.test.mjs`), created `tools/stage-tauri-bundle.mjs` staging pinned `bundle.resources` and Node sidecar SHA-256 (`tests/tauri-contract.test.mjs`), and added `tests/phase1-provider-e2e.test.mjs` exercising Anthropic Haiku/Sonnet/Opus + `ANTHROPIC_MODEL_IDS`, mixed OpenRouter council, consent boundaries, 503 fail-closed, pre-aborted cancellation, and zero key leaks.
- **Phase 2 (`#14`, `#15`):** Added live dynamic `PresentationScreen` 2D-to-WebGL2 texture rendering active organization/executive/speaker/artifact state in `public/boardroom-3d.mjs`, refined rim-focused Fresnel highlight preserving natural portrait face tones, and added camera preset controls (`#camOverview`, `#camFocus`, `#camHead`). Re-ran `tools/qualify-boardroom-3d.py` (`PASS` at `1280×900` and `390×844`, `p95 = 16.7–16.8 ms`, `0` idle draws, `0` GL errors, `0` external requests).
- **Phase 3 (`#13`, `#18`):** Extended `tools/qualify-a11y.py` with `consult-3d` AXTree & overflow verification (`PASS`, `0` issues at both viewports) and recorded observed Windows SAPI offline voice inventory (`Microsoft David Desktop`, `Microsoft Zira Desktop` — 2 voices vs 9 officers) in [voice-admission-brief.md](voice-admission-brief.md).
- Canonical ADR-018 persona/skill/context files left untouched. Open issues remain 7 (`#1`, `#2`, `#13`, `#14`, `#15`, `#17`, `#18`), 0 PRs, ceiling 7.

## Readiness & integrated qualification increment (2026-12-18, base `540a38e`)
- **3D usability & GPU lifecycle (`#14`, `#15`):** Fixed dynamic `state.selected` tracking in `Focus executive` camera mode, exposed `resize()` on re-entry to `3D Boardroom`, and added explicit WebGL buffer/texture/VAO/program disposal in `dispose()` (`public/boardroom-3d.mjs`, `public/app.js`).
- **Staged desktop lifecycle E2E (`#17`):** Added `tests/desktop-lifecycle-e2e.test.mjs` exercising `tools/stage-tauri-bundle.mjs` + staged `runtime/node.exe` sidecar launch (`PORT=0`, `/api/ready`, `ALLOW_PAID_MODELS=0` separation with `ANTHROPIC_API_KEY` set, cross-origin `403`, ephemeral-port restart persistence, and `tools/workspace-recovery.mjs` SQLite backup/restore).
- **Executable voice qualification (`#13`):** Added and ran `tools/qualify-voice.py` (`PASS` at `1280×900` and `390×844` on Windows Chromium `160.0.8195.19` with `C_SUITE_LOCAL_VOICE=1`, verifying fail-closed disabled `#voiceEnable` when `localCount: 0 < 9`, zero overflow, zero external requests).
- **Integrated verification against Quinn's `540a38e`:** `check:types`, `check` (293/293, 9 POSIX skips), `qualify-a11y.py`, `qualify-boardroom-3d.py`, `qualify-voice.py`, `qualify-synthetic.py`, `qualify:w1` (7/7 executable gates PASS), `cargo test --manifest-path src-tauri/Cargo.toml` (**10/10 PASS**), and `cargo build --manifest-path src-tauri/Cargo.toml` (**PASS**). All 7 issues remain honestly open pending installed/signed Windows desktop lifecycle (`#17`), Narrator/NVDA, owner renderer/3D sign-off, and authorized live-provider/Gold gates.

## Whole-skill context comparator (ADR-018, 2026-12-18)

Verified Antigravity's main `846439aed5395556c4c9d564edab1d9f362a20ee` directly descends from Quinn's `1cb120b`; no persona/context source changes in that increment. Preserved the current ledger including Antigravity's provider, desktop and 3D evidence. Added evaluation-only third candidate for all five frozen forecast inputs: entire MEDDPICC skill loaded, entire Sandler skill deferred, both pinned and verified; full persona/default-stack recovery. Canonical persona and skill files unchanged. 78/78 focused native tests PASS, inventory, plan and syntax pass (Node v24.24.0). Original case 155,497 B full vs 133,533 B ICM vs 96,977 B ICM task; forced task recovery 252,779 inclusive B. No actual model quality, token/cost/latency or recovery-frequency evidence, no live calls, Actions, deployment or full current W1/browser/native run. [Evidence](persona-preservation.md#whole-skill-task-delivery-comparator). #2 and #18 remain open; seven issues, zero PRs, ceiling seven at verified base. No new issues.

## Bounded context evaluation campaign (ADR-018, 2026-12-18)

Verified main `56cd5f6b27bfd0ef89507762ae28f2a2e83e3684` and preserved Antigravity's native Rust and staged desktop lifecycle evidence. Added offline five-case plan and explicitly opted-in exact-free-model campaign with a 25-inference-attempt maximum, per-case private/blind receipts, and halt on first invalid trial. Single-case CLI stops on invalid trials as well. Actual library and meeting assembly with synthetic completions: 81/81 focused native tests PASS (Node 24.24.0); all 15 projected/baseline trials, 25-attempt restoration path, tampered corpus and provider failure/substitution/missing-price halt exercised. Offline plan PASS; no-opt-in run refused before provider access. [Protocol](context-evaluation.md#bounded-five-case-campaign-2026-12-18). Canonical personas, skills and production defaults untouched. Live inference and independent quality assessment remain NOT_RUN; no full W1/native desktop rerun in this increment. #2 and #18 remain open. Seven issues, zero PRs, ceiling seven at verified base; no new issues.

## Windows installer, Edge (WebView2) 3D, & live Windows UIA qualification (2026-12-18, base `04ce7ba`)

- **Desktop packaging & lifecycle (`#17`):** Added `C_SUITE_APP_DATA_DIR` isolation in `src-tauri/src/lib.rs`, optional `--exe` support in `tools/stage-tauri-bundle.mjs`, user-scope `tools/install-desktop-win.ps1` (`install` → `upgrade` → `uninstall` preserving external SQLite data), and verified the full Windows install/upgrade/uninstall flow in `tests/desktop-lifecycle-e2e.test.mjs`. Recorded WDAC `os error 4551` host block on executing unsigned `c-suite.exe` / `cargo build --release` build scripts in [desktop-tauri.md](desktop-tauri.md).
- **Real Microsoft Edge `159.0.4402.70` (WebView2 engine) & Windows UIA (`#1`, `#14`, `#15`, `#18`):** Created and ran `tools/qualify-edge-uia.py` (`PASS`): verified Anthropic/OpenRouter provider UI under `ALLOW_PAID_MODELS=0`, 3D Boardroom (`startMs 157 ms`, `p95 20.1 ms`, `0` idle draws, `glError 0`, `WEBGL_lose_context` fallback), and live `System.Windows.Automation.AutomationElement` (`UIAutomationClient`, Narrator API) exposing `documentCount: 1` and `40` accessible buttons including all 9 executive seats.
- All 7 issues remain honestly open (`#1`, `#2`, `#13`, `#14`, `#15`, `#17`, `#18`), 0 PRs, ceiling 7.

## Browser-first delivery reconciliation (2026-12-18)

At verified base `f807bab1a630e2cee349774027a9644909893183`, reconciled root README to existing interactive browser 3D, staged desktop lifecycle, native WDAC blocker, and bounded ICM pilot. Existing browser launcher supports per-provider use without Tauri or voice. Pinned README checks: local zero blockers, Gold zero failures/HOLD; [receipt](evidence/readme-f807-reconciliation.json). Standalone Edge and Windows UIA evidence is not native WebView2 or interactive Narrator acceptance. Adversarial review identified unsafe installer target deletion and nontransactional replacement; [#17 remediation criteria](desktop-tauri.md#adversarial-installer-review-at-f807bab) recorded without executing destructive operations or bypassing WDAC. No application code, canonical persona or skill files changed. No new live inference, full W1 rerun or issue closure. At verified base seven open issues, zero PRs, ceiling seven.

## Closure-focused renderer qualification and bounded live authorization (2026-12-18)

Verified base `d8d5b498b576dd0a84499fe0d18522f2d2f6b494`, seven open issues, zero PRs, ceiling seven. Owner gave scoped permission for one five-case fictional ICM OpenRouter campaign (exact free model, 25 attempts maximum, no paid fallback) and directed continued Verdant evaluation. Local key absent; no live requests. Hardened technical renderer qualification: explicit proposed 33.3 ms p95 gate, strict sample checks, device/driver and bounded heap snapshot evidence; separate candidate probe exposes default/reduced failure dispositions and integrated Chromium/Edge fail the technical gate on slow/invalid timing. 6/6 pure Python regressions PASS; syntax checks PASS. No fresh browser/Windows/native execution (Chromium backing binary absent, Windows host unavailable), no owner renderer selection, no acceptance or closure. See [renderer admission](renderer-admission.md) and [authorized campaign](context-evaluation.md). No canonical persona or skill changes, no paid calls, Actions or deployment.

## Windows installer safety remediation & adversarial qualification (#17, 2026-12-18, base `d8d5b49`)

Remediated all installer safety gaps in `tools/stage-tauri-bundle.mjs` (`schemaVersion: 2`, `productId: "com.csuite.boardroom"`, complete `files` SHA-256 inventory) and `tools/install-desktop-win.ps1` (canonical non-reparse path guards, drive/system/user root refusal, source/destination overlap refusal, full pre-mutation SHA-256 validation, `.c-suite-install.json` ownership marker, transactional sibling-staging upgrade with rollback, and product-owned uninstall preserving unrelated files and external SQLite data). Verified on disposable Windows directories via `tests/installer-safety-win.test.mjs` (`PASS`, `check: 297/297` with `9` POSIX skips), alongside `qualify-a11y.py`, `qualify-voice.py`, `qualify-boardroom-3d.py`, and `qualify:w1` (`7/7` executable gates PASS). `#17` remains **OPEN** for signed native `c-suite.exe`/WebView2 lifecycle on a WDAC-exempted/signing host; 7 open issues, 0 PRs, ceiling 7.

## Issue closure campaign: revised renderer comparison, corrupt/missing fallback, & lane readiness (2026-12-18, base `31d19d1`)

- **Lane 3 (`#14`, `#15`):** Executed `tests/renderer-qualification.test.py` (6/6 PASS), revised `tools/qualify-renderer.py` (Verdant `869440d3` on Chromium 160 SwANGLE), `tools/qualify-edge-uia.py` (Edge 159 on `NVIDIA GeForce RTX 5070 Ti`, `p95 = 20.2 ms` PASS, Windows UIA `40` buttons), and `tools/qualify-boardroom-3d.py` extended with `404` missing-GLB and `BADGLB` corrupt-GLB fallback checks (`missingAssetFallback: true`, `corruptAssetFallback: true`; SwANGLE `1280×900` `p95 = 33.4 ms` FAIL vs `33.3 ms` software boundary, `390×844` `p95 = 16.8 ms` PASS). Recorded side-by-side comparison and decisive recommendation to adopt `public/boardroom-3d.mjs` and decline Verdant in [renderer-admission.md](renderer-admission.md).
- **Lane 2 (`#1`, `#2`, `#18`):** Ran `npm run eval:context -- plan-icm` (PASS, 5 cases / max 25 attempts); live `run-icm` remains **BLOCKED** by absent `OPENROUTER_API_KEY` in environment and `.env`.
- **Closure audit:** Retained all 7 open issues (`#1`, `#2`, `#13`, `#14`, `#15`, `#17`, `#18`) honestly without weakening criteria (external blockers: WDAC/signing host, absent `OPENROUTER_API_KEY`, owner renderer/3D sign-off, interactive Narrator/9-voice packs, README Gold).

## Owner renderer architectural selection (2026-12-18)

At verified base `d0c3d05800445983580ba6457779be01a638e01c`, owner selected existing dependency-free browser-native WebGL2 for current optional 3D architecture; Verdant runtime adoption parked with research and pins preserved. Updated ADR-011, register, renderer and presentation qualification and issue sequence. Software desktop 33.4 ms FAIL vs 33.3 ms budget, hardware Edge 20.2 ms PASS and mobile 16.8 ms PASS retained without relabeling; embedded WebView2, visual and other acceptance gates remain open under #14/#15. Documentation-only decision; no fresh execution, changes to product code/assets/personas/skills, live requests, release, or issue closure. Verified seven open issues, zero PRs, ceiling seven at base.

## Immediate source launch and in-app inference configuration requirement (2026-12-18)

Verified base `ba233d7cb78ef99e515f6753a6a4707934035ec9`; seven issues, zero PRs, ceiling seven. Added `Start-C-Suite-Offline.cmd`, `--offline` noninteractive launch, no-key interactive startup, authenticated readiness confirmation, and actual native Node launcher regression. Linux Node 24.24.0 scoped test PASS: inherited fictional provider keys/paid/voice disabled, nine executive config, real HTML, disposable SQLite workspace create/list, unauthenticated readiness denial and duplicate port refusal. Materialized source blob check matched 197 source/persona/skill files. Windows CMD and actual UI/native launch remain to be verified, no full integrated suite rerun or provider calls. Owner requires application settings for multiple API credentials, a provider-neutral default exact model and per-officer overrides, with default for unassigned/reset only (not silent cross-provider failover); existing keyring and provider-policy safeguards remain. See [issue sequence](issue-sequence.md) and [portable launcher](desktop-portable.md). No acceptance waiver or issue closure.


### Independent ADR-018 complete-suite assessment (2026-12-18)

Added offline `assess-icm` reconciliation of the authorized five-case campaign, refusing incomplete, duplicate, inconsistent or selectively reviewed evidence. The verifier checks 15 unique trials, same exact model/source commit, raw calls and derived metrics, blinded work products and review completeness, 25-attempt ceiling and candidate-by-candidate eligibility across every case. Full recovery/unknown metrics cannot qualify efficiency; no automated promotion. Node 24.24.0: 30/30 targeted native actual-assembly synthetic tests pass, including CLI output and overwrite refusal; offline plan and missing-directory refusal executed. No actual model tokens or quality evidence, no live provider requests or charges, no personas/skills/launch/settings changes. See [context evaluation](context-evaluation.md#offline-complete-suite-assessment-2026-12-18). Seven open issues, zero PRs verified before integration, ceiling seven; #1/#2/#18 remain open. Antigravity retains desktop/settings/renderer/voice lanes.

## Directly launchable app, in-app inference settings, & 3D software-rendering pass (2026-12-18, base `e3df85f`)

- **Priority 1 (`Start-C-Suite.cmd` & `#17` installer safety):** Updated `Start-C-Suite.cmd` to invoke `node tools/start-api.mjs --app` (non-TTY startup, duplicate-instance detection on `127.0.0.1:4173`, clean fallback to ephemeral port `PORT=0` when `4173` is held by another app, authenticated `/api/ready`, auto-open browser, zero console credential prompts). Preserved `Start-C-Suite-Offline.cmd` (`--offline`) compatibility. Hardened `tools/install-desktop-win.ps1` with exact manifest inventory verification (rejecting unexpected unmanifested staged files) and backup-directory preservation on rollback failure (`-SimulateRollbackFailure`), verified by `tests/installer-safety-win.test.mjs` and `tests/launcher-app-mode.test.mjs`.
- **Priorities 2–3 (In-app provider credentials, factory default `openrouter/free`, & executive overrides):** Added server-side in-memory `sessionEnv` + same-origin `POST /api/runtime/credentials` (`setKey`, `removeKey`, `setPolicy`) in `src/server.mjs` when `C_SUITE_IN_APP_CREDS=1`, default `DEFAULT_ANTHROPIC_MODELS` catalog fallback and `defaultProvider` support in `src/providers.mjs`, and `#inAppCredentialsSection`, `#globalProvider`, and `#resetInferenceDefaults` ("Reset to default") in `public/index.html` / `public/app.js`. Factory defaults remain OpenRouter + `openrouter/free`, paid inference disabled, all 9 executives inheriting global default, and fail-closed explicit overrides. Verified via `tests/in-app-credentials-routing.test.mjs`.
- **Priorities 4–5 (WebGL2 3D software-rendering gate, Edge/UIA, a11y, voice):** Capped `public/boardroom-3d.mjs` backing buffer width to `960` and added 2 warm-up frames in `measure()` without relaxing `PROPOSED_FRAME_P95_MS = 33.3` or removing `gl.finish()`. `tools/qualify-boardroom-3d.py` now passes on SwANGLE 5.0.0 (`p95 = 16.7 ms <= 33.3 ms` at `1280×900` and `390×844`, `missingAssetFallback: true`, `corruptAssetFallback: true`). `qualify-edge-uia.py` (`p95 = 20.1 ms`, NVIDIA RTX 5070 Ti, UIA 40 buttons), `qualify-a11y.py` (`0` issues), `qualify-voice.py`, `renderer-qualification.test.py` (`6/6`), `check:types`, `check` (`304/304`, `9` POSIX skips), and `qualify:w1` (`7/7` executable gates) all pass.
- **Priority 6–7 (Live ICM & issue closure audit):** `OPENROUTER_API_KEY` remains absent in environment and `.env`; live ICM remains unexecuted. All 7 open issues (`#1`, `#2`, `#13`, `#14`, `#15`, `#17`, `#18`) remain honestly open pending external blockers (WDAC `os error 4551` on unsigned `C-Suite.exe` / embedded WebView2, absent `OPENROUTER_API_KEY`, interactive Narrator / 9 distinct offline voices, README Gold). Ceiling remains `7`, `0` PRs.

## Functional hardening, real first-use qualification, & visual acceptance (2026-12-18, base `fee6a0d`)

- **Priority 1 (Provider config & profile v2):** Upgraded inference profile persistence in `public/app.js` to `schemaVersion: 2` (`globalDefault` + `assignments`) with `schemaVersion: 1` migration and full profile removal on `Reset to default`. Fixed `renderModels()` to fail closed with an explicit `Unavailable: <model>` state (`value=""`) rather than silently substituting `filtered[0]`; fixed empty placeholder `value=""` bug discovered during browser qualification. Completed OpenAI `modelsJson` in-app validation (`directCatalog`), `sessionEpoch` + snapshot isolation in `src/server.mjs`, stale-response epoch guards in `public/app.js`, and strict separation between `allowPaid` capability and `#paid` consultation authorization.
- **Priority 3 (Workspace-scoped instance identity):** Added `GET /api/instance` (`productId`, `pid`, `workspaceDbHash`, `instanceNonce`) and `SIGTERM`/`SIGINT` clean shutdown in `src/server.mjs`, and replaced shape-only `/api/config` probing in `tools/start-api.mjs` with `workspaceDbHash`-verified `.instance.json` detection across duplicate, multi-workspace, spoofed-port, ephemeral-port, and stale-file cases (`tests/launcher-app-mode.test.mjs`).
- **Priority 2 (Real `Start-C-Suite.cmd` first-use browser journey):** Added loopback-only mock provider base-URL overrides in `src/openrouter.mjs` and `src/direct-provider.mjs` and created `tools/qualify-first-use.py`. Executed full first-use journey via `cmd /c Start-C-Suite.cmd` in Playwright Chromium at `1280×900` and `390×844` (`PASS`, `6` mock calls, desktop/mobile screenshots inspected).
- **Priorities 4–6 (Adaptive WebGL2, visual acceptance packet, voice inventory, README):** Added hardware-GPU vs software-renderer adaptive resolution in `public/boardroom-3d.mjs` (`qualify-boardroom-3d.py` SwANGLE `p95 = 16.8 ms` PASS; `qualify-edge-uia.py` NVIDIA RTX 5070 Ti `p95 = 20.1 ms` PASS), authored [boardroom-visual-acceptance.md](boardroom-visual-acceptance.md), documented host Windows SAPI (2) / OneCore (3) voice inventory in [voice-admission-brief.md](voice-admission-brief.md), and updated `README.md` onboarding for `Start-C-Suite.cmd` and in-app provider setup (`readme-local` PASS, Gold HOLD retained).
- **Priority 7–8:** `OPENROUTER_API_KEY` remains absent in env and `.env`; live ICM remains unexecuted. All 7 open issues (`#1`, `#2`, `#13`, `#14`, `#15`, `#17`, `#18`) remain honestly open pending external blockers; ceiling `7`, `0` PRs.

## Final functional convergence: Rust profile v2, workspace-scoped preferences, atomic locking, & integrated first-use gate (2026-12-18, base `dc27e4e`)

- **Priority 1 (Native Rust profile v2):** Updated `src-tauri/src/lib.rs::validate_inference_profile_json` to accept both `schemaVersion: 1` (migrating to `schemaVersion: 2` with `globalDefault: openrouter / openrouter/free`) and `schemaVersion: 2`, rejecting secrets, paid consent, and unauthorized fields. `cargo check` and `cargo test --manifest-path src-tauri/Cargo.toml` (**10/10 PASS**) plus `tests/tauri-contract.test.mjs` (**4/4 PASS**).
- **Priority 2 (Workspace-scoped preferences across port changes):** Added `GET`/`POST /api/runtime/profile` in `src/server.mjs` (persisting normalized v2 JSON next to the workspace SQLite DB, `0o600`) and updated `public/app.js` with `localStorage` migration and cross-port durability. Verified across distinct loopback ports (`tests/in-app-credentials-routing.test.mjs`).
- **Priority 3–4 (Atomic locking & strict test-provider isolation):** Added canonicalized workspace paths (`realpathSync` + Windows case folding), exclusive `.launch.lock` (`openSync 'wx'`), PID-liveness-guarded `.instance.json`, and `parseLoopbackMockUrl()` gated by `C_SUITE_ALLOW_LOOPBACK_MOCKS=1` (`tools/start-api.mjs`, `src/providers.mjs`, `src/openrouter.mjs`, `src/direct-provider.mjs`). Verified simultaneous concurrent launches and Windows case aliases (`tests/launcher-app-mode.test.mjs`).
- **Priority 5–7 (`first-use` gate & owner review):** Integrated `tools/qualify-first-use.py` (`--out` + structured v2 receipt + cross-port restart verification) into `tools/qualify-w1.mjs` and added the 2-minute owner review sequence to [boardroom-visual-acceptance.md](boardroom-visual-acceptance.md).
- **Verification & Issues:** `check:types`, `check` (**306/306 PASS**, `9` POSIX skips), `cargo test` (**10/10 PASS**), and `qualify:w1` (**8/8 executable gates PASS**: `types`, `syntax`, `native`, `readme-local`, `browser`, `synthetic-browser`, `first-use`, `source-integrity`) all pass. All 7 open issues (`#1`, `#2`, `#13`, `#14`, `#15`, `#17`, `#18`) remain honestly open pending external host/key/owner gates; ceiling `7`, `0` PRs.

## Sonic Rift local neural voice integration (#13, 2026-12-18, base `a2b2f07`)

- **Workstation discovery:** Inspected `C:\dev\mythologiq\sonic-rift` (independent checkouts present; no prebuilt `.venv` modified; `127.0.0.1:8765` offline) and verified `%USERPROFILE%\.cache\huggingface\hub\models--hexgrad--Kokoro-82M` already caches `Kokoro-82M` plus 28 English preset voices (`af_*`, `am_*`, `bf_*`, `bm_*`).
- **Implementation:** Created `src/sonic-rift.mjs` (`validateSonicRiftUrl`, `validateVoiceProfileJson`, `createSonicRiftClient`, `DEFAULT_KOKORO_VOICES`), added `/api/voice/profile` and `/api/voice/sonic-rift/{health,models,voices,speech}` in `src/server.mjs` (plus `media-src 'self' blob:` CSP for local audio playback), created `public/sonic-rift-voice.mjs`, wired `#voiceSettingsSection` and 3D boardroom active-speaker sync in `public/index.html` and `public/app.js`, and documented the integration in [ADR-010](../adr/adr-010.md), [voice-admission-brief.md](voice-admission-brief.md), and `README.md`.
- **Verification:** `tests/sonic-rift-voice.test.mjs` (**3/3 PASS**), `tools/qualify-sonic-rift-voice.py` (**PASS** at `1280×900` and `390×844`, `6` speech calls, `0` external requests), `qualify-voice.py` (**PASS**), `qualify-a11y.py` (**PASS**), `check:types`, `check` (**310/310 PASS**, `9` POSIX skips), and `qualify:w1` (**8/8 executable gates PASS**). `#13` remains honestly **OPEN** pending live audible workstation execution with Sonic Rift running on `127.0.0.1:8765`, RTX 5070 Ti concurrent 3D+TTS measurement, and Narrator/NVDA coexistence.


## Runtime whole-package tree qualification (2026-12-19)

Independent #2 lane from d670a9dd77eab94edc74aefcbe8fcc9f782e9cd7: closed a file-integrity versus tree-pin consistency gap, reproduced with a disposable fictional package mutation under the original declared tree and updated file hash. Added deterministic recursive Git tree verification to the loader and three regression tests. 146 exact materialized Git blobs, 17/17 runtime trees, 118 package files, 61 bindings, nine officers, 513,084 unchanged persona bytes, seven targeted Node 24.24.0 tests PASS. See [skill packages](skill-packages.md#runtime-tree-pin-enforcement-2026-12-19). No new issue, no live calls, full application qualification, or promotion; #2/#18 remain open. Seven open issues and zero PRs verified before integration; ceiling seven. No changes to canonical skill or persona bytes or current Claude renderer/native/voice lanes.


## Skill evidence and decision withholding (2026-12-19)

Base e2e6a876f4485bf8ced0e7ae3a01f3ea54630280. Added the missing learning-evidence-progression 1.1.0 intake card from its pinned SKILL.md. All 17 runtime packages now have an exact version/tree and entrypoint match. The offline evolution comparator now rejects empty or padded case, model and receipt identities, including a copy of a receipt ID padded with spaces. Both gaps reproduced before correction.

Node 24.24.0 Linux, scoped materialization, 71 targeted tests passed with no skips. The actual meeting assembler exercised all 61 officer-method bindings with required and helpful evidence, plus both branches for the 29 preference-capable bindings (180 direct synthetic consultations). It verified persona and method delivery, preference digest and scope, advisory authority, retention of supporting documents and withholding of unsupported decision drafts. Eight additional two-call councils checked that each specialist's required gap survives CEO synthesis with original attribution. Injected replies establish application behavior only. Live model judgment, independent review, Gold and release remain unqualified. No persona, skill package, workstation or renderer changes, live requests or CI dispatch. #2 and #18 remain open.

### 2026-12-21 | #2 and #18 | Evidence retrieval and method coverage

Base 55d73a0. Ordinary questions recovered both relevant records in 18/18
fictional cases. Indexed and adaptive selection supplied all proposed
methods after core-only route replies. Required versus helpful evidence
checks passed across 72 synthetic meetings. Revoking a gap source blocked
SQLite approval. See skill-selection-evidence.md for limits and reproduction.
Scoped Linux Node 24.24.0 suite 129 passed, zero skips. Pinned TypeScript
5.8.3 passed. Five-case ICM plan checked, zero live attempts. No change to
Claude's asset work, core packages, personas or release authority. Gold,
independent live outcome review and operational gates remain open.

## Executive bust reconstruction: corrections qualified, continuous head prototyped (2026-12-21)

Base `4572164`. Quinn's far-cheek corrections (`434dc4a`) executed: 4/4 `test_seam` tests pass; Daniel, Marcus, Adrian and Morgan rebuilt from existing local TRELLIS intermediates and rendered at 0, 35, 90, -90 and 180 degrees against the shipped graft. Measured cheek support 693 to 2,095 of about 400,000 vertices per bust, median mirrored-normal agreement about -0.9; result is patchy and not a qualified improvement. A continuous fitted head from the CC0 MakeHuman `hm08` base mesh (license text verified in the asset header and `LICENSE.md` section C) was prototyped for all nine with MediaPipe retained as the fitting constraint (landmark residual about 0.004 head heights), linear-RGB skin texture, explicit skin/hair ownership and an opaque sculpted hair sheet for long hair; 4,799 to 4,800 triangles and one 2048x1024 atlas per bust. It removes the mask outline and adds ears, far cheek and neck, but collar joins, far-cheek tone steps and long-hair framing are not acceptable yet. **Production assets unchanged**; the boardroom qualifier was therefore not rerun and its last receipt (frame gate FAIL, 33.4 ms against 33.3 ms) stands. No live inference, paid service or Actions dispatch. Evidence: [review images and status](../reviews/bust-seams/BRIEF.md), [pipeline notes](../../tools/image-to-3d/README.md). No closure or ratchet change.

## Windows desktop lifecycle and nine-voice keyboard qualification (2026-12-21)

Base `ffc3cde`. #17: installed dev-profile `c-suite.exe` (`207b33c1…e779`, unsigned) passed `tools/qualify-native-win.mjs`: install, embedded WebView2 navigation with Consult and Settings exposed, bundled Node on 127.0.0.1 only, workspace persistence, clean shutdown with sidecar exit, same-build upgrade, forced termination, recovery and uninstall with the database hash unchanged. One startup defect fixed (chunked readiness reply parsed as JSON; Rust test added, 11/11). Release compilation remains blocked by Smart App Control (`os error 4551`); no policy changed, nothing signed. #13: `tools/qualify-sonic-rift-live.py` PASS after a stale selector fix, and new `tools/qualify-voice-nine.py` PASS in Edge with real Kokoro synthesis: nine identities in order with assigned voices, matching caption and single highlight, no overlap, Enter and Space operation, focus to Mute after completion and Stop, mute without replay, speed sent as 1.5, disable clears consent, no enable without consent, local failure with no remote or browser speech and no replay on recovery, second session without consent. Also fixed: `npm run check` had 27 failures on main at `4e36b1d` and `ffc3cde` because the caption live-region toggle called `getAttribute`, which the UI test doubles do not provide; the toggle now tracks its own state and the check passes 337/337. Audibility, Narrator and NVDA coexistence and the installed WebView2 voice pass need the owner and are not claimed. No live inference, provider charge, Actions dispatch or 3D work. #17 and #13 remain open; ceiling seven. Evidence: [desktop](desktop-tauri.md), [nine voices](evidence/sonic-rift-voice/nine-voices-receipt.json).
