# Executive Workspace operating guide

This guide describes the current source candidate, not a qualified production release. See [quick start](../README.md#quick-start) and the [release qualification ledger](qualification/w1-release.md).

## Inference connections

### Local Claude and OpenRouter setup

**Option A — Interactive zero-disk-credential startup (recommended for local use):**

1. On Windows, double-click `Start-C-Suite.cmd` (or run `node tools/start-api.mjs` from any terminal).
2. Enter your OpenRouter key, your Anthropic Claude key, or both (press Enter to skip a provider). Keys are held in memory only and never written to disk.
3. For OpenRouter, press Enter for free-only models or enter explicit input/output USD per million token caps (for example `2 10`).
4. For Claude (Anthropic), press Enter to use the built-in Haiku/Sonnet/Opus 5.5 defaults (`claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5`), or enter comma-separated extra exact model IDs.
5. Open `http://127.0.0.1:4173` and go to **Runtime settings**. Check the provider status readout (`Not configured`, `Configured · unverified`, `Verified`, or `Verification failed`).
6. For Claude: enable **Allow paid inference**, select **Claude (Anthropic)**, click **Load provider models**, select Haiku, Sonnet, or Opus, and click **Assign to executive** or **Assign to all executives**. Before sending a consultation, confirm provider context-sharing consent in **Consult**.

**Option B — `.env` + `npm start`:**

Copy `.env.example` to `.env`, set `OPENROUTER_API_KEY` and/or `ANTHROPIC_API_KEY` (with `ALLOW_PAID_MODELS=1` and either `ANTHROPIC_MODEL_IDS` or `ANTHROPIC_MODELS_JSON` for Claude), then run `npm start`. Stop the server before editing `.env`, then restart with `npm start`. Never put credentials in prompts or commit them.

| Provider | Local key | Model selection |
| --- | --- | --- |
| OpenRouter | `OPENROUTER_API_KEY` | Eligible provider catalog; free-only by default |
| OpenAI | `OPENAI_API_KEY` | Exact IDs in `OPENAI_MODELS_JSON` |
| Claude (Anthropic) | `ANTHROPIC_API_KEY` | Exact IDs in `ANTHROPIC_MODELS_JSON` |

Direct APIs require `ALLOW_PAID_MODELS=1`, the relevant local key, UI paid opt-in and explicit provider context-sharing consent. Configure an array of exact model IDs, context lengths and current USD/token prices in the respective model JSON variable. Illustrative schema (replace all sample model metadata with verified provider values):

```json
[{"id":"replace-with-exact-model-id","context_length":100000,"pricing":{"prompt":"0.000001","completion":"0.000005"}}]
```

Configured prices are estimates, not verified charges. Direct models are checked against the provider's model endpoint. Direct APIs report token counts when available; monetary cost remains unknown. Account billing is separate from chat subscriptions.

In Runtime settings, select an officer and provider, load its model catalog and assign an exact model. Alex's assignment controls planning and synthesis; specialists use their own. Unassigned officers use the OpenRouter default. An unavailable explicit route fails rather than silently falling back.

Use **Save assignments in this browser** to persist only provider/model identities across reloads at the same browser origin. Use **Validate saved assignments** after reopening; stale or unavailable models remain blocked. Use **Forget saved assignments** to remove the saved profile and reset current routes. Assignments are not persona identity or organization context. Browser storage can be cleared or unavailable; it is not included in SQLite backups, and is not synchronized across devices or tabs. Paid opt-in and provider-sharing consent are not persisted.

Explicitly consent each turn involving direct providers or prior direct-provider history. Current organization context, prior conversation, selected knowledge and relevant peer responses may leave the machine. Keep account-level OpenRouter tools, automatic plugins and prompt transformations disabled. No browser-visible API keys or model action tools. OpenAI `store:false` is not a zero-retention promise. Provider availability, account overrides, rate limits, actual retention and charges require live verification. Do not submit confidential information without establishing appropriate terms and permissions.

## Provider acceptance boundary

The OpenRouter adapter rejects malformed decimal prices, nonterminal/truncated responses, tool calls, unexpected actual model IDs and missing, malformed or nonzero reported cost in free-only mode. The explicit `openrouter/free` router is permitted to return a concrete `:free` model ID; an unrecognized alias or non-free suffix fails closed. Paid-mode unknown usage remains unknown, not zero. Rejection does not undo any provider charge; inspect provider account activity for disputed or missing receipts. This is a conservative compatibility boundary, not a guarantee of no billing. No automatic retries.

## How meetings work

| Mode | Behavior | Calls per submitted turn |
| --- | --- | --- |
| Direct | Ask one officer, optionally select or expand skills | 1 core; 2 indexed; up to 3 adaptive |
| Selected council | Invite up to four specialists, then receive Alex's synthesis | Up to 5 base calls |
| CEO-led consultation | Alex chooses up to four specialists, receives their actual first passes and synthesizes | Up to 6 base calls |

Broker mode can reserve one extra evidence review when new candidates exist and there is space within the global six-call limit. No automatic retries or model substitutions. Specialists receive distinct role instructions and separate first-pass requests. They do not see other specialists' new responses until synthesis. Separate contexts do not independently corroborate facts; shared models may have correlated errors. Missing or invalid responses remain visible. If a specialist cannot respond, Alex can still summarize available advice and provide documents, but the workspace withholds Alex's decision drafts even when structured evidence requests are off. If only the follow-up fails, Alex receives the original response with a limitation. Review the incomplete evidence before requesting a fresh recommendation. There is no heartbeat, background schedule, autonomous external action, recursive delegation or command execution. The principal owns all real-world commitments.

## Executive Workspace navigation

The workspace opens on Organization setup and provides separate Consult, Artifacts, Knowledge, Meeting archive, Organization and Runtime settings views. Navigation is local and does not call inference, change the active meeting or switch organizations. Artifact filters operate on the current workspace records by type, status, title or officer, with visible counts and empty states; filters clear on organization changes. Saved and unsaved records are identified, and draft/approved decision counts remain distinct. Responsive source layout, keyboard-operable navigation and active selection semantics are implemented; real browser, screen-reader and visual acceptance remain release gates.

Consultation includes explicit readiness diagnostics and shortcuts to organization setup, runtime settings, saved archive recovery and artifacts. Edited but unapplied organization context disables sending. Unsent questions and unfinished source inputs are included in workspace-switch confirmation.

See [Executive Workspace release qualification](qualification/w1-release.md) for the current gate ledger and reproducible qualification sequence. Implementation is not release approval.

## Artifacts and charts

Enable **Request structured artifacts** to request documents, decision drafts and charts. Text-only proposals are validated and rendered with fixed templates, not generated graphics code. New artifacts are unapproved drafts with evidence labels. They are included in transcript export and remain transient unless a saved workspace is selected.

## Analytical visualization expansion

The text-only artifact contract supports line, bar, numeric scatter and part-to-whole pie (donut) charts. Scatter has separate axis units; pie accepts up to twelve complete nonnegative parts with positive total. Exact input values remain in accessible data tables, and displayed shares are calculated deterministically and rounded for display only. No additional model calls, chart library, image generation or remote chart specification. Stacked bar charts and integer waterfall charts are also supported. Waterfall accepts opening balance and signed changes in whole units (use cents for currency), and calculates the closing balance.

## Saved workspaces and decision register

Choose **Create saved workspace** explicitly, or open an existing workspace by its unique ID. Saved drafts, meeting turns, decision events, document versions and evidence requirements are stored in `local/workspace.sqlite`. Unsaved sessions remain available. Update organization context explicitly; a stale revision is rejected. Approve or reject a saved draft using principal confirmation controls. Approval records a decision, not execution.

The database is plaintext; protect it with local OS account permissions and disk encryption as appropriate. On POSIX, new database files are created with owner-only access (0600); the immediate directory must belong to the principal and not be group/other writable. Existing owner-owned files inside an owner-only directory remain usable without changing modes. Elsewhere, existing database files and sidecars must have owner-only access. Symlinks and multiply linked database files/sidecars are rejected. Use a trusted ancestor directory tree; the checks do not defend against another process under the same account, privileged users, hostile concurrent filesystem changes or unreviewed ACLs. If the path is rejected, stop the app and review ownership, directory and file permissions with your OS tools; the app never silently changes existing file modes. On Windows, configure and verify the local user ACL separately; POSIX mode checks do not certify Windows permissions. No remote access, multi-user authorization or cloud sync is provided. Stored documents are not automatically included in inference. To use a different local file set `C_SUITE_DB_PATH` before launch. See [workspace storage qualification](qualification/workspace-storage.md).

## Organizational knowledge

In a saved workspace, add principal-supplied source text with a title. Enable **Include relevant saved knowledge in provider requests** to send a bounded task-matched selection of active sources and historical approved decisions to the configured provider. It is off by default and cleared on workspace switches/reset. Revocation excludes a source from future retrieval and blocks approval of dependent drafts. A changed organization context also blocks approval of old drafts; regenerate under the new context. Legacy drafts with unknown provenance cannot be approved. Knowledge is not independently verified, and retrieval may miss relevant records. No external sync, embeddings or individual physical source erasure. Use **Source revision history** to inspect prior text or save a new principal-supplied revision. A revision preserves the source ID, archives the previous text and advances the revision; stale dependent drafts, meeting continuation and evidence dispositions are blocked or require review. Revision and revocation clear active conversation and consent after confirmation. Workspace deletion includes revision history. Transcript export is a current workspace snapshot, not a full history backup.

If you reopen an evidence request, decisions based on its earlier reassessment stay in the register for audit. The workspace excludes them and decisions that depend on them from new consultations. Affected meetings remain readable in the archive. Start a new meeting and request a fresh assessment after reviewing the evidence. Accepting the source again does not restore the old recommendation to retrieval.

Revoking a source clears the active conversation after confirmation and excludes dependent approved decisions from automatic retrieval; historical decisions remain visible in the register. Export any needed conversation before revocation. Previously exported or manually supplied text is not recalled.

## Document versions and decision supersession

### Decision follow-ups

Open **Follow-ups** in Consult or Artifacts to review saved decisions and unresolved evidence requests. Select a draft to set its review date. Select an approved decision to schedule one current commitment. Enter the action and due date, then choose **Record follow-up**. Dates use the device's local calendar. A due date becomes overdue on the next day. Reopen the list to refresh it. No background reminder runs.

Approval records a decision. It does not mark work complete. Use **Report completed** on an approved decision with a scheduled commitment and record the outcome. This records the principal's report without independent verification. Rescheduling and cancellation retain earlier entries. Editing or approving a draft ends its previous review schedule. Rejected and superseded decisions leave the active list. Their history remains in the decision audit.

Follow-up notes stay out of model requests. They appear in local transcript exports and database backups. Review exports before sharing. The first saved-workspace operation upgrades older databases to schema v8. Back up the closed database before upgrading.

Saved documents can be edited by the principal; prior versions remain available under **Edit or view versions**. Edits are labelled as principal-authored revisions, not new executive work or independently verified evidence. To replace a decision, approve a separate current recommendation and explicitly supersede the previous approved decision. Historical approvals are retained; superseded decisions are excluded from automatic retrieval. A replacement must not depend on the superseded record. Conversation is cleared on supersession.

Saved meetings now persist the conversation turn and its source lineage atomically with drafts. A stale browser cursor or revoked source prevents continuation; start a new meeting to recover. Historical turns are retained locally; the current UI starts a new meeting on reopen. The read-only archive lists the latest 100 saved meetings in the selected workspace and allows viewing their transcripts without injecting them into a new conversation. Unsaved meetings remain transient. Export failed-save drafts before resetting.

Saved meeting receipts can contain historical run-local preference information, but preferences are not automatically restored into new meetings. Treat the local database as private business data. The complete native suite and real browser/provider acceptance remain release gates.

## Observable meeting progress

The browser negotiates an optional newline-delimited JSON phase stream with the local server. Officer/phase events report actual calls, returned responses and failures; validated results arrive in the terminal event after the save attempt. The JSON batch path remains available for other clients. No automatic retry on a broken stream; inspect the archive before a new saved meeting. No token streaming or reconnect/resume. **Stop consultation** requests cancellation of the exact active server turn, blocks later inference and prevents local commit if the stop reaches the server in time. Before a turn ID is available, stopping disconnects and the saved outcome is uncertain. A stop cannot undo an already committed turn or guarantee provider work/charges stop. Inspect the saved archive before retrying a disconnected request.

## Backup, restoration and workspace deletion

Use a trusted local shell, with the application stopped for recovery. Backup includes **all saved organizations** in the selected database, not unsaved sessions. Keep backup files outside the repository or under ignored `local/`; they contain plaintext business data.

```sh
node tools/workspace-recovery.mjs backup local/workspace.sqlite local/backup.sqlite
node tools/workspace-recovery.mjs restore local/backup.sqlite local/recovered.sqlite <SHA256-from-backup-output>
```

Both commands refuse existing destination files, verify schema v4, v5, v6, v7 or v8 and SQLite integrity/foreign keys, and report SHA-256. Restore checks the supplied backup checksum before copying and validates the new database. Start the application with `C_SUITE_DB_PATH` pointing to the recovered file after inspection; the old file is not overwritten. Only restore trusted backups produced by this tool, not arbitrary third-party database files. No cloud sync or encryption is provided. Browser inference profiles are separate from workspace database backups.

In a saved workspace, **Local data lifecycle → Review workspace deletion** displays the exact organization and row counts. Enter its full ID and confirm. The server rechecks the complete scoped snapshot in a transaction; changed data requires another preview. All related saved records are removed together, with no changes to other organizations. This is logical deletion from the active database, not forensic erasure of disk pages, backups, exported files, provider data, or other browser tabs. Export or back up any data needed before confirming.

Recovery refuses existing SQLite `-wal`, `-shm` or `-journal` files beside a restore source or new destination. Do not remove recovery sidecars from a live database; stop the application and choose a fresh output path.

## Skill intake and evidence requests

The consultation can request structured missing-evidence requirements. Each of the eleven pinned skill packages has a version/tree-bound compact intake card; full selected method text remains authoritative. The officer identifies specific needed information, why it matters, whether it is required/helpful and whether the principal or an authorized workspace source could supply it. Requests are advisory, not automatic data access. Required unresolved requests withhold newly proposed decision artifacts, including CEO synthesis when a specialist reports required gaps. Requests are retained in conversation text and receipts. The optional lossless primer deduplicates identical text by references only when the encoded payload plus decoding guide is smaller in UTF-8 bytes; it does not summarize, discard evidence or promise token savings. Both modes preserve the full-context comparison path. Optional automatic local candidate retrieval is implemented by the Context Broker; live decision-quality qualification remains open.

## Skill-aware Context Broker

Optional broker mode requires a saved workspace, explicit knowledge sharing and structured evidence requests. The shared initial source packet is retained; specialist assignments may add whole matching local records, not arbitrary external data. Required workspace evidence requests can trigger one additional review call per turn only when new candidates exist and sufficient call budget remains for remaining specialists and CEO synthesis. The same assigned provider is used; no new destination. Limits: 12 distinct source revisions per turn, 8 per packet, 24,000 serialized record characters per packet, 2 additions per lookup, 8 lookups, and the existing six-call ceiling. Principal-only requests do not trigger retrieval. All attempted provider packet lineage is checked and persisted conservatively. Candidate matches do not establish evidence sufficiency: original required gaps remain pending review and decision drafts withheld. No automatic external retrieval, automatic evidence resolution or claim of token savings. Persistent principal dispositions are described below.

## Persistent evidence requirements

Saved consultation responses now record structured evidence requests in a workspace-scoped register with originating meeting, turn, officer, exact skill pin, context revision and source lineage. The Knowledge view exposes pending requests and immutable disposition history. Accept evidence for reassessment by selecting an active principal-supplied document and entering a rationale; dismiss with rationale, or reopen. Revoked support or changed context projects a closed request as review-required. Acceptance is not independent verification, does not approve old drafts, and does not automatically clear future requirements. Prepare reassessment fills an editable question without sending it and selects the corresponding current register record for explicit knowledge sharing. Earlier v4 meeting receipts remain in the archive and are not automatically backfilled. Schema v5 adds two tables, included in deletion and backup/restore; trusted schema-v4 backups remain recoverable and migrate at startup.

Selecting **Prepare reassessment** now links the exact register revision and originating officer to the next direct consultation. The server supplies the current record and accepted supporting documents before relevance-ranked candidates, with explicit knowledge/evidence sharing. Unresolved required selections withhold decision drafts; reopening or changing a selected requirement blocks approval of dependent saved drafts. Reassessment does not automatically dispose of requirements. Clear the selection to make an unrelated consultation.

## Skills and continuous improvement

The [runtime skill registry](../skills/registry.json) pins complete packages, versions, provenance, licenses and file hashes. [Officer stacks](../agents/stacks.json) select the packages available to each executive. The loader checks complete file inventories before activation. Direct chat defaults to the full core stack; for narrow tasks, select a specific core or crossover method. The opt-in indexed selector can choose a sufficient method subset with one additional inference call. Adaptive context can then expand once if the officer identifies a necessary unloaded method; missing business evidence remains explicit. The [crossover index](../agents/crossover.json) makes adjacent skills discoverable without loading their full content by default. Alex may explicitly select relevant methods for delegated assignments, but never silently drop skills to fit a context limit. Inference receipts identify the complete methods actually supplied. Scripts, examples and tests are retained in packages, but never executed by the chat harness.

Skill evolution has two distinct tracks:

- **Canonical:** improve the shared method against protected and quality criteria while holding the preference constant.
- **Preference:** improve the fit of an allowed presentation choice while holding the canonical package, evidence and authority constant.

Current-session preferences are schema-bound and never overwrite the canonical skill. They are not durably saved. Paired observations can be assessed offline using the [trial comparison helper](../tools/compare-trial.mjs):

```sh
node tools/compare-trial.mjs examples/trials/canonical.not-run.json
node tools/compare-trial.mjs examples/trials/preference.not-run.json
```

These example records must report `NOT_RUN`, not manufactured improvements. See [skill discovery and evolution](skill-evolution.md) for the package intake, comparison and promotion contracts.

## Context efficiency evaluation

Use `npm run eval:context -- plan` to inspect the fictional benchmark. Explicitly authorized local trials compare full, indexed, adaptive, primer and broker configurations while preserving quality-first blinded review. See [evaluation protocol](qualification/context-evaluation.md). No live trial has been executed by this implementation increment.

## Recover an interrupted saved consultation

Saved streaming submissions now carry a browser-generated submission UUID separate from server-owned event IDs. A same-origin read-only replay endpoint is scoped to the selected organization and its current revision. It returns original event envelopes for retained terminal submissions, an active status, an exact committed meeting/turn pointer, or unavailable. No inference or turn mutation occurs on lookup. Retention is process-local: up to eight turns, 32 events and four million encoded bytes per turn, terminal retention 15 minutes, pruned on access; successful workspace mutations clear the journal. The committed submission UUID is stored atomically with its saved turn and checked before dispatch and again in the save transaction, including after restart. Old clients without submission UUIDs are unchanged. Read-only recovery is available after a failed saved stream, even if the first event was lost; results are never injected or automatically resent. Reset or inspect archive before another meeting. Failed/uncommitted UUIDs are not durable after eviction, mutation or restart; a new UUID is a new explicit submission. No exactly-once provider execution, cross-process race or remote charge guarantee. Transient sessions and batch clients do not get replay. The browser recovery handle is session-local, not persisted across reload.

### Single-call provider smoke

For approved local free-only provider qualification, see [inference provider qualification](qualification/inference-providers.md). Set `C_SUITE_PROVIDER_SMOKE_LIVE=1` locally and run `npm run smoke:provider -- EXACT_FREE_MODEL_ID` with a configured OpenRouter key. The runner uses fixed fictional chart values, performs at most one completion, verifies actual model, zero reported cost and the artifact contract, and prints a metadata-only receipt. No workspace data, no automatic retry, no paid opt-in. Do not put credentials in chat or commit them. Live smoke remains unexecuted in the qualification record.

### Decision draft versions

Open **Edit or view versions** on a current saved decision draft to save a principal-authored revision. This preserves the officer's original text and source references, and never approves the draft. The prior revision cannot be approved through a detached control. Stale drafts require regeneration; approved or rejected decisions retain read-only content versions. A disposition advances the record revision but is not a content edit. History timestamps for disposed current content identify the disposition time.

Unsaved text changes remain in the current browser session while changing artifact filters or refreshing records. Export includes pending revisions in a separate `unsavedArtifactEdits` field. Save or discard before deciding on an edited draft. Switching workspaces, reset and reload discard session-local edits; export or copy needed text first. No automatic rebase onto a changed revision.

### Local qualification runner

Use `npm run qualify:w1` from a clean committed checkout to collect offline acceptance evidence. It runs with provider credentials cleared and writes ignored local receipts, including blocked and failed gates. See [qualification runner](qualification/offline-runner.md). Live and independent review are separate.

## Hypothetical scenario persistence (construction)

The v7 local schema adds separate hypothetical cash-flow and retrospective records, including scoped deletion and backup/restore. The workspace commands are constructed; there is not yet a scenario UI or complete application qualification. Back up the database before upgrading; a v6-only application cannot open v7. Forecast records are immutable and calendar-scoped. A completed month's principal-attested actual balance requires an active scoped source revision, note and exact scenario confirmation; corrections append a new revision. Attestation is not independent verification. No automatic decision, knowledge or provider action is performed. See [qualification scope](qualification/simulation-records.md).

## Choose a model for each executive

In Runtime settings, choose the executive and provider, then select **Load provider models**.
Filter by name or model ID, check **Exact model** and select **Assign to executive**.
The Windows launcher checks Claude Haiku, Sonnet and Opus availability and defaults OpenRouter to free models. Enter two positive USD-per-million-token rate ceilings at the launcher prompt to permit paid models, then explicitly enable paid inference in Runtime settings. The model catalog is filtered and the provider request carries matching rate ceilings. These are token rate limits, not a total dollar budget; configure an OpenRouter key credit cap separately.
Choose a specific OpenRouter ID to avoid automatic selection by `openrouter/free`.
Use **Allow paid inference** for Claude and confirm sharing for each assigned turn.
Haiku estimates use the higher long-context rates. Actual charges can vary.
Save assignments explicitly to retain them in this browser and validate them after restarting.


## Hypothetical cash-flow scenarios

Open Artifacts in a saved organization. Expand Create a hypothetical scenario, enter a start month, horizon, dollar amounts, explicit assumption basis, and optional adverse receipt/payment changes. Save a primary run and an alternative. Choose both saved records and View selected scenarios. Comparable calendar horizons show the difference in closing cash and a monthly table; negative cash and first negative month are explicit. Export displayed scenarios to JSON. These are deterministic hypothetical records, not approved decisions or actual business results. Use Record actual closing cash to append a principal-attested outcome for a completed forecast month with a current knowledge source and note. Corrections preserve prior revisions and the original forecast. Prepare executive challenge opens a new unsent Daniel consultation draft containing the hypothetical assumptions and record identities; Send is explicit and any inference requires the chosen provider and applicable consent. No decision or artifact is automatically generated by preparing the challenge. Scenario creation and display make no inference calls.


## Optional local voice preview

Voice is disabled by default. The local operator may set `C_SUITE_LOCAL_VOICE=1` when starting the server only after validating the exact device/browser/OS speech service, rights, zero-cost and offline data handling. For the interactive Windows launcher, the environment variable must be set in its invoking terminal because the launcher does not read .env. This preview has synthetic speech qualification; actual device audio and operating-system service behavior remain unverified.

In Consult, expand Optional local voice, load the device voice list, review each executive's selected local voice, choose a speed and explicitly consent. Enable voice to read newly completed answers. Mute or Stop speech clears queued audio; Disable voice clears consent. Leaving Consult or changing the organization/source disables voice. No remote/default substitution, microphone recording, voice credential, audio storage or automatic replay is provided. The transcript remains authoritative and fully usable when voice is unavailable.

### People & Organization planning

In **Organization**, use **People & organization** to select a role charter, structured interview guide, capability and capacity gap analysis, or team development plan. Apply or save the current organization context and start a fresh meeting (export any work you want to preserve). Select **Prepare Morgan consultation**. The application opens Consult with Morgan, selects direct mode, requests a document and focuses the unsent draft. Review it before pressing Send; preparation alone neither contacts an inference provider nor saves an artifact. Use organization-level facts and job-related requirements. Do not enter personnel files, private assessments, scores or other people's sensitive information into the shared boardroom. Resulting documents are advisory and require human review; they do not execute personnel decisions. For method scope and evidence, see [talent development](qualification/talent-development.md).


The Team development plan explicitly selects Morgan's pinned Learning Evidence Progression crossover rather than the ordinary core stack. For role capacity planning, enter distinct role/function estimates and a basis for each in the temporary worksheet. Required, current and alternative weekly hours accept zero; leave unknown figures blank. Review the role shortfalls and any partial totals. Only select the inclusion checkbox if you want the worksheet included in the unsent consultation draft. No worksheet is persisted automatically, and changing organization clears it after the existing unsaved-work confirmation. Use role-level assumptions, not individual personnel data.

### Commercial readiness review

In **Organization**, use **Commercial readiness review** for one offer or launch. Supply organization-level, non-private observations and source references for each function. Mark unknown evidence honestly. Any gap or missing evidence results in HOLD; even all four reported supported requires review. Select **Prepare commercial council consultation** to open an unsent question with Elena, Priya, Marcus and Morgan selected and Alex synthesizing. Review the draft before Send (up to five calls). The temporary worksheet is not persisted automatically; use the clear action or organization switch to remove it. No sales promise or launch approval is executed. See [commercial qualification](qualification/commercial-readiness.md).

### Financial statement reconciliation

In **Organization**, expand **Offline statement tie-out**. Enter a shared period and currency/scale, aggregate statement figures and an explicit statement basis. Blank means unknown; enter zero only where known. Four diagnostic comparisons check net income, balance-sheet equality, cash movements and closing cash across statements. Any nonzero discrepancy or missing operand is a HOLD; matching identities still require review. Prepare a Daniel consultation to include the temporary figures and diagnostic results in an unsent advisory draft. Clear or switch organization to discard the worksheet. This simplified check does not certify financial statements or execute accounting operations. See [financial reconciliation](qualification/financial-reconciliation.md).

### Strategic and supplier advisory briefs

In **Organization**, expand **Prepare a cross-functional decision brief** and choose Strategy and product roadmap or Technology and supplier readiness. Enter a business objective, concrete observations, alternatives, measurable outcome, guardrails and dependencies. Missing information is a HOLD, not approval. Optionally select an active saved knowledge document revision; Consult will identify the exact source to be shared on Send, rather than search other records. The server refuses a stale or revoked pin. Review the resulting unsent question and the specialist roster before Send (two calls for strategy, four for supplier review). A source may be removed explicitly; missing source remains an evidence gap. No purchase, strategy or roadmap change is executed. See [strategic and supplier qualification](qualification/strategic-supplier-review.md).
