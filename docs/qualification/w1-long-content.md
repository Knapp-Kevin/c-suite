# W1 long-content containment follow-up

Base `630959301f61667d0470eae91e27e95385cd8159`. Actual Chromium 144.0.7559.96, reduced source-derived CSS/markup fixture at 1280x900 and 390x844. Relevant declarations copied in cascade order from public/style.css (blob `7e42407732e2f4ea83cab79328609251d255ff16`); representative markup for workspaceIdentity, deletionPreview, reassessmentLabel and recoveryView derived from actual index.html/app.js. The reassessment and recovery cases use the generic content-view width, not the complete chat DOM. No actual deletion, reassessment, replay, HTTP request or real data. No full-app acceptance.

The previous heading fix did not cover other dynamic text surfaces. A long name can overlap the adjacent content even if the document width check passes; the deletion preview and long requirement or recovery payload can force document overflow. Test inputs: 100 W characters for the organization name (with a representative UUID for deletion), 400 W characters for a requirement (the current need limit), and a fictional JSON recovery payload with 1,000 W characters. The correction wraps text without truncating or concealing it, and preserves whitespace/newlines in recovery preformatted content.

| Surface | Viewport | Before element scroll width / client width | After | Before document width | After |
| --- | --- | ---: | ---: | ---: | ---: |
| Workspace identity | 1280 | 1116 / 197 | 197 / 197 | 1280 | 1280 |
| Deletion preview | 1280 | 1354 / 954 | 954 / 954 | 1632 | 1280 |
| Reassessment label | 1280 | 5208 / 954 | 954 / 954 | 5486 | 1280 |
| Recovery view | 1280 | 8521 / 954 | 954 / 954 | 8799 | 1280 |
| Deletion preview | 390 | 1354 / 358 | 358 / 358 | 1370 | 390 |
| Reassessment label | 390 | 5208 / 358 | 358 / 358 | 5224 | 390 |
| Recovery view | 390 | 8521 / 358 | 358 / 358 | 8537 | 390 |

Seven visible adverse baseline failures reproduced; seven corrected visible cases passed. Workspace summary is intentionally hidden at 390 by existing CSS, not counted as a visible pass. Full browser harness long-name regression now checks sidebar element containment in addition to document and heading bounds. This integrated regression is authored, NOT_RUN. No change to authorization, recovery semantics, data lifecycle or inference. No issue closure, Actions, deployment or live inference.
