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

## Adversarial installer review at `f807bab`

Source inspection of `tools/install-desktop-win.ps1` found a material lifecycle safety gap. The script accepts a caller-provided InstallDir and recursively removes it on uninstall without authenticating ownership, rejecting unsafe roots/ancestor paths, or verifying that it is a C-Suite installation. Upgrade removes and replaces each existing directory before the complete staged payload has been validated. The script checks only manifest presence, not payload integrity. A missing staged item, corrupt payload, or copy failure can leave the previous installation damaged; a misdirected uninstall can delete unrelated files. The successful scripted fixture does not establish safety under those conditions.

Before wider use, require canonical non-reparse install/source paths and a validated installation ownership marker; refuse unsafe roots, source/destination overlap and unrelated directories; validate the complete staged payload and hashes before mutation; prepare and verify the replacement in a sibling staging location, retaining/restoring the prior installation on failure; constrain uninstall to authenticated product-owned contents while preserving the separate workspace. Exercise adversarial disposable-directory tests on Windows (wrong target, malformed/missing marker, incomplete/corrupt staging, overlap, failed upgrade, preservation of unrelated files/data). Do not run the current prototype installer against valuable data. The browser source launcher is unaffected. This is source-reviewed, not a reproduced Windows destructive failure; #17 remains open.

The Edge receipt is from the standalone signed Edge browser, not an embedded Tauri WebView2 host. Windows UIA tree inspection is not an interactive screen-reader speech test.
