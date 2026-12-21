# W1 Owner Sign-Off Checklist

All executable offline W1 gates (`types`, `syntax`, `native`, `readme-local`, `browser` at `1280×900` and `390×844`, `synthetic-browser`, `source-integrity`), two-viewport automated accessibility checks (`tools/qualify-a11y.py`), and Windows NTFS ACL storage tests (`tests/workspace-file-win32.test.mjs`) were reported passing in the Windows qualification increments recorded in [delivery-ledger.md](delivery-ledger.md); this is not a fresh execution receipt for the current Tauri source.

Current remaining sign-offs (2026-12-18): #7, #12 and #16 are verified closed COMPLETED on scoped browser/AXTree evidence, not actual screen-reader acceptance. Preserve the outstanding actual assistive-technology requirement under the existing cross-lane #18 and #1 build disposition; no reopening or gate waiver implied.

| Issue | Remaining owner/manual gate | How to verify |
|---|---|---|
| `#18` / `#1` | Manual screen-reader pass (Windows Narrator or NVDA) | Start `npm start`, navigate all 6 views with Tab/Enter, verify heading announcements, form labels, live status (`#consultReadiness`, `#providerStatus`, `#talentStatus`), and chart data tables. |
| `#2` | GitHub mobile layout | Desktop GitHub, local mobile reflow, owner banner approval and adversarial first use completed. See [review](../readme-qualification.md). Confirm the hosted mobile layout or record owner disposition. |
| `#1` | W1 umbrella sign-off | Confirm retained #2 and applicable #18 build criteria; review actual assistive-technology results. |
| `#18` | Deferred live provider smoke & release disposition (separate authorization required) | Supply a local OpenRouter or Anthropic key via `Start-C-Suite.cmd` or `.env`, run a bounded fictional consultation, verify usage/cost receipts, and record principal release approval. |

Desktop-native sign-off is separately tracked by [ADR-016](../adr/adr-016.md) / #17. No live provider, production or paid activation authorization is inferred.
