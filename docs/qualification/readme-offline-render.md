# README offline rendered reader-experience review

Base `97f360a74db7515edb5271cea1c91f3b8c64da01`, issue #2. Method: pinned Repository README Architect 1.0.0 Gold UPLIFT; reviewed the applicable quality contract and checker disposition logic. Primary reader task unchanged: understand the product and run a local source checkout. Same-agent review, not independent reader acceptance.

## Source identity and preservation

- Baseline README Git blob `3ba8722f06d665c0e2c8cdd62680ee22e77819af`; locally reconstructed complete bytes independently matched.
- Corrected README Git blob `8c860f8a3e4ae370f6a9cb86b9b344662ebb30f7`; exact locally rendered candidate.
- Original banner Git blob `456672b5b7702c99ad8be6bd4de34efe52ad8357`; SHA-256 `1cc74adcee6575c28f37acb531d0693afb862e4e8c68584ee2aeb56bf6944396`; unchanged.
- All original paragraphs, headings, links, code, tables, caveats and authority boundaries retained. The general business-problem paragraph moves below the product, principal authority, new start links and source-candidate status. Two direct in-page first-use links added. Reversing the relocation and addition reproduces the exact baseline. No asset approval or release claim inferred.

## Actual offline browser observations

Chromium 144.0.7559.96, MarkdownIt 4.2.0 CommonMark with tables, locally authored GitHub-like CSS and generated heading IDs. External badge images replaced with literal alt labels; original banner bytes embedded as a data image. No external requests. File URL navigation was blocked by administrator policy; no attempt to override it. The separate offline markup preview was rendered with Playwright set_content. This is not the GitHub repository page or the full application. CSS and badge appearance are not GitHub evidence.

| Observation | 1280x900 | 390x844 |
| --- | --- | --- |
| Baseline and candidate document width | 1280 | 390 |
| Candidate banner loaded, alt names C-Suite | PASS | PASS |
| Candidate heading order, single H1, 17 headings | PASS | PASS |
| Candidate internal fragment targets | 11/11 | 11/11 |
| Three tables with two header cells each | PASS | PASS |
| Quick-start fragment keyboard activation | PASS | PASS |
| Two new first-use links visible and keyboard activated | 2/2 | 2/2 |
| External requests | 0 | 0 |

The first-use links begin at y=570 desktop and y=594 mobile; the mobile second link wraps to two lines and ends at y=635, within the 844px viewport. Both were activated by keyboard and reached the expected fragment. The next Tab after the quick-start contents link reached the local server link on desktop and the scrollable clone command block on mobile. At mobile width, the clone and architecture code blocks scroll internally (458 and 482 CSS px content, 358px containers), not the page. The initial next-Tab assertion assumed only link or table region focus; it was corrected to recognize the actual focusable PRE rather than treating a scrollable code block as a defect. No claim of complete keyboard or screen-reader conformance.

Visual inspection of the baseline and corrected opening at both sizes confirms the product and authority now precede the generic problem statement, with first-use links visible on the initial mobile screen. The small banner subtitle is not relied on for instructions; equivalent meaning is in ordinary text. No banner modification.

Repository tree/heading audit of baseline: 44 relative link occurrences, 40 unique targets, 14 fragment occurrences, zero missing; candidate adds two existing in-page targets verified in the actual rendered DOM. Nine external URL occurrences were not fetched. Prior pinned mechanical checker zero-failure HOLD remains historical, not a current-head run.

Local raw evidence SHA-256 (not committed binary captures):
- Candidate render results JSON: `bd6bb7d0bdcd531294e9dbe3f4b1957238e8388946b500c51e3885c946e56b68`.
- Probe script: `b56748b56f7f0c6a23e8105aba9d4ebf12af36ad22adddbacdc4633140bffc77`.
- 390 top before: `f1e60f4d363eb60d9d2def12038e5a211f3c53a0534f1f75ebe42868264a4514`; after: `73df5abdbcf4877f993c250d9e70993c9f392d483a69cd3afe62cd1055ea278c`.
- 1280 top before: `3fc6c3f83c6bca19b8deeb1db0f20c2c209572cf6e49b43fbde2e3cd90817133`; after: `e6bf9fd751894fcd5d30207cb882acc73badf22ace23966d09367b3fd0a2ab1f`.

## Disposition

Bounded offline render and same-agent editorial correction PASS. Actual GitHub rendering, external badges, independent reader acceptance, formal banner approval, current-head pinned mechanical checks and full clean-checkout reader journey remain HOLD/NOT_RUN. Prior observed offline onboarding evidence is retained. Live first consultation and observed model work-product quality remain deferred under the owner amendment. Gold remains HOLD. No issue closure, Actions, live inference, deployment, production approval or new runtime dependency.
