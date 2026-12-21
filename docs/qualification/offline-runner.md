# Offline W1 qualification runner

Run from a clean committed checkout with Node 22.13+ and Git. The optional developer compiler remains TypeScript 5.8.3. README mechanical gates require trusted locally installed Python 3.9+; the browser gate additionally requires Playwright with Chromium. Install them using your organization's approved tooling; the runner never installs dependencies or bypasses browser policy. Optional environment settings: C_SUITE_TSC_JS, C_SUITE_PYTHON (interpreter path), C_SUITE_CHROMIUM (browser executable).

```sh
npm run qualify:w1
```

The runner binds evidence to the exact Git HEAD and checks for source drift. It executes browser JS syntax, native Node tests (including recovery and synthetic transport/provider tests), the initial strict type gate, pinned README Architect local navigation and Gold profile mechanical checks, and an actual browser journey when available. It does not load .env, forwards only an explicit environment allowlist, clears provider keys and disables paid inference. Browser seed data is fictional, temporary and isolated; external browser requests are denied. Existing native tests remain responsible for their own synthetic dependencies and temporary files. This is not an OS-level network sandbox. Use a trusted checkout, tools, local filesystem and local account.

The browser journey checks nine officers, no-key readiness, all six views at 1280x900 and 390x844, Tab/Enter navigation, scoped documents and decisions, unsaved edits/filtering, principal approval, chart table values, archive, downloaded transcript and second organization isolation. It does not substitute for all keyboard, assistive-technology, live-browser streaming, provider-sharing, restart or recovery journeys. Browser startup/navigation failure is not a pass.

Each run creates an exclusive ignored local/w1-* directory with separate stdout/stderr logs and a JSON receipt (commit, Node/OS, status, exit/signal, elapsed time, log SHA-256). Digests support integrity checking, not independent attestation. Missing browser/tool dependency and explicit browser policy denial are BLOCKED, unexpected failure or timeout is FAIL. Exit 1 means failure; exit 2 means incomplete acceptance. Actual README render/independent reader acceptance, live-provider, independent quality, privacy review and principal-release remain BLOCKED by design; the offline runner never awards a release or closes issues. Review the outputs and existing release ledger; use the separately authorized provider smoke and context-evaluation protocols for live gates. Logs may include fictional workspace content and local paths; keep local until reviewed.

## Implementation evidence

Native Node 22.16.0: three runner-helper tests pass; prior targeted native bundle plus these tests passes 41/41. The existing targeted bundle uses actual storage and provider modules with synthetic library and meeting orchestration in HTTP tests. Runner CLI exercised against a deliberately small committed local fixture checkout: native and syntax PASS, missing fixture type script FAIL, simulated browser BLOCKED, release gates BLOCKED, overall FAIL and exit 1; log digest readback verified. A dirty checkout rejected with exit 1. This is a runner test, not full repository qualification.

Python browser script compiled successfully. Actual launch against the isolated native HTTP harness seeded disposable data and started the server; Chromium denied local navigation (ERR_BLOCKED_BY_ADMINISTRATOR), exit 77. No browser journey assertions executed. Python Playwright 1.57.0 in the local test environment. Do not bypass the administrator restriction. Full checkout and actual browser remain open. No live inference, real business data or Actions.

Exact candidate blobs:
- tools/w1-gates.mjs c79beacb3a685756f570621244bf19e95c9fe09c
- tools/qualify-w1.mjs db24e903b4c638cc21502dae6b763820bef7ac8a
- tools/qualify-browser.py 667ac04c444d6c4cf282d97c5b92da91a25f67dd
- tests/w1-gates.test.mjs bf5e49b22516ae47beb98cfd55b30401e7ab333d

## Local README qualification integration (#2)

The hosted workflow contains both README Architect checks, but the original offline runner omitted them. The successor runs the same exact pinned script paths and arguments with Python `-B` and the existing scrubbed environment. Both documentation gates execute even if native tests fail. Missing Python is BLOCKED, nonzero script exits are FAIL, and both produce SHA-256-bound stdout/stderr logs. A distinct readme-reader gate remains BLOCKED for actual render, reader first success and independent Gold acceptance. A mechanical PASS does not award Gold.

Native Node 22.16.0: 3/3 existing runner helper tests and 2/2 new runner integration tests passed (5/5, no skips). Both new tests failed on the original exact runner because readme-local was absent. The tests create disposable committed Git repositories with synthetic Python checkers, browser exit 77, compiler and native test fixtures; actual subprocesses verify argument and credential boundaries, bytecode suppression, both documentation gates, missing Python, nonzero profile failure independently of native failure, blocked reader gate, commit identity and log digest readback. Overall exits 2 (incomplete) and 1 (failure) were observed. These are runner integration results, not actual README Architect script results or full-checkout acceptance. Exact tested blobs: runner `2abe5855129256c8dd15fcd8907170fdcac7cae1`, integration tests `33551401d64c5f3f3a0a3afee4a478c5a5ad5798`. No Actions, live inference or policy bypass. Complete checkout remains unavailable in the connector fixture environment.

## README Architect HOLD semantics correction

The pinned profile_acceptance.py blob `1a9c53db677d1df43d692fc46820265ecf011ffc` explicitly exits 1 even when its JSON quality_status is HOLD with zero failed checks; the profile is intentionally incapable of approving editorial quality. Treating that outcome as a technical failure was incorrect. The local runner now maps only a well-formed Gold zero-failure HOLD receipt with consistent nonapproval fields and non-failing checks to BLOCKED; FAIL, malformed JSON, unexpected exits (including 0), timeout and signals remain FAIL. Missing Python is still BLOCKED. Raw stdout/stderr and actual exit code are preserved. Banner alt text and profile inventory now both include the project name as required by the pinned banner identity predicate; SVG bytes and digest are unchanged.

Native Node 22.16.0: 5/5 targeted runner/helper tests passed, no skips; the updated integration regression failed against the original runner on HOLD classification, then passed. Disposable Git checkout and synthetic profile output exercise valid HOLD, FAIL, malformed receipt, unexpected exits 0 and 2, missing Python, native failure and log integrity. This does not constitute actual pinned checker execution. Exact tested blobs: helper `74884eea138c861daa65b55ef94f709e4b544e54`, runner `192d7ff64e0a2cc7bf2928af3236991bf59ab94f`, tests `f81adc3c823fbe7d0aebb1e6a067aa9f625e5969`. No Actions or live inference.

## Surgical browser Work handoff

The optional `python -B tools/qualify-browser.py --capture` mode collects screenshots during the existing two-viewport/six-view journey, after loading the synthetic A workspace. No second application launch is needed. Evidence stays in an exclusive ignored local/browser-* directory. Python compilation, CLI help, exclusive directory creation and symlink rejection verified locally against exact candidate blob `c46577ab3d44c445d33e11739a050b66370d4495`. Browser screenshot capture and modified ordering remain NOT_RUN against the actual application; administrator navigation restriction has not been bypassed. See [bounded Work handoff](browser-work-handoff.md). No Actions or live inference.

## Synthetic consultation browser gate

After the offline browser passes, the runner executes `python -B tools/qualify-synthetic.py` as a separate gate. It uses a temporary SQLite database, a fictional credential and the existing Node provider fixture, which replaces provider fetch calls locally. No provider setup or live inference is required. Playwright blocks non-loopback requests and service workers.

At 1280×900 and 390×844 the test creates a workspace and knowledge source through the UI, stops a pending consultation, requests a document, then drops a completed HTTP response before the page can read it. Two read-only replays must return identical results with a substantive synthetic answer and no officer errors. The conversation must remain unchanged during replay. The fixture call log must contain exactly three attempts and one cancellation per viewport. The exported draft must identify the selected executive, workspace and source revision. The test covers local behavior only. It cannot establish provider billing, real cancellation, advisory quality or screen-reader usability.

### First-use browser gate

The first-use gate honors C_SUITE_CHROMIUM and records the browser version
and launcher command. Windows exercises Start-C-Suite.cmd. Other platforms
exercise node tools/start-api.mjs --app. Neither path launches embedded Tauri.
To repeat the test separately, use a fresh output directory under local/.

```sh
python -B tools/qualify-first-use.py --out local/first-use-check
```

Each viewport checks Daniel's default free route, then the council's Daniel
and Alex routes against the loopback provider logs in order. Six calls in
aggregate cannot compensate for an incorrect per-viewport route. No external
provider quality, billing or Windows accessibility claim follows from this test.
