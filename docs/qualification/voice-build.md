# Optional voice construction increment (#13)

Base: `cfc3dc1790507993c3df2697f94860d5890dd6a5`. No production voice provider admitted. Source construction only; W1 → W2 → W3 acceptance order unchanged.

## Admission decision

Deny activation until a named provider, exact implementation/version, verified data path and retention terms, zero-cost boundary, rights to the fictional voices and owner authorization are recorded. Browser speech APIs cannot be assumed local or free merely because the UI is local. No browser speech API, cloud call, microphone, audio upload, credential, storage, dependency, or network fallback is introduced. Only synthetic adapter dispatch is exercised. The admission object is trusted application configuration, not a proof of provider behavior or a user-input security boundary.

## Delivered

`public/voice-queue.mjs` is an isolated presentation queue, not served or imported by the current application. It requires explicit session opt-in and an admitted local-only, zero-cost adapter with no remote fallback. Immutable copied officer-to-voice mapping, literal text, bounded queue and rate, stop/mute/disable, no replay after unmute, and fail-closed adapter errors. An active adapter retains the single-speaker lock until its promise settles even if cancellation is ignored. A hung adapter blocks speech rather than risking overlap; the eventual real adapter must prove that settlement means silence. No inference, decision or workspace mutation.

## Observed native tests

Linux Node 22.16.0, `node --test tests/voice-queue.test.mjs`: 6 passed, 0 failed, 0 skipped. Tested Git blobs:
- public/voice-queue.mjs: 5a61cb5d635b8d7fe57c71be23edcea369e17d64
- tests/voice-queue.test.mjs: 8cd5f252719e63e1170dd37ca2f514119335cf42

Same-agent adversarial review: wrong provider, missing consent, remote/paid/fallback denial; unknown officer and invalid/oversized text, queue saturation, rate bounds; exact identity and text; cancellation before dispatch, cancellation while active, late completion, mute and provider rejection. Synthetic fixtures do not demonstrate actual audible silence, offline behavior or provider privacy.

## Remaining

#13 remains OPEN. No actual voice UI or real adapter, nine-seat voice profile/rights mapping, session/workspace/meeting lifecycle wiring, accessible controls, real offline/denied fallback or browser audio acceptance yet. Only committed officer responses may enter the eventual queue; never stream provisional or user text, and disable/clear on context changes. Actual provider admission remains denied pending evidence and owner authorization. Push-to-talk/STT remains later and must require explicit confirmation. Prior W1/W2 product files unchanged; no existing browser qualification repeated. No Actions or live calls.
