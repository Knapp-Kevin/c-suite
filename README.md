# C-Suite

![C-Suite: nine executive seats around a conference table for strategic business guidance](docs/assets/boardroom-banner.svg)

[![Node.js](https://img.shields.io/badge/Node.js-22.13%2B-35465a)](https://github.com/Knapp-Kevin/c-suite/blob/main/package.json) [![Status](https://img.shields.io/badge/status-source%20candidate-d2ae74)](https://github.com/Knapp-Kevin/c-suite/issues/1) [![Mode](https://img.shields.io/badge/mode-advisory%20only-35465a)](https://github.com/Knapp-Kevin/c-suite/issues/2)

Should you launch a new product if you have one engineer and six months of cash? A sales forecast alone cannot answer that question.

**C-Suite is a local workspace for business decisions.** Ask one of nine fictional AI executives for advice, invite a council, or let the CEO choose specialists and summarize their replies. Compare their assumptions, review the evidence and decide what to do. Only you can approve a decision.

You can save company context and documents without an API key. A consultation sends relevant context to the providers you select. Start with fictional data.

**Start here:** [Run the source checkout](#run-the-source-checkout) or [try the workspace without inference](#try-the-workspace-without-inference).

**Status:** Executive Workspace, still-portrait Conference Mode and an interactive 3D Boardroom are available in the browser source candidate. These views share the meeting and artifacts; changing views does not initiate extra model calls. The offline workspace and still conference tracking issues are closed. The 3D renderer is qualified in Windows Chromium and Edge, but native Tauri WebView2 and owner renderer/identity acceptance remain open. An unsigned Windows development build passed the [desktop lifecycle check](docs/qualification/delivery-ledger.md). Signed distribution remains open. Live inference and actual screen-reader acceptance are not established. Browser use does not require Tauri. See the [release qualification ledger](docs/qualification/w1-release.md) for observed evidence and remaining gates.

## Contents

- [Quick start](#quick-start)
- [Meet the board](#meet-the-board)
- [Executive workspace](#executive-workspace)
- [Inference connections](#inference-connections)
- [Context and evidence](#context-and-evidence)
- [Skills and continuous improvement](#skills-and-continuous-improvement)
- [Architecture and development](#architecture-and-development)
- [Verification and limitations](#verification-and-limitations)
- [Contributing](#contributing)

## Quick start

### Prerequisites

- Node.js 22.13 or later, including built-in SQLite. Targeted storage and provider tests have run on Node 22.16.
- Git access to this private repository.
- A cloud provider key or an authenticated local GG-CORE daemon for live consultations. No key is needed to inspect the local interface or run offline tests.

### Windows quick start (recommended)

For immediate use, no Rust build, `.env` editing, console credential entry, or voice service is required. With Node.js 22.13 or newer installed, extract the repository (or clone it) and double-click [Start-C-Suite.cmd](Start-C-Suite.cmd) (or run `node tools/start-api.mjs --app` from a terminal).

- **Automatic browser launch & isolation:** [Start-C-Suite.cmd](Start-C-Suite.cmd) starts the local server with zero console prompts, verifies authenticated readiness (`/api/ready`), and opens the boardroom in your default browser. Re-launching it opens the existing instance for that workspace; if port `4173` is held by another workspace or application, it starts cleanly on an available local port.
- **Offline mode:** To start without inference credentials, paid inference or browser speech, double-click [Start-C-Suite-Offline.cmd](Start-C-Suite-Offline.cmd) (or run `node tools/start-api.mjs --offline`).
- **Configure providers inside the app:** Open **Settings** -> **In-application provider credentials (session memory)**.
  - **OpenRouter (factory default):** Paste your `OPENROUTER_API_KEY` and click **Save key for session**. Automatic free routing (`openrouter/free`) is selected by default with paid inference **disabled** and all nine executives inheriting the global default.
  - **Claude (Anthropic) & OpenAI:** Select **Claude (Anthropic)** or **OpenAI**, paste your key (plus optional extra Claude model IDs or OpenAI local catalog JSON), and click **Save key for session**. Built-in Claude Haiku, Sonnet, and Opus defaults are ready automatically. To use paid models, check **Allow paid models in this session** and **Allow paid inference**.
  - **Global default & per-executive overrides:** Change **Global default provider** / **Default global model**, or customize individual executives under **Officer inference assignments** (`Assign to executive` / `Assign to all executives` / `Use default`). Unavailable explicit assignments **fail closed** rather than silently substituting another provider or paid model. Click **Reset to default** to restore `openrouter/free`, disable paid inference, and clear saved overrides.
  - **Credential safety:** Session keys live strictly in local server memory and are cleared when C-Suite closes. They are never written to browser storage, SQLite, logs, exports, or Git. Keep the workspace directory if you save workspaces, and back up `local/workspace.sqlite` using `node tools/workspace-recovery.mjs` before upgrading.

### Run the source checkout

On Windows, macOS or Linux, run these commands in a terminal with Git and Node.js installed. If you already have the checkout, run only the last command from its root.

```sh
git clone https://github.com/Knapp-Kevin/c-suite.git
cd c-suite
node tools/start-api.mjs --app
```

No dependency installation is required. The launcher opens **Consult** in your browser. If it does not open automatically, use the address printed in the terminal. The default port is 4173. Keep the server running while you work.

You should see Consult, Briefing, Records, Documents, Workspace and Settings. Without an API key, you can still save a workspace. Use the launcher above for in-app credentials. The developer command `npm start` runs the server directly and does not enable session key entry by default.

### Try the workspace without inference

1. Open **Workspace**. Set **Company name** to `Example Company` and **Current context** to `Fictional onboarding exercise`. Choose **Create saved workspace**.
2. Open **Documents** and expand **Paste text instead**. Enter `Example operating constraint` as the source title and `This fictional company has one engineer.` as the source text. Choose **Add knowledge source**.
3. Return to **Workspace**. Choose **List saved workspaces**, select Example Company and choose **Open selected workspace**. Reopen **Documents** and confirm the source is still present.

**Expected result:** Your saved organization context and source survive reopening. Consult remains available for navigation, with **Send** disabled until inference is configured. This exercise uses local storage and makes no model calls. Documents and decisions appear after a consultation produces them; an empty Records view is expected here.

**Want to test a consultation without a provider account?** With Python 3.9+, Playwright and Chromium installed, run `python -B tools/qualify-synthetic.py` from the repository root. Expect `1280 900 PASS` and `390 844 PASS` for cancellation, document creation and recovery. To verify the no-key walkthrough across a cold restart, then check provider routing and restart behavior with local mocks, run `python -B tools/qualify-first-use.py --out local/first-use-check`. It uses `Start-C-Suite.cmd` on Windows and `node tools/start-api.mjs --app` elsewhere. Look for `"status": "PASS"` in `first-use-receipt.json`. Neither check requires a live provider. See the [synthetic browser guide](docs/qualification/offline-runner.md#synthetic-consultation-browser-gate).

### Consult your first executive

1. Use the Windows launcher or the [source checkout](#run-the-source-checkout). In **Workspace**, enter a fictional business name and context and choose **Start unsaved session** or **Create saved workspace**.
2. In **Settings**, choose OpenRouter, enter your API key and select **Save key for session**. Confirm that `openrouter/free` is active and paid inference is off.
3. Open **Consult**, choose an executive (for example Alex Mercer or Daniel Reed), and enter a question like this one:

   > We operate a small business-to-business software company with one engineer and limited sales capacity. Should we narrow our first offer or expand our product line? Identify what evidence would change your recommendation.

4. Check which providers will receive the context. If a provider other than OpenRouter is involved in this conversation, review the sharing request and give consent for this turn only if you agree. Choose **Send**.

**Expected result:** An executive response with model and execution receipts, uncertainties and recommendations. A consultation may fail if the provider is unavailable or the model cannot fit the harness. No recommended action is executed automatically. See [provider setup and operating instructions](docs/workspace-guide.md#inference-connections) for OpenAI and Anthropic connections and mixed-provider assignments.

## Meet the board

The names and portraits are fictional AI-generated executive identities, not claims of real credentials or corporate appointments.

| Officer | Advisory remit |
| --- | --- |
| [Alex Mercer](agents/alex/manifest.json) | CEO strategy, portfolio decisions and executive coordination |
| [Marcus Vale](agents/marcus/manifest.json) | Revenue, buyer qualification and commercial offers |
| [Elena Brooks](agents/elena/manifest.json) | Marketing, brand, positioning and evidence-grounded messaging |
| [Priya Shah](agents/priya/manifest.json) | Growth, experiments and research methods |
| [Nadia Chen](agents/nadia/manifest.json) | Product direction, customer outcomes and tradeoffs |
| [Adrian Cross](agents/adrian/manifest.json) | Technology, architecture and delivery risk |
| [Morgan Ellis](agents/morgan/manifest.json) | Operations, dependencies and operating capacity |
| [Daniel Reed](agents/daniel/manifest.json) | Financial planning, financial evidence and capital allocation |
| [Samira Holt](agents/samira/manifest.json) | Risk, controls, assurance and constructive challenge |

## Executive workspace

| View | What you can do |
| --- | --- |
| Consult | Direct, selected-council or CEO-led consultation, with observable execution phases |
| Briefing | Read what the executives have produced: decisions awaiting you, evidence still needed, latest work products and follow-ups |
| Records | Review documents, decision drafts and six chart types, and the saved meeting archive; filter by type, status or author |
| Documents | Upload or revoke organization-scoped documents and track outstanding evidence requirements |
| Workspace | Manage saved or transient workspaces, context and controlled data deletion |
| Settings | Choose inference models, assign providers to executives, set up local voice and select methods |

Supported chart templates are line, bar, scatter, pie/donut, stacked bar and waterfall. Values are validated and rendered deterministically, with numerical tables. Saved documents retain revisions. Principal-approved decisions can be explicitly superseded by a separately approved replacement.

There are no data-entry worksheets: organizational records come from consultation. Ask the executives in Consult; their documents, decision drafts, charts and evidence requests appear in Briefing and Records.

Saved workspaces use local SQLite, with backup and restore to a new database file. The default path is `local/workspace.sqlite`. Unsaved sessions remain transient. See [workspace operations and recovery](docs/workspace-guide.md#saved-workspaces-and-decision-register).

## Inference connections

Choose GG-CORE for local generation, OpenRouter, the OpenAI Responses API or Claude through the Anthropic Messages API. Each executive can have an independent provider and exact model assignment. Alex's route handles CEO planning and synthesis; delegated specialists use their own routes. Unassigned officers use the global default. An unavailable explicit route does not silently switch providers.

Save assignments explicitly in Settings to retain them in this browser. Restored assignments must pass a fresh catalog check. Credentials, paid-inference authorization and provider-sharing consent are never saved in the browser profile.

Free-only OpenRouter is the default. Direct APIs require server-side paid enablement, meeting-level paid opt-in, an exact local model allowlist and explicit consent to share consultation context. Direct API charges are separate from ChatGPT or Claude subscriptions. See the [connection guide](docs/workspace-guide.md#inference-connections) for configuration details.

### GG-CORE local inference

1. Start [GG-CORE](https://github.com/MythologIQ-Labs-LLC/GG-CORE) with a loaded ChatML-compatible text model and a private `CORE_AUTH_TOKEN`. Windows uses the local named pipe `\\.\pipe\GG-CORE`. On Unix set `GG_CORE_SOCKET_PATH` in both processes for a custom socket. Use an owner-only socket in a private directory.
2. Open C-Suite with the normal browser launcher. In Settings choose **GG-CORE (local)** under session credentials. In a desktop build with this integration, use **GG-CORE local session**. The token stays in the local server process and is excluded from the desktop keyring and inference profile. Enter the daemon token and the smallest of the model context, `GG_CORE_N_CTX`, `GG_CORE_MAX_CONTEXT` and `GG_CORE_MAX_CONTEXT_TOKENS`. Save for the session. The catalog does not advertise context size. A larger number here cannot resize the daemon.
3. Set the global provider to GG-CORE, choose the exact model and click **Test local generation**. This sends a fixed prompt and reports whether the model returned READY. It does not send workspace content. Only ready models advertising text generation appear.
4. Review officer overrides before submitting. To keep every turn local assign the local model to all executives, including Alex. Confirm context sharing for the turn. Paid access can remain disabled. An unavailable local route fails without cloud substitution.

The V1 adapter sends a single non-streaming ChatML prompt per call over authenticated IPC. The runtime must support that prompt format. The generation deadline is 120 seconds. For source startup with `npm start`, supply `CORE_AUTH_TOKEN` and `C_SUITE_GG_CORE_CONTEXT` through the server environment. A saved profile stores routes only. The offline launcher disables inference.

For local smoke tests and blinded direct and council trials, follow the [GG-CORE qualification instructions](docs/qualification/context-evaluation.md#local-gg-core-qualification). The evaluation CLI uses its own session and never falls back to a cloud model during a local run.

**Capacity matters.** GG-CORE's small default context can handle the test but cannot fit full executive instructions. C-Suite checks a conservative UTF-8 byte bound with output and overhead before each call. Use the reported requirement to assess the model and daemon. C-Suite never silently truncates skills or history. The check can reject prompts that would fit under a model-specific tokenizer.

To use separate local models, open **Officer inference assignments**, choose an executive, select GG-CORE, load the catalog, then assign an exact model. Save the profile explicitly. After a restart re-enter the token and validate the assignments. A model missing from the refreshed catalog blocks its assigned officer. Pick a replacement or explicitly clear that override.

#### C-Suite integration checks

With Playwright and Chromium installed, run `node --test tests/gg-browser.mjs` from the repository root. Set `CHROMIUM_PATH` for a custom browser executable. The test uses a temporary workspace, the C-Suite server, a simulated in-memory daemon and a simulated desktop bridge. It covers desktop and mobile browser layouts, local model selection with paid inference off, a direct meeting, a model override for Nadia, profile reload, council synthesis, loss of the assigned model and token removal. It does not require a model or cloud key.

For native verification, use **Test local generation** with a running daemon first. Check that a direct answer and a council turn name the expected models in their receipts. A successful short probe alone does not establish capacity for an executive prompt.

#### Local context budgets

The daemon's V1 model list does not include verified tokenizer counts. Use the server environment variable `C_SUITE_GG_CORE_MODEL_LIMITS` for exact model ID limits, for example `{"local-model":65536,"large-model":131072}`. Each value can only lower the effective session and configured daemon ceilings. Unknown IDs use those ceilings. Duplicate IDs and invalid limits fail closed.

C-Suite measures the escaped ChatML prompt in UTF-8 bytes, reserves the requested output and adds a 2,048-unit margin. This is conservative budgeting, not a tokenizer measurement. Each officer and the final synthesis are checked separately. A small default daemon context remains insufficient.

Full instructions are delivered whenever they fit. Under pressure the local adapter can omit whole supplementary sections from known persona layouts, beginning with eligible bibliography inventories and then longer reference sections without matching heading terms. Heading overlap is a heuristic. The source persona, embedded core methods, selected skill packages, authority rules, evidence contracts, history and peer packet remain intact. Receipts distinguish the original persona digest from the delivered digest and record omitted section indexes. If the retained material cannot fit, the call is rejected.

Direct meetings continue to offer full, indexed, adaptive and explicit method choices. In Council, open **GG-CORE council methods** below the invitations to select a complete method for a specific local officer for one turn. The default is the full stack. Only narrow a method when it covers the assignment. Cloud routes are unchanged. A missing specialist blocks a decision draft even if synthesis succeeds.

Run `node --test tests/local-context.test.mjs` for deterministic delivery and evidence checks. The GG-CORE transport fixture in `tests/gg-core.test.mjs` additionally needs a host with local socket support. Fixtures test application behavior, not the judgment of a live model.

## Context and evidence

The goal is **minimum sufficient context, not minimum possible context**.

The shared business constraints and history remain intact. Each officer receives a role-specific assignment, selected complete skills and compact intake requirements. Optional lossless priming removes repeated text only when it saves encoded bytes. Optional local Context Broker mode can add relevant whole records and reserve one additional review attempt within the six-call meeting budget.

Missing evidence remains visible. Saved requirements retain the originating executive, skill, meeting, source revisions and principal dispositions. A selected reassessment includes current supporting documents; unresolved required evidence blocks dependent decision drafts. Matching a document is not verification, and accepting evidence for reassessment is not decision approval.

The [context evaluation protocol](docs/qualification/context-evaluation.md) compares full core, indexed, adaptive, primer and broker modes across ten fictional cases. A separate five-case ICM pilot compares full, exact persona-section delivery and whole-skill task selection without changing canonical personas or skill packages. Run `npm run eval:context -- plan-icm` to inspect this campaign offline. Projected context is not enabled by default; measured live token savings and independent decision-quality results remain pending.

## Skills and continuous improvement

The [skill registry](skills/registry.json) pins complete packages, versions, licenses, provenance and file hashes. [Officer stacks](agents/stacks.json) define core methods; the [crossover index](agents/crossover.json) exposes related methods without loading every package by default.

Choose the core stack, select a method explicitly, or use indexed/adaptive selection. Missing methods can trigger bounded expansion. Missing information triggers evidence requests instead. An officer cannot gain tools or authority from a skill.

Two improvement tracks remain separate: canonical improvements to the shared method, and allowed local presentation preferences. Neither bypasses evidence or authority safeguards. See [skill discovery and evolution](docs/skill-evolution.md) and the [trial comparison examples](docs/workspace-guide.md#skills-and-continuous-improvement).

## Architecture and development

```text
Principal / Executive Workspace
              |
      Meeting coordinator
        /           \
 Personas + skills   Context Broker + evidence register
        \           /
       Per-officer inference routing
        /       |        \
 OpenRouter   OpenAI   Anthropic
              |
        Advisory results
```

The local application keeps persona identity, methods, organization context, runtime assignments and principal authority separate. The server validates inference requests and stores saved meeting results and source lineage in SQLite. The browser renders validated artifacts without running generated code. [ADR-016](docs/adr/adr-016.md) retains the browser and adds a Rust/Tauri desktop shell sharing this frontend and backend. Stage 1 has a staged Node sidecar and scripted package lifecycle. The unsigned development build opened the workspace in WebView2 and passed same-build upgrade, crash recovery and uninstall checks. Windows Application Control blocked release compilation. Signed installation and actual keyring IPC still require qualification. Stage 2 backend migration and selective Prism capability evaluation are future, parity-gated work. Use the existing browser quick start; see the [desktop source and qualification notes](docs/qualification/desktop-tauri.md) and [current delivery sequence](docs/qualification/issue-sequence.md).

| Reference | Purpose |
| --- | --- |
| [Workspace operating guide](docs/workspace-guide.md) | Setup, consultation, artifacts, recovery and evidence lifecycle |
| [Architecture](docs/architecture.md) | Runtime boundaries, prompt assembly and storage |
| [Architecture decision records](docs/adr/README.md) | Staged delivery and technical decisions |
| [Release qualification ledger](docs/qualification/w1-release.md) | Verified checks and outstanding release gates |
| [Context evaluation](docs/qualification/context-evaluation.md) | Reproducible quality-first comparison |
| [README qualification](docs/readme-qualification.md) | Documentation provenance and acceptance |

## Verification and limitations

Run the offline source checks from the checkout:

```sh
npm run check
npm run eval:context -- plan
```

The first command checks browser JavaScript syntax and runs the native Node test suite. The second lists the fictional evaluation cases without live inference. The [W1 qualification receipt](docs/qualification/evidence/w1-browser/synthetic-receipt.json) records passing native, type and browser gates. Both browser journeys ran at 1280×900 and 390×844. The offline journey covered document revisions, principal approval, charts, isolation and archive export. The synthetic journey checked recovery twice without repeating the provider call. The [2026-12-17 full-tree receipt](docs/qualification/evidence/full-tree-qualification/receipt.json) recorded 252/252 native tests passing (including actual local HTTP startup, synthetic inference and original portrait checks), local README navigation and exact source integrity PASS. At that historical checkout TypeScript and browser gates were blocked by missing local dependencies; later Windows qualification reported all seven executable offline gates passing, including both actual viewport journeys (see the [delivery ledger](docs/qualification/delivery-ledger.md)). At the 2026-12-18 Windows increment, 296 Node tests passed with nine POSIX skips, and all seven executable offline W1 gates passed. The [renderer qualification](docs/qualification/renderer-admission.md) records a separate Edge browser run with 20.1 ms p95 frame interval, zero idle redraws and still-portrait fallback. Windows UI Automation exposed the boardroom controls; this is not an interactive Narrator/NVDA listening test or a native Tauri WebView2 run. README Gold remains HOLD; actual assistive-technology, live provider, decision-quality and principal release acceptance are not established. The current native executable and signed installation remain blocked. Earlier [native](docs/qualification/evidence/sequential-build/receipt.json) and [desktop](docs/qualification/workspace-keyboard.md) results remain available for comparison. Live inference, actual provider cancellation/charges, model-quality trials and production approval remain deferred until separately authorized, as recorded in the [build-stage amendment](docs/qualification/w1-release.md#owner-approved-build-stage-acceptance-amendment-2026-12-06).

The application is intended for one principal on local loopback, not a publicly exposed multi-tenant service. Local databases and exports contain plaintext business information. Cloud provider requests leave the machine; review terms and permissions before including confidential information. Provider retention, account billing and model availability require separate verification. Free-only restrictions are conservative, not a guarantee against every charge.

No autonomous actions, external tools, background work, recursive delegation, automatic decision approval or guaranteed provider cancellation. Interrupted saved streaming submissions support bounded read-only replay and committed-turn lookup; no automatic resend. No production release, signed standalone installer or deployed service is claimed.

## Contributing

Use the [implementation issue](https://github.com/Knapp-Kevin/c-suite/issues/1), [skill qualification issue](https://github.com/Knapp-Kevin/c-suite/issues/2) and [architecture tracking index](docs/adr/README.md) to propose focused changes with exact evidence and regression coverage. Preserve privacy, model-cost, source-integrity and principal-authority boundaries.

Development is on main under the owner's direct-write instruction. The [qualification workflow](.github/workflows/qualification.yml) remains in source; hosted Actions are not used for current delivery. Run the relevant checks locally.

The nine fictional portraits retain their recorded [source and content identities](agents/integrity.json). Imported skill licenses remain in their packages. No application-wide license has been declared. Repository maintenance skills, including the [README Architect package](skills/maintenance/registry.json), are not exposed as executive action tools.

### Developer type checks

The runtime remains dependency-free. For development, the initial strict TypeScript boundary checks five existing JavaScript modules and shared contracts with TypeScript 5.8.3. Install the pinned compiler locally with `npm install --no-save --package-lock=false typescript@5.8.3`, or set `C_SUITE_TSC_JS` to that installed compiler entrypoint. Run `npm run check:types` or `npm run check:all`. No JavaScript is emitted. See [type foundation qualification](docs/qualification/typescript-foundation.md).

### Consolidated offline qualification

From a clean checkout, run `npm run qualify:w1` to collect exact-commit native, type, README Architect mechanical and optional Chromium browser evidence. The README mechanical checks require Python 3.9+; actual reader first success and Gold acceptance are separate gates. See [offline qualification runner](docs/qualification/offline-runner.md) for optional Python/Playwright setup, receipt interpretation and remaining live/independent gates. The runner cannot approve a release or silently convert a blocked gate to a pass.

### Optional Sonic Rift local voice

Voice is optional; text is always the authoritative record.

1. One-time setup: Sonic Rift's Kokoro engine environment (`<sonic-rift>\engines\kokoro\.venv`, see [voice admission brief](docs/qualification/voice-admission-brief.md)) and the `hexgrad/Kokoro-82M` weights in your local Hugging Face cache.
2. Double-click [Start-Sonic-Rift-Voice.cmd](Start-Sonic-Rift-Voice.cmd). It serves Sonic Rift's local speech API on `http://127.0.0.1:8765` without its desktop UI, offline, with a random bearer token kept in `local\sonic-rift\api-token` (git-ignored). Set `SONIC_RIFT_HOME` if your checkout is not `C:\dev\mythologiq\sonic-rift\sr-main`.
3. Start C-Suite as usual; the launcher picks up that token. In **Settings → Local voice & Sonic Rift**, choose **Sonic Rift (local neural API)**, click **Connect & load voices**, apply the Kokoro defaults (or pick your own per executive), preview, and save the voice profile.
4. In **Consult**, expand **Optional local voice**, load voices, tick the session consent box and enable. Replies are read one at a time; **Stop**, **Mute** and **Disable** take effect immediately, and stopping also stops synthesis on the GPU.

For keyboard-controlled playback, check **Read replies only when I press Play** before enabling voice. Wait for your screen reader to finish, then use **Play latest replies** with Enter or Space. Focus moves to **Stop**. Mute, leaving Consult, disabling voice or submitting a new question discards unplayed replies. The transcript stays available. Choosing **Disabled (text only)** in Settings also clears the loaded assignments in Consult. Save the voice profile to keep the provider choice across restarts.

The synthetic browser check exercises manual council playback and text-only mode with simulated device voices. Audible coexistence with Narrator or NVDA and playback in the desktop WebView2 still require Windows testing.

Live qualification (`python -B tools/qualify-sonic-rift-live.py`, with the voice host running) exercises real synthesis and playback in Microsoft Edge; it is not a substitute for listening yourself.
