# Decision audit and conference build

Base: `bb36ae550d212e0343e7a4ba7c58988a83ffbdcb`. Owner approved later-phase construction while retaining every acceptance gate. This is construction evidence, not W1/W2 acceptance or production release.

## W1 decision audit

Saved decisions expose a keyboard-operated, read-only Decision audit trail. Approval/rejection actions, disposition revisions, timestamps and incoming/outgoing supersessions come from the existing scoped store response. Content revisions remain separate. Viewing history never requests approval, mutates records or creates a model call. Missing history is explicitly unavailable; dates and actions are not invented. Existing server/storage authority and organization boundaries are unchanged.

The new regression uses actual in-memory WorkspaceStore/SQLite to create, approve, reject and supersede fictional decisions, then exercises the actual browser renderer with a DOM fixture. It checks both relation directions, unchanged exports, no added requests, no confirmation and cross-organization isolation. The actual browser displayed exact stored approval/supersession chronology on both decisions, expanded by Enter with visible focus. [Screenshot](evidence/conference-build/decision-audit.jpg).

The browser harness now targets the editor disclosure by its specific text, because each saved decision also has an audit disclosure. Its modified Python source compiled; the blocked full harness was not rerun or claimed passed.

## W2 still-portrait conference

Consult has Workspace view and Conference view buttons. They change only presentation state, a DOM attribute, pressed states and a status description. The officer roster, transcript, message editor, meeting lifecycle and artifact navigation are the same DOM and application state. The existing active-speaker events remain authoritative. All nine original portraits remain pinned and loaded; no new assets, generated identities, speech, animation or renderer dependency was introduced. Portrait failure retains the existing initials fallback. Actual broken-image fallback was subsequently qualified below; assistive technology and narrow layout remain unqualified.

The new regression verifies all nine portrait Git blobs, preserves roster node identity, active officer, busy meeting state, pending question, unsaved artifact text, meeting ID/turn, approvals and preferences across presentation changes, rejects unknown presentations and observes no extra requests. Navigation to the existing artifact view and back preserves conference selection.

Actual supported browser at **1363x936** loaded nine portraits and accepted keyboard presentation switching. A single deliberately held synthetic Alex response remained active after Workspace → Conference switching, with the question and Stop intact. Stop reached Meeting cancelled. Shared artifacts still contained the four synthetic records and one current approval. The unchanged replay provider logged exactly **one call and one abort**. No live model or quality was observed; no extra dispatch came from presentation changes. [Nine-seat screenshot](evidence/conference-build/conference-nine-seats.jpg).

## Verification and disposition

`node --check public/app.js` passed. `node --test tests/browser.test.mjs tests/ui-contract.test.mjs`: **24 passed, 0 failed, 0 skipped**. [Raw logs, DOM and exact source/evidence fingerprints](evidence/conference-build/receipt.json). Same-agent adversarial review checked authority/isolation, literal text, no view-triggered inference and no duplicate state/runtime. Portrait/persona/skill identities and server/storage/provider source remain unchanged.

**#7 and #12 remain OPEN.** W1 requested viewport and README acceptance, W2 responsive/accessibility gates remain open; the scoped missing-portrait fallback is qualified below. W2 acceptance follows W1 acceptance; W3 acceptance follows W2. No browser limitation was bypassed or represented as a pass. Voice, 3D, simulation and desktop still need substantive work as described in the [completion map](completion-map.md).

## Final workspace check: missing portrait

At unchanged product source `a0bcf5e7ba119cd85a9c27cfd137a3f57dde1689`, the disposable forwarder returned 404 only for Alex's portrait. Actual supported browser at 1363x936 showed the AM initials fallback, full name and role, all nine selectable seats and the other eight loaded portraits. Enter selected Marcus then Alex; the conversation heading and pressed state correctly returned to Alex, with visible keyboard focus. No provider credentials or inference, no source changes, no database records, no bypass. [Receipt, exact test launcher, DOM and screenshot](evidence/portrait-fallback/receipt.json). Prior 24 passing affected tests reused because source is unchanged. Preview stopped and temporary package dev script restored. Full responsive and assistive-technology requirements remain open.
