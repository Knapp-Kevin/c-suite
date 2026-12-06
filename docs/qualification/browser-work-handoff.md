# Bounded ChatGPT Work browser acceptance handoff

Purpose: obtain the missing real-browser evidence for W1 (#4, #6, #7, #18), plus separately identified README visual evidence for #2 if the authorized private GitHub README is already accessible in the browser. This is a qualification task, not a development task. No live inference, no hosted CI, no deployment, no source edits, no PRs, no issue closure or release approval.

## Admission and inputs

- Use the owner-supplied exact main commit containing this handoff. Verify Git HEAD, clean tracked tree and matching source identity before execution. Do not fetch a moving target after freeze.
- Use an authorized private checkout and approved Node >=22.13, Python >=3.9, Playwright/Chromium. Do not transfer the private source outside approved execution boundaries or bypass browser restrictions.
- Reuse exact-commit native/type/README receipts where available. If full-checkout receipts are still absent, run only those missing checks once before opening the browser: `npm run check`, `npm run check:types` using pinned TypeScript 5.8.3, and the two pinned README commands listed in the qualification workflow. Keep raw output and exits. Gold checker exit 1 with valid zero-failure HOLD is expected; any actual mechanical failure, missing essential dependency or native failure stops browser admission. Do not redo already evidenced gates or run a broad remediation campaign.
- No .env, real organization data, personal credentials, real workspace database, paid inference, external network calls from the app or new cloud infrastructure. Use only the existing harness, which creates two disposable synthetic organizations, loopback server, no-provider-key environment and cleans up after itself. Use a trusted clean shell with no provider credentials or injected process settings.

## Execute once

```sh
python -B tools/qualify-browser.py --capture
```

Use python3 if that is the approved interpreter. Record exact command, exit, complete stdout/stderr, commit SHA, OS, Node, Chromium version and viewport sizes. The opt-in capture saves up to twelve screenshots in an exclusive ignored local/browser-* directory during the existing six-view navigation, using populated synthetic workspace A at 1280x900 and 390x844. No second launch or rerun solely for images. Inspect the actual screenshots; if a visual concern requires interaction, perform only the smallest additional live UI observation with disposable data and record it separately. Exit 77 is BLOCKED, not PASS; never bypass administrator restrictions.

## Human-visible review

Review the six views at both sizes: Consult, Artifacts, Knowledge, Meeting archive, Organization, Runtime settings. Confirm:

| Criterion | Evidence |
| --- | --- |
| Layout and hierarchy | No clipping, overlapping controls, unreadable text, horizontal overflow or broken portrait assets; clear workspace and selected navigation state. |
| Visual consistency | Consistent spacing, typography, readable contrast and executive identity; sensible empty, populated and unavailable states. |
| Interaction | Harness proves navigation, basic Tab/Enter, document revision persistence through filtering, decision approval guard, chart values, archive/export and workspace isolation; review any visible failures. |
| Accessibility | Review obvious focus visibility, labels, legibility and narrow layout; do not certify WCAG or assistive-technology support on screenshots alone. |

If the authorized README view is already accessible, inspect the actual committed README desktop and narrow render once for banner, headings, navigation and first-use clarity; record separately. Do not open unrelated external links or conduct another research task. Independent live-provider first success and full Gold acceptance remain open.

## Return only

1. PASS/FAIL/BLOCKED for each executed gate with exact evidence, exit, source commit and raw logs.
2. Screenshot inventory and concise visual disposition by view/viewport. List concrete defects with screenshot, view, width, reproduction and severity. Distinguish aesthetic preferences from failures.
3. Unexecuted requirements and blockers, including live provider, actual browser streaming/cancellation/recovery, assistive technology and independent executive quality where not tested. Do not claim overall W1 approval.
4. Confirm HEAD and tracked tree unchanged; terminate the server and retain only reviewed synthetic evidence locally. No source mutation, no reruns of passing gates, no automatic issue closure.

Stop after this bounded acceptance report. Return findings to the development conversation for targeted remediation.
