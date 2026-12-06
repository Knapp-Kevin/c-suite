# C-Suite

![Nine executive seats around a conference table for strategic business guidance](docs/assets/boardroom-banner.svg)

[![Node.js](https://img.shields.io/badge/Node.js-22%2B-35465a)](https://github.com/Knapp-Kevin/c-suite/blob/main/package.json) [![Status](https://img.shields.io/badge/status-source%20candidate-d2ae74)](https://github.com/Knapp-Kevin/c-suite/issues/1) [![Mode](https://img.shields.io/badge/mode-advisory%20only-35465a)](https://github.com/Knapp-Kevin/c-suite/issues/2)

Good business decisions need more than a single opinion. A founder or executive needs to understand how a choice affects strategy, customers, revenue, operations, technology, finance and risk before committing resources.

**C-Suite is a virtual conference room of AI executive advisors for strategic business guidance.** Each officer brings a portable professional identity, a distinct mandate and a stack of versioned skills. Consult one specialist directly or ask the CEO to coordinate a bounded discussion and synthesize the actual responses.

Our mission is to build the ultimate boardroom of agentic advisors for strategic business guidance, without transferring decision authority or operational control away from the principal.

The initial source candidate is organization-neutral. Supply your own business context and OpenRouter API key; the application does not include a particular company's business strategy or customer data.


**Architecture direction:** [staged workspace → conference → immersive boardroom, decision register and implementation issues](docs/adr/README.md). Target design only; see the current runtime evidence below.

## Contents

- [Quick start](#quick-start)
- [Meet the board](#meet-the-board)
- [How meetings work](#how-meetings-work)
- [Skills and continuous improvement](#skills-and-continuous-improvement)
- [Architecture](#architecture)
- [Verification and limitations](#verification-and-limitations)
- [Contributing](#contributing)

## Quick start

### Prerequisites

- Node.js 22.13 or later (built-in SQLite; Node 22.16 is the first locally exercised storage-test version in this development increment).
- Git access to this repository.
- An OpenRouter API key for live inference. No API key or external service is required for the automated offline tests.

Development is on main; the source candidate is not a qualified release.

```sh
git clone https://github.com/Knapp-Kevin/c-suite.git
cd c-suite
npm test
npm start
```

The server uses Node's standard library, so this source checkout does not require a dependency installation step. The expected first success is a local server and the nine-seat boardroom at [http://127.0.0.1:4173](http://127.0.0.1:4173). Without a key, the room should render but inference remains unavailable.

### Connect inference

1. Stop the local server.
2. Copy `.env.example` to `.env` and set your own `OPENROUTER_API_KEY`. The file is ignored by Git. Do not put the key in an organization prompt or commit it.
3. Keep `ALLOW_PAID_MODELS=0` for free-only mode. Paid inference requires both a server-side opt-in and a meeting-level selection.
4. Run `npm start` again. Open the local room, enter a fictional company name and context, and start an organization session.
5. Select a currently available eligible model with enough context and send a question to an officer.

Example question:

> We operate a small business-to-business software company. We have one engineer and limited sales capacity. Should we prioritize a narrower first offer or expand our product line? Identify what evidence would change your recommendation.

A successful live turn displays the selected officer's response, actual model identity when reported, and an inference receipt. It does not execute the recommended action.

OpenRouter is an external inference provider. Use a dedicated configuration with account-level tools, automatic plugins and prompt transformations disabled. The app requests free-only price restrictions by default and does not send action tools. Provider availability, account overrides, rate limits, actual retention and pricing require live verification. Do not submit confidential data unless you have independently established appropriate terms and permissions.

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

## How meetings work

| Mode | Behavior | Maximum inference calls per submitted turn |
| --- | --- | ---: |
| Direct | Ask an officer; optionally route methods or adapt context once | 1 default; 2 indexed; 3 adaptive |
| Selected council | Invite up to four specialists, then receive Alex's synthesis | 5 |
| CEO-led consultation | Alex chooses up to four specialists, receives their actual first passes, then synthesizes | 6 |

Specialists receive distinct role instructions and separate first-pass requests. They do not see other specialists' new responses until the synthesis phase. This is separation of inference contexts, not independent factual validation. A shared inference provider can still produce correlated errors.

The meeting engine enforces a finite request limit. Missing or invalid responses remain visible; it does not invent peer replies. There is no heartbeat, background schedule, autonomous external action, recursive delegation or command execution. The principal owns all real-world commitments.

## Skills and continuous improvement

The [runtime skill registry](skills/registry.json) pins complete packages, versions, provenance, licenses and file hashes. [Officer stacks](agents/stacks.json) select the packages available to each executive. The loader checks complete file inventories before activation. Direct chat defaults to the full core stack; for narrow tasks, select a specific core or crossover method. The opt-in indexed selector can choose a sufficient method subset with one additional inference call. Adaptive context can then expand once if the officer identifies a necessary unloaded method; missing business evidence remains explicit. The [crossover index](agents/crossover.json) makes adjacent skills discoverable without loading their full content by default. Alex may explicitly select relevant methods for delegated assignments, but never silently drop skills to fit a context limit. Inference receipts identify the complete methods actually supplied. Scripts, examples and tests are retained in packages, but never executed by the chat harness.

Skill evolution has two distinct tracks:

- **Canonical:** improve the shared method against protected and quality criteria while holding the preference constant.
- **Preference:** improve the fit of an allowed presentation choice while holding the canonical package, evidence and authority constant.

Current-session preferences are schema-bound and never overwrite the canonical skill. They are not durably saved. Paired observations can be assessed offline using the [trial comparison helper](tools/compare-trial.mjs):

```sh
node tools/compare-trial.mjs examples/trials/canonical.not-run.json
node tools/compare-trial.mjs examples/trials/preference.not-run.json
```

These example records must report `NOT_RUN`, not manufactured improvements. See [skill discovery and evolution](docs/skill-evolution.md) for the package intake, comparison and promotion contracts.

## Architecture

```text
Principal and organization context
             |
       Boardroom UI
             |
   bounded meeting coordinator
      /         |         \
 persona    skill stack    preferences
             |
      inference adapter
             |
          OpenRouter
```

The [architecture guide](docs/architecture.md) explains prompt assembly, organization boundaries, model policy and failure handling. Repository-specific maintenance skills, including the complete README Architect package, live in [skills/maintenance](skills/maintenance/registry.json) and are not exposed as officer action tools.

## Verification and limitations

Run the source qualification locally:

```sh
npm run check
```

The [qualification workflow](.github/workflows/qualification.yml) covers the source regression suite and local README link checks. These checks exercise simulated inference and local HTTP behavior; they do not authenticate the correctness of business recommendations.

This is a candidate, not a production release. Live OpenRouter inference, rendered UI acceptance, model-specific advisory competency, persistent private preference storage, multi-user authorization, deployment and independent reader acceptance are separate qualification gates. The current local server is intended for a single principal on loopback, not a publicly exposed multi-tenant service.

The original portraits are preserved; their source and content hashes are recorded in [the agent integrity manifest](agents/integrity.json). Imported skill licenses remain in their packages. A license for the application as a whole has not been declared.

## Contributing

Use the [boardroom implementation issue](https://github.com/Knapp-Kevin/c-suite/issues/1) and [skill qualification issue](https://github.com/Knapp-Kevin/c-suite/issues/2) as the initial delivery and refinement registers. Propose focused changes with exact evidence and regression coverage. Preserve the privacy, advisory-only, model-cost and authority boundaries. See [README qualification](docs/readme-qualification.md) for documentation evidence and outstanding acceptance gates.

### Workspace artifact slice

Enable **Request structured artifacts** when asking an officer for a document, decision draft or line/bar chart. Text-only model output is validated and rendered using fixed templates with exact data tables; no image generation or remote chart code. Generated artifacts start as unapproved drafts with unverified evidence labels and are included in transcript export. They remain session-only unless a saved workspace has been explicitly selected. The local decision register and its principal-only transitions are described below; other chart types and full qualification remain pending (#7–#9).

### Saved workspaces and decision register

Choose **Create saved workspace** explicitly, or open an existing workspace by its unique ID. In saved mode, generated drafts are stored in `local/workspace.sqlite`; an unsaved session remains available. Local workspace context can be updated explicitly; a stale revision is rejected. Approve or reject a saved decision draft using the principal confirmation controls. Approval records a decision, not real-world execution. Saved artifacts and decision events are available after reopening the workspace; transcript history and preferences remain session-only. Local single-principal use only, no remote access or multi-user authorization. The database is plaintext; protect it with local OS account permissions and disk encryption as appropriate. No cloud sync or automatic inclusion of stored documents in inference. Backup, deletion, document revision and retrieval remain pending (#7, #9). To use a different local file set `C_SUITE_DB_PATH` before launch.

See [workspace storage qualification](docs/qualification/workspace-storage.md) for exact native SQLite, HTTP boundary and browser fixture evidence and outstanding acceptance criteria.

### Organizational knowledge

In a saved workspace, add principal-supplied source text with a title. Enable **Include relevant saved knowledge in provider requests** to send a bounded task-matched selection of active sources and historical approved decisions to the configured provider. It is off by default and cleared on workspace switches/reset. Revocation excludes a source from future retrieval and blocks approval of dependent drafts. A changed organization context also blocks approval of old drafts; regenerate under the new context. Legacy drafts with unknown provenance cannot be approved. Knowledge is not independently verified, and retrieval may miss relevant records. No external sync, embeddings or source deletion.

Revoking a source clears the active conversation after confirmation and excludes dependent approved decisions from automatic retrieval; historical decisions remain visible in the register. Export any needed conversation before revocation. Previously exported or manually supplied text is not recalled.

### Document versions and decision supersession

Saved documents can be edited by the principal; prior versions remain available under **Edit or view versions**. Edits are labelled as principal-authored revisions, not new executive work or independently verified evidence. To replace a decision, approve a separate current recommendation and explicitly supersede the previous approved decision. Historical approvals are retained; superseded decisions are excluded from automatic retrieval. A replacement must not depend on the superseded record. Conversation is cleared on supersession.

Saved meetings now persist the conversation turn and its source lineage atomically with drafts. A stale browser cursor or revoked source prevents continuation; start a new meeting to recover. Historical turns are retained locally; the current UI starts a new meeting on reopen. The read-only archive lists the latest 100 saved meetings in the selected workspace and allows viewing their transcripts without injecting them into a new conversation. Unsaved meetings remain transient. Export failed-save drafts before resetting.

Saved meeting receipts can contain historical run-local preference information, but preferences are not automatically restored into new meetings. Treat the local database as private business data. The complete native suite and real browser/provider acceptance remain release gates.

### Analytical visualization expansion

The text-only artifact contract supports line, bar, numeric scatter and part-to-whole pie (donut) charts. Scatter has separate axis units; pie accepts up to twelve complete nonnegative parts with positive total. Exact input values remain in accessible data tables, and displayed shares are calculated deterministically and rounded for display only. No additional model calls, chart library, image generation or remote chart specification. Stacked bar charts and integer waterfall charts are also supported. Waterfall accepts opening balance and signed changes in whole units (use cents for currency), and calculates the closing balance.

### Observable meeting progress

The browser negotiates an optional newline-delimited JSON phase stream with the local server. Officer/phase events report actual calls, returned responses and failures; validated results arrive in the terminal event after the save attempt. The JSON batch path remains available for other clients. No automatic retry on a broken stream; inspect the archive before a new saved meeting. No token streaming, reconnect/resume or provider cancellation guarantee.

### Backup, restoration and workspace deletion

Use a trusted local shell, with the application stopped for recovery. Backup includes **all saved organizations** in the selected database, not unsaved sessions. Keep backup files outside the repository or under ignored `local/`; they contain plaintext business data.

```sh
node tools/workspace-recovery.mjs backup local/workspace.sqlite local/backup.sqlite
node tools/workspace-recovery.mjs restore local/backup.sqlite local/recovered.sqlite <SHA256-from-backup-output>
```

Both commands refuse existing destination files, verify schema v4 and SQLite integrity/foreign keys, and report SHA-256. Restore checks the supplied backup checksum before copying and validates the new database. Start the application with `C_SUITE_DB_PATH` pointing to the recovered file after inspection; the old file is not overwritten. Only restore trusted backups produced by this tool, not arbitrary third-party database files. No cloud sync or encryption is provided.

In a saved workspace, **Local data lifecycle → Review workspace deletion** displays the exact organization and row counts. Enter its full ID and confirm. The server rechecks the complete scoped snapshot in a transaction; changed data requires another preview. All related saved records are removed together, with no changes to other organizations. This is logical deletion from the active database, not forensic erasure of disk pages, backups, exported files, provider data, or other browser tabs. Export or back up any data needed before confirming.

Recovery refuses existing SQLite `-wal`, `-shm` or `-journal` files beside a restore source or new destination. Do not remove recovery sidecars from a live database; stop the application and choose a fresh output path.

### Executive Workspace navigation

The workspace opens on Organization setup and provides separate Consult, Artifacts, Knowledge, Meeting archive, Organization and Runtime settings views. Navigation is local and does not call inference, change the active meeting or switch organizations. Artifact filters operate on the current workspace records by type, status, title or officer, with visible counts and empty states; filters clear on organization changes. Saved and unsaved records are identified, and draft/approved decision counts remain distinct. Responsive source layout, keyboard-operable navigation and active selection semantics are implemented; real browser, screen-reader and visual acceptance remain release gates.

Consultation includes explicit readiness diagnostics and shortcuts to organization setup, runtime settings, saved archive recovery and artifacts. Edited but unapplied organization context disables sending. Unsent questions and unfinished source inputs are included in workspace-switch confirmation.

See [Executive Workspace release qualification](docs/qualification/w1-release.md) for the current gate ledger and reproducible qualification sequence. Implementation is not release approval.

### Provider acceptance boundary

The OpenRouter adapter rejects malformed decimal prices, nonterminal/truncated responses, tool calls, unexpected actual model IDs and missing, malformed or nonzero reported cost in free-only mode. The explicit `openrouter/free` router is permitted to return a concrete `:free` model ID; an unrecognized alias or non-free suffix fails closed. Paid-mode unknown usage remains unknown, not zero. Rejection does not undo any provider charge; inspect provider account activity for disputed or missing receipts. This is a conservative compatibility boundary, not a guarantee of no billing. No automatic retries.

### Per-executive inference connections

OpenRouter remains the default. Runtime settings supports assigning each executive an exact provider and model independently: OpenRouter, OpenAI Responses API, or Claude via Anthropic Messages API. CEO planning and synthesis use Alex's assignment; each specialist uses their own. Unassigned officers use the selected default OpenRouter model. An unavailable assigned route fails rather than switching providers. Assignments are currently session-local, separate from portable persona definitions. Direct APIs require `ALLOW_PAID_MODELS=1`, UI paid opt-in, and the relevant key in `.env`. Set `OPENAI_MODELS_JSON` or `ANTHROPIC_MODELS_JSON` to an array of exact model IDs, context lengths and current USD/token pricing, e.g. fictional schema `[{"id":"replace-with-exact-model-id","context_length":100000,"pricing":{"prompt":"0.000001","completion":"0.000005"}}]`. Configured rates are estimates, not verified charges. Direct models are checked against the provider's model endpoint. Direct APIs report token counts when available; monetary cost remains unknown. Explicitly authorize provider context sharing each turn involving direct providers; this includes prior conversation, selected knowledge and peer responses. No hidden fallback, provider credentials in browser or model tools. OpenAI `store:false` is not a zero-retention promise. API billing is separate from chat subscriptions. Review provider terms before sending business information. Live qualification pending.

### Skill intake and evidence requests

The consultation can request structured missing-evidence requirements. Each of the eleven pinned skill packages has a version/tree-bound compact intake card; full selected method text remains authoritative. The officer identifies specific needed information, why it matters, whether it is required/helpful and whether the principal or an authorized workspace source could supply it. Requests are advisory, not automatic data access. Required unresolved requests withhold newly proposed decision artifacts, including CEO synthesis when a specialist reports required gaps. Requests are retained in conversation text and receipts. The optional lossless primer deduplicates identical text by references only when the encoded payload plus decoding guide is smaller in UTF-8 bytes; it does not summarize, discard evidence or promise token savings. Both modes preserve the full-context comparison path. Automatic evidence retrieval/expansion and live decision-quality qualification are future increments.

### Skill-aware Context Broker

Optional broker mode requires a saved workspace, explicit knowledge sharing and structured evidence requests. The shared initial source packet is retained; specialist assignments may add whole matching local records, not arbitrary external data. Required workspace evidence requests can trigger one additional review call per turn only when new candidates exist and sufficient call budget remains for remaining specialists and CEO synthesis. The same assigned provider is used; no new destination. Limits: 12 distinct source revisions per turn, 8 per packet, 24,000 serialized record characters per packet, 2 additions per lookup, 8 lookups, and the existing six-call ceiling. Principal-only requests do not trigger retrieval. All attempted provider packet lineage is checked and persisted conservatively. Candidate matches do not establish evidence sufficiency: original required gaps remain pending review and decision drafts withheld. No automatic external retrieval, claim of token savings or persistent evidence resolution.

### Persistent evidence requirements

Saved consultation responses now record structured evidence requests in a workspace-scoped register with originating meeting, turn, officer, exact skill pin, context revision and source lineage. The Knowledge view exposes pending requests and immutable disposition history. Accept evidence for reassessment by selecting an active principal-supplied document and entering a rationale; dismiss with rationale, or reopen. Revoked support or changed context projects a closed request as review-required. Acceptance is not independent verification, does not approve old drafts, and does not automatically clear future requirements. Prepare reassessment fills an editable question without sending it and selects the corresponding current register record for explicit knowledge sharing. Earlier v4 meeting receipts remain in the archive and are not automatically backfilled. Schema v5 adds two tables, included in deletion and backup/restore; trusted schema-v4 backups remain recoverable and migrate at startup.

Selecting **Prepare reassessment** now links the exact register revision and originating officer to the next direct consultation. The server supplies the current record and accepted supporting documents before relevance-ranked candidates, with explicit knowledge/evidence sharing. Unresolved required selections withhold decision drafts; reopening or changing a selected requirement blocks approval of dependent saved drafts. Reassessment does not automatically dispose of requirements. Clear the selection to make an unrelated consultation.

### Context efficiency evaluation

Use `npm run eval:context -- plan` to inspect the fictional benchmark. Explicitly authorized local trials compare full, indexed, adaptive, primer and broker configurations while preserving quality-first blinded review. See [evaluation protocol](docs/qualification/context-evaluation.md). No live trial has been executed by this implementation increment.
