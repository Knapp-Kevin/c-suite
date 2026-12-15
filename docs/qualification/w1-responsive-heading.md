# W1 responsive heading correction

Base: `1800cb19e65c897c545b3d659dd2125add012d71`. Issues #4 and #7. The source-derived heading/layout probe used actual Chromium 144.0.7559.96 via Playwright in the local container. This is a reduced markup/CSS fixture, not the full private application, not the six-view acceptance harness, and not assistive-technology evidence. No navigation policy bypass, live inference, Actions, deployment or production approval.

The application accepts a 100-character organization name and inserts it into #roomName using textContent (saved workspace and transient session). The existing flex heading has an automatic minimum size on its title wrapper. A valid unbroken name therefore forces the title and New meeting control beyond the available width. The source-derived probe used the exact heading markup from public/index.html (blob 8933a1e2aa74ec9f4639226747811173c5ebaa5f) and relevant layout declarations from public/style.css (blob 9456b6739fb0ec1e737a275a159fcbb02f7bc29d), in cascade order. Other markup and unrelated CSS were omitted. The fixture applied the name plus " workspace" to the title, matching the saved-workspace path.

| Actual viewport | Input | Before document width | After document width | Corrected result |
| --- | --- | ---: | ---: | --- |
| 1280x900 | Example Company | 1280 | 1280 | PASS |
| 1280x900 | 100 W characters | 3266 | 1280 | PASS |
| 390x844 | Example Company | 390 | 390 | PASS |
| 390x844 | 100 W characters | 2463 | 390 | PASS |

Both adverse baseline cases failed. All four corrected cases passed the document width, heading button containment and title scroll-width checks. At 1280, the adverse button right edge changed from 3265.69 to 733 CSS px; at 390, from 2463.48 to 374 CSS px. The correction allows title wrappers to shrink and wrap unbroken text, while keeping the room heading action from shrinking. No text truncation or overflow masking. The ordinary name cases remain passing.

The full browser harness now exercises the 100-character name through the actual transient-session UI at both required viewports before the existing saved-workspace journey. That new integrated regression is authored, NOT_RUN. Full private checkout, complete six-view screenshots and interaction, broader keyboard/assistive technology, README render/reader acceptance and current-head native suite remain outstanding. Earlier passing evidence is retained. No issue closure or ratchet reduction.
