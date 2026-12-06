# Executive Workspace release qualification

## W1 implementation checkpoint

The six-view workspace shell landed in `e84949f6558c044246c6a79fd9a3c38a575ac1e3`. Readiness and context guards landed in `1a67dec9e1fed20d5c159dc38be8dafc190ed3bd`. The successor adds an explicit eligible-model check and executable markup contract.

Evidence: 331 assertions passed in the JavaScript fixture runner against the proposed source/test bodies, including navigation, filter/search, scope reset, consultation readiness, invalid model denial, prior lifecycle regressions and static markup binding. The markup contains 77 unique IDs; all prior 48 controls remain represented. No inference call is made by local navigation. This is not a native Node full-suite or real browser result.

## Release gate ledger

| Gate | Evidence required | Disposition |
|---|---|---|
| Workspace feature baseline | Source and bounded regression evidence | Implemented, not release-qualified |
| Native suite | Clean checkout at exact SHA, Node >=22.13, `npm run check`, full output and exit code | Open |
| Local HTTP and browser | Actual server, desktop and narrow viewport, keyboard navigation, workspace switching, charts, revision/decision controls, archive, recovery, progress and failed stream | Open |
| Recovery | Full checkout backup/restore and isolated synthetic deletion, no real business data | Open |
| Inference | Explicitly authorized free-model run with fictional business inputs, actual model and cost receipts, malformed/truncated and unavailable-provider paths | Open |
| Decision quality | Independent review across all nine officers, disconfirming evidence and uncertainty, direct/council/CEO modes | Open |
| Security and privacy | Loopback/origin, scope, provider disclosure, paid opt-in, local file permissions and data lifecycle limitations | Open for release acceptance |
| Principal release decision | Reviewed evidence and explicit release approval | Open |

## Reproducible sequence

1. Record the exact main SHA and Node/browser/OS versions. Run `npm run check` from the complete checkout; retain unedited output. Stop on failure.
2. Start `npm start` with a temporary `C_SUITE_DB_PATH` and no real business information. Verify startup, no-key readiness, every view, wide/narrow layout, focus and keyboard operation. Exercise saved workspace isolation, archive, deletion and recovery using disposable organizations only. Test actual HTTP phase stream and disconnected responses with controlled provider fixtures before live calls.
3. Configure a locally held API key only for an authorized live trial. Keep paid inference disabled. Use fictional inputs; record model IDs, actual usage, output and limitations. Assess every officer and bounded multi-officer flow using independent review.
4. Resolve failures, repeat affected gates, record exact evidence and ask the principal for release disposition. Conference Mode and optional voice/3D are not prerequisites for W1.

No GitHub Actions, no automatic release, no fabricated browser or provider results. No percentages imply readiness.

## Provider boundary remediation

The release review identified numeric-coercion and truncation defects. Successor source introduces strict price parsing, concrete model identity and terminal completion validation, free-mode receipt checking and a single adaptive artifact envelope. The dedicated `tests/provider-boundary.test.mjs` exercises these cases using synthetic provider responses; live acceptance remains open.

Provider boundary native result at `fb91207f29247c06b043c6678451c09e62954de4`: 2/2 exact-source Node 22.16 provider-boundary tests with synthetic HTTP responses, no live calls. Source follow-on adds per-officer OpenAI/Anthropic/OpenRouter routing and skill-evidence/context-primer options. These new paths require native and live acceptance; the original gate ledger remains open.

The initial 299-assertion combined fixture run at `3d9b4bd006cb23b218bdb7d173d436c6b44539d0` passed across 23 scenarios: meeting and routing, skill intake/primer, browser and direct API request/response shape. This exercised exact source with synthetic provider, library and DOM dependencies. Successor tests cover adaptive evidence carry-forward, CEO inheritance, missing specialist and UI per-officer routing consent. No live API calls or complete native checkout result.

Successor `1ecdc57afec2cd3d04c323195dace9d7f2592e40`: 285/285 assertions passed across 22 meeting-runtime and browser DOM fixture scenarios, including adaptive required-input preservation, CEO synthesis withholding when a specialist is missing or blocked, direct-provider assignment consent and existing workspace regressions. The earlier 17 skill/primer and 25 adapter/assignment assertions passed at `3d9b4bd` and are unchanged in their module/test bodies; the successor is not a full native run. Required input requests are current-turn advisory contracts, not automatic retrieval or verified cross-turn obligation resolution. The mixed-route test uses synthetic provider/model metadata; it is not evidence of actual paid provider execution. Actual API accounts, provider-model compatibility, live quality, measured token savings, complete native and browser acceptance remain open.

## Skill-aware Context Broker

Implementation `3a8a79ef4dba6d6526ef94883a4ea678e9487c2b`: 14/14 broker unit fixture assertions and 291/291 meeting/runtime and DOM fixture assertions passed. The optional local broker preserves shared records, adds bounded task-specific candidates, performs one evidence-driven follow-up only within the six-call ceiling, and persists the conservative union of source revisions. No external retrieval, evidence verification, or provider switching. Additional successor cases exercise call-budget reservation, failed lookup/provider continuation, and source packet limits. Complete native suite, actual HTTP/browser, persisted lineage journey and live-model quality remain open.

Successor `14fd92fdaf8dd43bb931719ecad70245e94656e8`: 340/340 assertions passed across 28 scenarios (316 meeting/DOM fixture assertions and 24 broker unit fixture assertions). Exact source evaluated in a JavaScript fixture runner using synthetic provider, library, DOM and local lookup dependencies. Tested assignment isolation with shared baseline, six-call ceiling reservation for four delegates and CEO synthesis, denied source packets, distinct-source budget, and retention of provisional answers on failed lookup or provider follow-up. The additional-call allowance counts a reserved review attempt, not guaranteed provider execution. No real organizational records were accessed. Persistent source union is implemented but not qualified in a native SQLite/HTTP journey. Required gaps remain unconfirmed, and no automatic resolution or token savings is claimed.
