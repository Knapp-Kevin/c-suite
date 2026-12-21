# Stage 1 Tauri v2 (Rust) Desktop Shell (#17)

Status: **Stage 1 source hardened; previous Windows Rust tests/build passed at `56cd5f6`. Current native execution and release build are WDAC-blocked; the scripted staged-package lifecycle passed, but signed native installation and safe upgrade/uninstall acceptance remain open.**

## Architecture & Stage 1 Hardening

- [src/anthropic-models.json](../../src/anthropic-models.json): single canonical default Claude catalog shared by [src/providers.mjs](../../src/providers.mjs) and [src-tauri/src/lib.rs](../../src-tauri/src/lib.rs) (`include_str!`).
- [src-tauri/Cargo.toml](../../src-tauri/Cargo.toml): Tauri v2 (`tauri = { version = "2", features = ["dynamic-acl"] }`, `keyring = "3"` with `windows-native` feature, `serde`, `serde_json`).
- [src-tauri/tauri.conf.json](../../src-tauri/tauri.conf.json): `1280×900` main window (`390×700` minimum), loopback CSP, `withGlobalTauri: true`, and pinned `bundle.resources` (`../src`, `../public`, `../agents`, `../skills`, `../presentation`, `../package.json`).
- [src-tauri/capabilities/default.json](../../src-tauri/capabilities/default.json): static `core:default` capability only (no wildcard `remote.urls` loopback grant; exact single-port `http://127.0.0.1:<bound_port>` capability is registered at runtime via `CapabilityBuilder` only after authenticated readiness).
- [src/server.mjs](../../src/server.mjs) & [src-tauri/src/lib.rs](../../src-tauri/src/lib.rs):
  - Child-owned ephemeral port binding (`PORT=0`), eliminating the reserve/release/rebind race.
  - Mutually authenticated readiness handshake: Node prints `C_SUITE_READY {"port":...,"pid":...}` and verifies `x-csuite-ready-probe` in constant time (`timingSafeEqual`) on `GET /api/ready`, returning `{ ok: true, pid, readyToken }` for Rust verification.
  - Every IPC command (`desktop_status`, `save_provider_key`, `delete_provider_key`, `set_paid_models_policy`, `desktop_diagnostics`, `load_desktop_profile`, `save_desktop_profile`, `delete_desktop_profile`) validates `window.label() == "main"` and exact single-port origin `is_authorized_origin(window.url(), bound_port)`.
  - Explicit paid-provider policy (`app_local_data_dir()/desktop-policy.json`, default `allowPaidModels: false`): saving an Anthropic key in Windows Credential Manager never implicitly enables `ALLOW_PAID_MODELS`.
  - Ephemeral-origin profile continuity: non-secret officer assignments persist in `app_local_data_dir()/inference-profile.json` via strict schema validation (`validate_inference_profile_json`), never storing credentials or paid/sharing consent.
  - Bundled resource/sidecar resolution (`resolve_backend_runtime`) preferring `resource_dir/src/server.mjs` and `resource_dir/runtime/node.exe`, with `C_SUITE_NODE_BIN` override and dev-checkout fallback; staged deterministically with [tools/stage-tauri-bundle.mjs](../../tools/stage-tauri-bundle.mjs) (`runtime-manifest.json` SHA-256).
  - Redacted stdout/stderr diagnostics ring buffer (`redact_secrets`), surfaced progressively in `#desktopDiagnosticsPanel` (`#refreshDesktopDiagnostics`), and Windows Job Object (`JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`) + `RunEvent::ExitRequested` / `RunEvent::Exit` cleanup.

## Local build & run commands

```sh
cargo test --manifest-path src-tauri/Cargo.toml
cargo run --manifest-path src-tauri/Cargo.toml
```

- [tests/desktop-lifecycle-e2e.test.mjs](../../tests/desktop-lifecycle-e2e.test.mjs): **PASS** — executes `tools/stage-tauri-bundle.mjs`, launches the staged `runtime/node.exe` sidecar with `PORT=0` and `ALLOW_PAID_MODELS=0` + `ANTHROPIC_API_KEY`, verifies authenticated `/api/ready`, confirms `allowPaid: false` and `403` on `/api/models?provider=anthropic`, verifies cross-origin `403` rejection, persists an organization and knowledge source across ephemeral-port restart, verifies SQLite backup/restore continuity via `tools/workspace-recovery.mjs`, and executes [tools/install-desktop-win.ps1](../../tools/install-desktop-win.ps1) (`install` → `upgrade` → `uninstall`) preserving the user's SQLite profile.

## Observed host block & Edge (WebView2) / UIA verification (2026-12-18)

On Windows (`rustc 1.99.1`, `cargo 1.99.1`, `stable-x86_64-pc-windows-msvc`):

- Previous clean `cargo test` (`10/10` PASS) and `cargo build` (`dev`) succeeded at `56cd5f6`; after adding `C_SUITE_APP_DATA_DIR` isolation in `src-tauri/src/lib.rs`, executing newly compiled unsigned `.exe` binaries (`c_suite_lib-*.exe`, `cargo build --release` build scripts, and `src-tauri/target/debug/c-suite.exe`) is **blocked on this host by Windows Application Control (`os error 4551`)**.
- Independent signed **Microsoft Edge `159.0.4402.70`** (WebView2 Blink/V8/WebGL2/UIA engine) + live **Windows `UIAutomationClient`** (Narrator accessibility API) qualification via [tools/qualify-edge-uia.py](../../tools/qualify-edge-uia.py): **PASS** (`edge-uia-receipt.json`, `documentCount: 1`, `buttonCount: 40`, all 9 executive buttons and workspace controls exposed in Windows UIA).

Signed native `.exe`/`.msi` installation and interactive `c-suite.exe` launch/shutdown remain **OPEN** for `#17` on a signing or WDAC-exempted build host. Do not infer signed `c-suite.exe` IPC behavior from Node contract tests.

## Adversarial installer review at `f807bab` and remediation (2026-12-18)

Source inspection of `tools/install-desktop-win.ps1` at `f807bab` found material lifecycle safety gaps (missing ownership validation, incomplete pre-mutation payload/hash validation, non-transactional upgrade, and unguarded path/reparse handling).

These installer safety defects have now been remediated:
- [tools/stage-tauri-bundle.mjs](../../tools/stage-tauri-bundle.mjs) emits `runtime-manifest.json` `schemaVersion: 2` (`productId: "com.csuite.boardroom"`) with a complete sorted `files` inventory (`path`, `bytes`, `sha256`) and refuses symlinks/reparse points.
- [tools/install-desktop-win.ps1](../../tools/install-desktop-win.ps1) canonicalizes paths, refuses drive/system/user roots, refuses reparse points across ancestors/sources/targets, refuses overlapping source/destination paths, validates every staged file's byte length and SHA-256 before mutation, writes/verifies `.c-suite-install.json` (`productId` + `manifestSha256`), performs transactional upgrades via sibling staging and backup with automatic rollback on failure, and constrains uninstall to authenticated product-owned `managedItems` while preserving unrelated files and external SQLite data.
- [tests/installer-safety-win.test.mjs](../../tests/installer-safety-win.test.mjs): **PASS** on Windows disposable `tmpdir` fixtures covering unsafe roots, NTFS junctions, overlapping paths, unrelated non-empty directories, tampered ownership markers, 1-byte corrupt and missing staged payloads, `-SimulateFailureAfterBackup` rollback, upgrade, and product-owned uninstall preserving `user-note.txt` and external `workspace.sqlite`.

Signed native `.exe`/`.msi` installation, WDAC-exempted `c-suite.exe` execution, and embedded WebView2 launch/shutdown remain **OPEN** for `#17`. The browser source launcher is unaffected.

## Installed Windows check for #17 and #13

Run in an interactive, disposable Windows account with an empty C-Suite credential store, a supported Node runtime, Windows PowerShell, WebView2 and a complete source checkout matching the approved Windows build. Use an executable permitted by existing host policy. Obtain its SHA-256 from the approved build record independently. The digest check alone cannot establish publisher trust. The runner does not sign binaries or modify Windows policy.

```powershell
node tools/qualify-native-win.mjs "C:\approved\c-suite.exe" $ApprovedSha256 --voice
```

The runner stages a fresh directory, installs into a unique temporary location and checks the installed executable and Node hashes. It looks for the installed Node child listening only on IPv4 loopback, a WebView2 child and the Consult and Settings buttons through Windows UI Automation. Readiness timing includes polling and PowerShell startup. It writes a fictional organization and source through the installed service. With `--voice` it then waits for you to close the first window. Omit the flag for automated window closure.

1. Start Narrator or NVDA and record the Windows, WebView2, screen reader and local voice host versions. Connect the approved local Sonic Rift service through Settings. Use a session token if required and keep it out of the evidence.
2. In Workspace list saved workspaces and open **Desktop exercise**. In Consult expand **Optional local voice**, load voices, review all assignments, choose manual playback and give session consent. Enable voice. No inference key or consultation is needed.
3. Navigate by keyboard to **Test all nine voices**. Press Enter. Verify each audible identity matches the visible caption and highlighted officer, voices never overlap and the screen reader does not echo the caption over speech. Confirm focus returns to Mute. Repeat and press Space on Stop mid-sample. Verify immediate silence and no subsequent speaker. Repeat with Mute, then unmute and verify no replay. Disable and verify consent clears.
4. Record failures, unexpected announcements and focus changes. Close the window normally. Repeat in a separate run for the other screen reader. Keep observations separate from the machine receipt.

After normal exit the runner checks sidecar termination, exercises a same-build upgrade, forcibly ends only its own second application instance, verifies recovery on the third launch and checks the closed database hash across uninstall. The temporary directory retains the receipt and isolated profile for review. Clean up that directory after review. Failure may leave the temporary install for diagnosis.

A passing receipt covers only those machine checks. Voice stays unverified in the receipt. A different-version upgrade, distribution signature review, comparative performance and human accessibility acceptance require separate evidence. A bare staging run without `--exe` remains a sidecar fixture. When supplied, the executable must exist and be nonempty. Always stage into a fresh or empty directory.
