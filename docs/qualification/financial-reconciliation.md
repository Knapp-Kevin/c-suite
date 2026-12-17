# Financial reconciliation

The Organization view provides a temporary offline statement tie-out before a Daniel CFO consultation. Use a consistent reporting period, reporting unit/currency scale, cash definition and aggregate statement references. The input supports nonnegative reported revenue, expenses, assets, liabilities and cash; signed other net income, net income, equity and cash movement. Numeric inputs are limited to one billion reporting units, at most two decimal places; blank is unknown, zero is known. The four arithmetic identities are:

- Reported net income minus (revenue + other net income − total expenses including tax).
- Reported total assets minus (liabilities + equity).
- Reported closing cash minus (opening cash + operating + investing + financing + other movements, including FX).
- Reported balance-sheet cash minus reported closing cash.

All arithmetic is integer hundredths of the stated reporting unit; no floating-point intermediate or missing-value imputation. Mismatch outranks unknown and produces HOLD_MISMATCH; otherwise missing operands produce HOLD_UNKNOWN. All equal identities still yield REVIEW_REQUIRED. The worksheet is deliberately a simplified identity check, not a comprehensive financial model, a validator of accounting treatment, currency conversion, reporting-period alignment or statement provenance; those remain human review obligations. Use signed movement totals and explicit zero for a confirmed absence. Unsupported statement shapes require separate analysis.

The action prepares a single unsent Daniel consultation with the existing full core stack including statement-variance-reviewer v1.1.0. Exact diagnostic values, difference sign convention, basis and uncertainty are included. No automatic write, transfer, posting, filing, payment or investment decision. Source references are unverified observations. User must explicitly send; local record cleared during workspace transitions with existing unsaved-work guard. Keep private account data out of this shared workspace.

Skillz index candidate accounting-finance v1.0.1 at tree `de4a7d6324e6dba596570746a0d9e99d89f1707b` inventories 36 files (254,853 bytes), including Python checks and test code; not imported or executed. Complete source review, rights, route selection, executable isolation and behavioral qualification remain pending. The local identity check relies on independent arithmetic, not an unreviewed imported package.

## Qualification

188/188 native tests across 31 scoped files, including two new tests of the actual app and real library/meeting transport. Test matrix covers matched negative equity, nonzero signed movements, one-cent cross-statement discrepancies, zero vs missing, mismatch precedence, missing basis, invalid number/precision/range, stale context and recovery guards, unsaved artifact preservation, exact transported diagnostic JSON and reset during organization switch. Synthetic reply is scripted, not evidence of model behavior. JavaScript syntax and Python browser harness compilation PASS; actual desktop/mobile browser journeys NOT_RUN (missing Chromium backing executable); no integrated, screen-reader or live provider qualification.
