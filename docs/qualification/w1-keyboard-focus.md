# W1 keyboard focus correction

Base: `b73121e18020b4bfe8dba2ba53e2c117f52301cf`. Scope #4/#7. Actual Chromium 144.0.7559.96 at 1280x900 and 390x844, Playwright, local reduced HTML fixture. The baseline functions showView and workspaceFocus were copied verbatim from public/app.js (Git blob `980c6687390c48f460264b93273a416827645863`); the corrected function bodies were tested in the same fixture. Representative six-view markup, keyboard activation and a simulated disabled-control asynchronous completion were used. This is not a full application execution, native suite, screen-reader test or WCAG certification.

Defect: an in-view action that hides its own panel does not establish focus in the destination. Chromium leaves focus on the hidden control transiently or returns it to body. A disabled action completing an asynchronous view transition also loses focus. The correction records the outgoing view and focused element, focuses the destination h1 (programmatic tabindex -1) when that element belongs to the hidden panel, and restores destination focus after an async transition if the original focus was lost. Existing nav focus and the guard against stealing subsequent user focus remain intact. Keyboard-visible heading outline uses the existing gold focus color. No changes to workspace state, inference, authority, consent or data lifecycle.

| Case | Baseline 1280 / 390 | Corrected 1280 / 390 |
| --- | --- | --- |
| Consult to organization setup | FAIL / FAIL | PASS / PASS |
| Consult to runtime settings | FAIL / FAIL | PASS / PASS |
| Consult to artifacts | FAIL / FAIL | PASS / PASS |
| Knowledge reassessment to consult | FAIL / FAIL | PASS / PASS |
| Disabled action completion to consult | FAIL / FAIL | PASS / PASS |
| Navigation button retains focus | PASS / PASS | PASS / PASS |
| Next Tab reaches organization input | PASS / PASS | PASS / PASS |
| Later deliberate navigation retains focus | PASS / PASS | PASS / PASS |

Baseline 6/16; corrected 16/16. The async fixture models disabling and blur explicitly, not a real HTTP request. Full browser harness now includes real in-view setup/settings/artifact transitions, next Tab, transient organization creation and retained nav focus. Integrated regression authored, NOT_RUN. Actual full application six-view responsive journey, current-head native suite, broader assistive technology and README acceptance remain outstanding. No live inference, Actions, deployment, acceptance waiver or issue closure.
