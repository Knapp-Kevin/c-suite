# W1 Owner Sign-Off Checklist

All executable offline W1 gates (`types`, `syntax`, `native`, `readme-local`, `browser` at `1280×900` and `390×844`, `synthetic-browser`, `source-integrity`), two-viewport automated accessibility checks (`tools/qualify-a11y.py`), and Windows NTFS ACL storage tests (`tests/workspace-file-win32.test.mjs`) pass on `main`.

Only the following non-automatable / owner-gated checks remain before closing `#7`, `#2`, `#1`, and advancing `#18`:

| Issue | Remaining owner/manual gate | How to verify |
|---|---|---|
| `#7` | Manual screen-reader pass (Windows Narrator or NVDA) | Start `npm start`, navigate all 6 views with Tab/Enter, verify heading announcements, form labels, live status (`#consultReadiness`, `#providerStatus`, `#talentStatus`), and chart data tables. |
| `#2` | Rendered GitHub README Gold & banner sign-off | Inspect the rendered `README.md` on GitHub desktop and mobile, confirm `docs/assets/boardroom-banner.svg` approval, and run a newcomer first-use walkthrough. |
| `#1` | W1 umbrella sign-off | Confirm `#7` and `#2` dispositions above. |
| `#18` | Optional authorized live provider smoke & release disposition | Supply a local OpenRouter or Anthropic key via `Start-C-Suite.cmd` or `.env`, run a bounded fictional consultation, verify usage/cost receipts, and record principal release approval. |
