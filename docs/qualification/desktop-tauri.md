# Stage 1 Tauri v2 (Rust) Desktop Shell (#17)

Status: **Stage 1 source hardened; `cargo test` (10/10) and `cargo build` PASS on Windows (`rustc 1.99.1`, `cargo 1.99.1`, `stable-x86_64-pc-windows-msvc`). Signed installer/upgrade/uninstall lifecycle remains open.**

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

- [tests/desktop-lifecycle-e2e.test.mjs](../../tests/desktop-lifecycle-e2e.test.mjs): **PASS** — executes `tools/stage-tauri-bundle.mjs`, launches the staged `runtime/node.exe` sidecar with `PORT=0` and `ALLOW_PAID_MODELS=0` + `ANTHROPIC_API_KEY`, verifies authenticated `/api/ready`, confirms `allowPaid: false` and `403` on `/api/models?provider=anthropic`, verifies cross-origin `403` rejection, persists an organization and knowledge source across ephemeral-port restart, and verifies SQLite backup/restore continuity via `tools/workspace-recovery.mjs`.

## Native Cargo verification (2026-12-18)

On Windows (`rustc 1.99.1`, `cargo 1.99.1`, `stable-x86_64-pc-windows-msvc`):

- `cargo test --manifest-path src-tauri/Cargo.toml`: **PASS** (`10 passed; 0 failed; 0 ignored` across `src/lib.rs` and `src/scenario_cashflow.rs`, including `checks_authorized_origin_strictly`, `redacts_secrets_and_prefixes`, `parses_ready_announcement_safely`, `validates_inference_profile_and_rejects_secrets_or_consent`, and all Stage 2 cash-flow parity tests).
- `cargo build --manifest-path src-tauri/Cargo.toml`: **PASS** (`dev` target built cleanly).

Installed Windows lifecycle (`install`, interactive WebView2 launch/shutdown, `upgrade`, `uninstall`) and code signing therefore remain **OPEN** for `#17`. Do not infer installed lifecycle behavior from unit or Node contract tests.
