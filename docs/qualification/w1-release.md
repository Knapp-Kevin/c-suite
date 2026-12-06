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

## Evidence register and selected reassessment

Implementation `fce40a34707c835c5d47cbb64da3d45944573c69`; authoritative reassessment `1c7dff63c2a0fe06bb4c702d288faa9ffd91450a`; successor `08bbb282a132f8d408b9631420df2a8d9ba0c615`. Schema v5 adds two organization-scoped tables, atomic request capture from final saved responses, revision-checked principal dispositions and current-support checks. Explicit selected reassessment loads the current record and mandatory accepted supporting documents before ranked candidates, within the initial packet budget; required unresolved selections withhold decision drafts. The saved turn binds selected requirement revision, and dependent draft approval rechecks that revision and status. Prior approvals remain historical.

Qualification at the successor: 157/157 meeting-runtime fixture assertions across 16 scenarios; 175/175 browser DOM fixture assertions across 11 scenarios. Actual source exercised with synthetic library/provider/DOM dependencies. Static markup check: unique IDs, all 76 distinct literal control references present. Node v22.16.0 native SQLite 3/3 temporary-database scenarios passed with copied schema DDL and exact recovery/lifecycle modules, verified using git blob SHA-1 `d338085e450b4fa77ee68b794441cafdc84d1721` (recovery), `edace594d5bd14097194c8d3ab30c0770b075d86` (lifecycle). Cases: v4 backup/restore and v5 schema migration preserve two historical meetings; foreign-key and disposition constraint denial, digest change, transaction rollback and scoped deletion preserve the other organization; v5 backup and restoration retain both new tables and deny overwrite. The native harness is not a full WorkspaceStore execution; new repository store tests are authored, not claimed executed natively. No real records or provider calls. Full native checkout, HTTP/store reassessment journey, actual browser and independent live decision quality remain open.

Scope decisions: no historical backfill of v4 receipts; each request occurrence remains distinct; no automatic closure from matching evidence; acceptance requires a rationale and active principal-supplied document revisions. The initial inventory ceiling is 5,000 requirements per workspace and acceptance allows up to four documents in the API (one in current UI). Large-register pagination/performance remain unqualified. Reassessment gates apply to explicitly selected requirements; no claim of automatic linkage or gating of all future unrelated decisions. No Actions used.

Context evaluation harness implemented; live trial and independent review remain NOT_RUN. See [context evaluation](context-evaluation.md).

Initial context harness source `2c87e048f042be1efd3648198276900f104312df`: 20/20 harness fixture assertions across three scenarios plus ten corpus-level assertions; actual meeting runtime source executed against synthetic library/provider dependencies across all 48 configured trials and 75 synthetic calls. No live provider or independent reviewer. Successor adds an absolute quality floor and rejection-accounting cases to prevent weak-baseline promotion. No native complete checkout result.

Successor `cd8cf0a80673ac12f93b085d6f39d3c6d68d3e79`: 30/30 evaluation harness fixture assertions across five scenarios passed (synthetic runtime, clock and crypto dependencies; exact harness source and test bodies). Added absolute quality floors, weak-baseline rejection, reviewer mismatch, hard-stop denial, unknown token and rejected model/cost accounting. Previous actual-runtime synthetic 48-trial/75-call corpus run remains distinct. Live trials, independent reviews and measured savings remain NOT_RUN. No Actions or live inference.

Durable per-officer inference profile implemented with explicit browser-local save, restore, catalog revalidation, and forget controls. Only route identity is persisted; paid opt-in, provider sharing consent and credentials are excluded. Restored routes fail closed until checked, and malformed profiles require explicit resolution. Browser profile persistence is origin-specific and outside workspace backups; actual browser restart acceptance remains open.

Browser inference profile at `1368f2eaf3886505724b25c07dacd6340b411298`: 193/193 DOM fixture assertions across 12 scenarios (18 new profile assertions), 80 distinct literal control references present. Save/readback, restore without authorization, revalidation, unavailable model denial and malformed profile forget exercised with synthetic localStorage/API/DOM. Actual browser restart remains NOT_RUN. README UPLIFT uses pinned Repository README Architect Gold profile; source delivery is distinct from Gold acceptance. See [README qualification](../readme-qualification.md).

Native workspace v6 qualification: 18/18 native storage/recovery/HTTP tests; 396/396 browser DOM fixture assertions. See [workspace storage qualification](workspace-storage.md) for exact blobs and substituted dependencies. Scoped ADR-006 acceptance supported; complete-checkout, real browser, live model and release gates remain open.

Saved submission replay: 22/22 native targeted tests and 416/416 DOM fixture assertions passed. See [meeting events](meeting-events.md). Full successful/cancelled streaming transport, actual app browser and provider abort remain #6/#11/#18 gates.

Additional native transport scenario passed (actual server/adapter, synthetic library and orchestration). Three original synthetic provider dispatches, two aborted, one committed; no duplicate dispatch through recovery. Chromium navigation blocked by administrator policy. See [meeting event qualification](meeting-events.md). #6 remains open.

ADR-002 strict incremental TypeScript foundation: TypeScript 5.8.3, five actual runtime modules checked, five expected invalid consumer diagnostics, executable AST parity across all changed runtime modules and 28/28 targeted native regression tests. See [qualification](typescript-foundation.md). No emitted runtime or production dependencies. Complete checkout/browser/live gates remain open.

Provider boundary hardening: 37/37 native targeted tests (actual adapters, synthetic fetch and transport dependencies). Redirect denial, strict request authorization, malformed content, timeout/cancellation and a single-call fictional smoke runner. Live smoke NOT_RUN (no local provider credential); #11 remains open. See [inference provider qualification](inference-providers.md).

## Decision draft revision increment

Principal-authored decision draft revisions share the existing immutable content history table. Approval and rejection remain separate events, and the current content revision is distinguished from the disposition revision. Original officer attribution and source/context pins are retained; edited content is unverified. Stale decisions cannot be edited into eligibility; approved/rejected/superseded decisions are read-only. Exact revision checks reject detached UI actions. Source/body HTML remains literal text. Native Node 22.16.0 targeted bundle: 38/38 tests, including the new decision revision test with actual WorkspaceStore/SQLite; prior HTTP tests use synthetic library/meeting dependencies. Tested source blobs store `c295707d985e3bf3cbd4d03bb62d4d1c619d94f3`, server `02623ff231e520dc06453affcf27633ed6f35f71`, storage test `22a4d206219b099656a797d103923f6e31b6249a`. DOM fixture assertions 435/435 across 18 scenarios. Focus and narrow-width style rules added but actual keyboard and responsive browser acceptance NOT_RUN. #7 remains open pending actual browser qualification and #6 dependency. No live inference, Actions or production dependencies.

Unsaved document/decision revision resilience: session-only editor text keyed by organization, artifact and base revision survives filtering and record rerender. Unsaved text is exported separately, never represented as saved/approved content. A decision with unsaved text cannot be approved/rejected until saved or explicitly discarded. Failed saves preserve input; successful saves remove the pending revision. Workspace clear/switch clears unsaved text after existing confirmation; no localStorage or cloud persistence. Stale pending edits remain available for export, not silently rebased. 454/454 exact UI-source DOM fixture assertions across 19 scenarios, including new edit lifecycle checks. Actual browser rendering and keyboard tests remain NOT_RUN.

## Consolidated local acceptance runner

`npm run qualify:w1` now runs the native, syntax, initial type and optional actual browser gates from a clean checkout and records SHA-bound receipts and raw logs. Three runner tests passed; targeted native bundle 41/41. CLI fixture verified fail/blocked status, log digest readback and dirty-checkout denial. Browser script compiled and started a disposable native server; navigation BLOCKED by administrator policy (exit 77); no browser journey pass. Full-checkout execution, live provider, independent quality, privacy and principal acceptance remain open. See [offline runner](offline-runner.md).

Whole-skill qualification increment: 12/12 package pins and 92/92 manifest files matched; 52/52 role bindings resolve exact runtime versions. Native evolution comparator 9/9 tests passed; independent observed skill behavior, paired trials and README Gold gates remain open. See [skill package evidence](skill-packages.md).

## Non-browser privacy qualification (#18)

Native Linux Node 22.16.0 with umask 022: direct SQLite creation in an existing 0755 directory yielded a 0644 database. The new path preflight exclusively creates new files with mode 0600 before opening SQLite. The existing WorkspaceStore constructor routes disk paths through this helper; in-memory storage is unchanged. Existing owner-owned files in a private immediate directory remain usable without chmod; unsafe existing database/sidecar modes in a nonprivate directory, nonowner or group/other-writable immediate directories, final-component symlinks and multiple hardlinks are rejected. Requires a trusted ancestor directory tree; no protection against same-account or privileged processes, hostile directory races or independent ACL configuration is claimed. Windows ACL acceptance remains open. No existing workspace was accessed or modified.

Native isolated SQLite/helper tests: 6/6 passed, no skips. Verified new mode 0600, actual save/reopen, legacy mode preservation, readable database/sidecar rejection, unsafe directory rejection, symlink/hardlink denial and actual rollback journal privacy. Exact tested blobs: helper `faa36c496dbc39cef3ad9c8dff9af277434b55ae`, test `c60f36d9fc69dbc3d93151750777bdf6380393ed`. WorkspaceStore integration source-reviewed; actual full-store regression and server acceptance remain unexecuted. No browser, live inference or Actions. The release privacy gate remains open for actual platform permissions, provider terms and full-checkout evidence.
