# Analytical visualization qualification

Source baseline: `441b9348c78091c22df06bad1bdb7fac77e9a660`. Tracking: #8, #18.

The actual artifact validator and strict JSON parser, browser renderer and repository test bodies were exercised in a JavaScript fixture environment. All 117 assertions passed across eight test scenarios: 34 validator assertions across five scenarios, 83 browser DOM assertions across three scenarios (including 14 for the new geometry and tables). The new types are scatter and part-to-whole pie rendered as donut. Previous line/bar, document and decision contracts remain compatible. Numeric scatter x and y values are separate; null y is not zero. Pie accepts at most twelve complete nonnegative parts with a positive total, computes shares, and displays exact inputs alongside rounded percentages. No model-generated graphics code or new dependency.

Exact source blobs: validator `a8ed0074ef21ec2d9c0c52f36551863e2ed3ea7e`; browser app `da48d0be5f3b2f4a667968c8af46d71464d505c2`.

Scope limitations: synthetic DOM and API responses, custom assertion adapter, not a native Node full-suite or real browser test. Native chart rendering, SVG visual appearance, accessibility inspection, model-specific artifact quality, and stacked/waterfall support remain open. Numerical validity is not verification of source facts or the meaningfulness of a composition. No GitHub Actions used.

## Successor: stacked and waterfall

Source `ad65e5705f4c152732b772944b12322c10a645be`: 142/142 JavaScript fixture assertions passed across ten scenarios (46 artifact validation, 96 browser DOM). Stacked charts require 2–8 nonnegative same-unit series, and waterfall computes the closing balance from bounded signed integer changes, including negative crossings. Exact data tables and derived totals are visible. All six starter templates are implemented; the real browser and live model gates remain outstanding.

## Issue #8 closure candidate: all six templates and exact export

Successor adds named accessible data tables, a directly testable export serialization path, and adversarial fixtures for all six chart templates. Actual validator/parser and browser renderer/test bodies passed 453/453 assertions across 20 scenarios (88 validator assertions; 365 browser fixture assertions). Verified zero/missing distinction, deterministic finite geometry, signed integer waterfall, complete nonnegative composition, inert hostile label/source text, rejected arbitrary URL/expression/script/HTML/total fields, named tables with scoped column headers, exact normalized data in exported transcript. Synthetic DOM and API only; no real browser or live-provider acceptance claimed. #8 covers deterministic contract and fixture acceptance; actual browser visual/screen-reader and live-model work remains explicitly tracked by #7/#18. No runtime dependency, no Actions.
