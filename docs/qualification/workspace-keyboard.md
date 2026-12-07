# Workspace keyboard delivery, 2026-12-07

Base main: `37c850325a7605759f4b5225cae69d89ac3eb85e`, unchanged when this run began. GitHub connector read all 11 open issue bodies and comments, the qualification handoff, sequence, ledger, W1 amendment and prior receipt. No repository AGENTS.md was present in the pinned recursive tree. The owner-approved offline build amendment remains binding.

## Delivered correction

Actual keyboard execution reproduced focus loss after saving a document or approving a decision: the controls were replaced and focus fell to BODY. Workspace operations now preserve the original control when it survives, or focus the matching organization/artifact's replacement version disclosure. If filtering removes the artifact, focus moves to the artifact count. Hidden or disabled controls are excluded, and subsequent principal navigation is never overridden.

Affected source: `public/app.js`; regression coverage: `tests/browser.test.mjs`. Syntax passed; 22 affected browser-fixture/markup tests passed, zero failures/skips. The new regression covers exact organization identity, replacement focus, filter removal, navigation preservation and hidden/disabled targets. Actual browser retests verified document-save focus, filtered approval focus and continued Tab navigation. Previous 141-native/TypeScript/Python evidence is reused for unchanged boundaries, not reported as newly executed.

## Actual browser evidence

Fresh supported Sites preview succeeded. Initial launch timed out because the preview launcher expected port 3000 while the app listened on 4173. A port-3000 launch reached the app but its exact Host guard correctly rejected the forwarded port-4173 Host. The disposable [launcher](evidence/workspace-keyboard/preview-launcher.mjs) uses a loopback forwarder on 3000 and the unchanged application on 4173, preserving original request headers. Production server checks, privacy, authority and tests were not relaxed. No stale tab or denied browser-policy route was reused. The temporary package dev script is not a delivered product change.

All six views were visually inspected at the browser's actual **1363x936** viewport. Each had one visible H1, no horizontal overflow, legible controls and a clear selected navigation state. All nine portraits loaded. Native Tab/Enter navigation and editor controls, unsaved-revision filtering, safe literal text, explicit revision and approval confirmations, approval refusal for unsaved text, chart values, archive, downloaded export and same-name organization isolation were observed with synthetic SQLite data. Screenshots are viewport captures, not crops or narrow-layout evidence. The Artifacts screenshot shows the chart; lower records were separately inspected by keyboard scrolling.

| Screenshot | Disposition |
|---|---|
| [Consult](evidence/workspace-keyboard/1363x936-consult.jpg) | Nine intact portraits, no-key state, selected navigation and visible focus |
| [Artifacts](evidence/workspace-keyboard/1363x936-artifacts.jpg) | Chart and exact data table: 0, Missing, 3 |
| [Knowledge](evidence/workspace-keyboard/1363x936-knowledge.jpg) | Synthetic A source; B isolation checked separately |
| [Archive](evidence/workspace-keyboard/1363x936-archive.jpg) | Read-only empty selection; populated A historical response subsequently opened |
| [Organization](evidence/workspace-keyboard/1363x936-organization.jpg) | Saved workspace context and same-name ID distinction |
| [Settings](evidence/workspace-keyboard/1363x936-settings.jpg) | Settled missing-key state and inference controls |
| [Approval refusal](evidence/workspace-keyboard/unsaved-approval-refusal.jpg) | Unsaved decision remains draft; error is exposed by existing role=alert |
| [Corrected focus](evidence/workspace-keyboard/focus-restored-document.jpg) | Saved revision 2, keyboard outline on the replacement disclosure |

The first seven screenshots precede the focus correction; the last records the corrected source. Exact tested blobs, screenshot/log digests, observed checks and limitations are in the [receipt](evidence/workspace-keyboard/receipt.json). Fixture seed comes unchanged from `tools/qualify-browser.py`. No inference was needed for this increment; prior replay-provider completion/cancellation evidence remains distinct from model quality.

## Remaining acceptance and disposition

**#4 and #7 remain OPEN. No closure or ratchet reduction.** The supported cloud browser API exposes no viewport resizing, so required **1280x900 and 390x844** checks remain NOT_RUN. Browser API version metadata and assistive-technology certification are also unavailable; no claim is inferred. Do not relabel fixed desktop captures as narrow evidence or rerun unchanged passing gates. A future supported browser route with actual viewport control must consume the missing checks.

Same-agent adversarial review completed for this correction. W1 umbrella/README build gates remain open; W2 and W3 remain gated in dependency order. Live provider behavior, model quality, measured savings and release approval remain DEFERRED/NOT_RUN. No paid calls, Actions or deployment.
