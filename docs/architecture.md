# Architecture

> Current runtime description. The proposed target architecture, staged delivery gates and individual issue links are maintained in the [architecture decision register](adr/README.md). In case of conflict, distinguish implemented behavior here from future target decisions there.

C-Suite is a source-checkout, single-principal advisory application.

## Components

- `public/`: local browser experience and nine original fictional portraits.
- `agents/<id>/`: full portable persona, manifest and professional instructions. Company facts do not belong here.
- `agents/stacks.json`: explicit versioned core role-to-skill bindings.
- `agents/crossover.json`: pinned adjacent methods and role-fit rationales; metadata-only discovery by default.
- `skills/packages/`: complete immutable skill releases and their license/provenance.
- `src/library.mjs`: validates package files, persona identity and preference schemas; composes the available method inventory.
- `src/meeting.mjs`: validates requests, checks model context and pricing, and orchestrates a bounded turn. A specialist's first pass does not include another specialist's new answer.
- `src/openrouter.mjs`: the first provider adapter. Sends only conversational messages, no callable action tools.
- `src/server.mjs`: loopback HTTP server and static assets. Configuration and API key remain server-side.
- `src/evolution.mjs`: offline paired-trial comparison, no network or automatic promotion.

## Authority and isolation

A role is an advisory perspective, not a legal appointment or autonomous worker. The principal supplies organization context, decides whether to act and remains responsible for real-world decisions. The provider may return text that claims action, consensus or evidence; such text is not proof of those events.

Each turn sends the selected role's full portable persona and explicitly selected complete skill entrypoints (full stack by default) with user-authorized context to the selected inference provider. Current-turn specialist outputs are collected separately and passed to the CEO for synthesis. Previous shared discussion can be in context; independent corroboration is not established.

Unsaved organization context, transcript and run-local preferences reside in the browser session. Explicitly created saved workspaces persist organization context, artifacts and decision events locally; see the storage increment below. Reset and organization switch clear conversation and session preferences; reopening a saved workspace reloads its records. Explicit transcript export is a local user action. Do not put secrets or restricted information into messages. There is no authenticated multi-user store, cross-device synchronization or automatic retrieval of stored knowledge. Do not bind this server to a public interface.

## Executive work products

The runtime mandate table in `src/meeting.mjs` specifies each officer's strategic remit, expected deliverable and boundary with neighboring functions. It supplements the portable persona and skill stack without embedding company facts in either. Alex receives the full specialist remit roster during planning and requests concrete decision inputs or work products. Specialists receive their own assignment and do not receive other new specialist responses during the first pass. Synthesis receives each successful response or missing response together with its assignment. The conversation displays successful officer assignments; transcript export retains those assignments and the CEO plan when present. These are advisory work products, not evidence of real-world execution or approval.

## Inference policy

Free-only is the default. Eligible models must have known pricing and supported text input/output. Paid inference requires the server configuration and per-meeting opt-in. Free requests use zero price ceilings and no model fallback list; provider fallback is disabled. Account-level routing, plugins, forced overrides and pricing may differ outside the application boundary. Use a dedicated provider configuration; validate actual model identity, cost and behavior before relying on it.

Direct conversations may explicitly select a pinned skill through the UI (the API supports a nonempty list). Alex may select a nonempty subset of a delegate’s pinned skills in a bounded plan; broad or uncertain work defaults to the full core stack. Council and CEO planning/synthesis retain their full core stacks. Unknown, unindexed, duplicate and empty selections fail closed. Crossovers are pinned in a separate role-specific index, never loaded by default. Direct indexed mode is opt-in: a compact selection-only inference receives the role mandate and indexed method descriptions, not full persona or skill bodies, then the actual officer response loads the full persona and selected complete entrypoints. It adds at most one call (two direct calls total), uses the same price restrictions, and fails closed on malformed selections. CEO planning can select indexed crossovers using its existing planning call. Receipt and export retain route metadata and actual loaded crossover IDs. The router is not an executive response and does not assert independent judgment. The full persona is always loaded for substantive officer responses, as are all entrypoints of each selected skill. Preferences are applied only to selected methods. Receipts distinguish available from loaded skills and record the selection authority and prompt bytes, not proof of behavioral application. Context failure never causes automatic skill omission.

The conservative context guard reserves the complete persona and selected skills, input and output budget. It checks the actual entry call and each selected specialist or synthesis independently. An unrelated oversized specialist cannot prevent CEO planning; a chosen specialist that exceeds context is reported as missing, without issuing that inference request. It can reject a model that would fit under a specific tokenizer; it does not intentionally truncate the harness to make a request fit. A provider-side transformation or unknown reported model remains a qualification gap. Use the official [OpenRouter routing documentation](https://openrouter.ai/docs/guides/routing/provider-selection) for provider configuration, and the [plugin defaults documentation](https://openrouter.ai/docs/guides/features/plugins/overview) to ensure automatic external tools and transforms are disabled.

## Failure and verification

Invalid requests, unavailable models, unsupported pricing, insufficient context, malformed plans, missing specialist returns and provider errors must remain explicit. The CEO does not recursively delegate; at most four specialists and six calls per submitted turn are allowed.

GitHub Actions are intentionally disabled by the repository owner; use the local `npm run check` suite and the README qualification commands. Offline qualification uses mock inference plus local HTTP checks. These are not evidence of external provider acceptance, privacy guarantees, business outcome accuracy or multi-agent independence. Live provider and visual acceptance remain separately required.

## Adaptive context optimization

Direct adaptive mode is explicitly selected and bounded to three inference attempts: metadata-only routing, a substantive response with complete selected methods, and at most one expansion when the officer requests additional indexed methods. The expansion is a strict nonempty set of previously unloaded, authorized method IDs; no automatic retry, recursion, or context-budget-driven method removal. An expansion request has no final answer; if expansion fails, surface the failure and retain receipts rather than presenting the first response as complete. The final call cannot expand again. Missing factual evidence is explicitly distinguished from missing methods and displayed with the answer. The same full organization context, history and persona are retained across substantive calls; no history compression or factual omission is implemented. The route may contract method context on a subsequent turn or expand it when the decision requires more methods. The router and officer's semantic sufficiency judgments still require real-model evaluation.

## Workspace artifact slice

Opt-in `artifactMode` adds a strict text JSON contract to substantive calls, including adaptive replies; planning and routing remain separate. `src/artifacts.mjs` validates at most three bounded plain-text documents, decision drafts or single-unit line/bar charts. The server supplies artifact IDs, officer identity, draft status and revision; the browser holds the records in the active session and exports them with the transcript. Fixed SVG geometry and accessible data tables render inline numbers, including zero and missing gaps. No generated HTML, code, URL retrieval, images or multimodal model. An invalid response fails closed. The initial artifact slice alone implements no persistence, approval or verified evidence claim; the local storage increment below adds scoped persistence and principal decisions. #7–#9 remain open. Adaptive expansion now carries forward prior evidence gaps; loading a method cannot supply new facts.

## Local workspace storage increment

`src/workspace-store.mjs` uses Node built-in SQLite, schema version 1, explicit organization UUIDs, composite organization/artifact keys, foreign keys, transactions and optimistic revisions. Same-origin POST `/api/workspace` commands list, create, open, update and explicitly approve/reject a decision. List returns names and IDs only. Model output cannot call this endpoint and cannot propose an approved status. Saved-mode meetings validate the selected organization's revision and exact name/context before provider access, then persist draft artifacts in one transaction. A save failure leaves session drafts visible with an explicit error. Saved decisions have a terminal approval/rejection event in the same transaction; no operational effect. Plaintext local database, no hosted tenancy/authentication, automatic retrieval, history persistence, deletion/backup or document editing. User-selected scope is an application isolation boundary, not a security boundary against other local processes. #7 and #9 remain open.

## Knowledge and provenance increment

Workspace schema v2 migrates v1 without inventing old provenance. Every new saved artifact binds the organization context revision and exact retrieved source IDs/revisions. Approval is denied for unknown or stale context and revoked/stale sources; rejection remains possible. Explicit principal-supplied text sources may be added or revoked; revoked content remains local for audit. Retrieval is opt-in per meeting session, disabled for unsaved workspaces, deterministic lexical ranking against the current question, scoped by organization UUID. Only active principal-supplied documents and approved historical decisions qualify; model-generated draft documents are excluded. The bounded selector supplies up to four whole records and 12,000 serialized record characters, no remote lookup or embeddings. Matching omissions are counted, not silently reported as complete coverage. All calls in a turn receive the same selected records; they are untrusted data and not authenticated facts. Source references and retrieval counts are exported. This is a heuristic, not semantic adequacy, and explicit document selection, revisions, supersession, deletion, backups and model qualification remain pending.

Revocation also excludes approved decisions whose recorded source chain depends on a revoked/unknown record (recursive check with depth bound); the historical register remains unchanged. Legacy approved records remain visible but are ineligible for automatic retrieval. A successful revocation clears the active browser conversation after confirmation, and switching organizations clears unsent prompt text as well. Already exported or manually re-entered material cannot be recalled. Context changes and new source additions may introduce facts not captured by existing provenance; approval protection checks the original context revision and source chain, not universal evidence completeness.

Lineage validation stops fail-closed at depth 32 or 256 reference visits per root; this bounds repeated traversal of shared dependencies. The record catalog is scanned locally; the prompt budget is not a database-scale benchmark. Current provenance binds the directly retrieved records and their decision ancestry, not every fact repeated in client-supplied conversational history. Multi-tab revocation, authoritative persisted turn lineage, retrieval completeness and semantic ranking still require qualification.
