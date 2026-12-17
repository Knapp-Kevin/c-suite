# Stage 1 Tauri v2 (Rust) Desktop Shell (#17)

Status: **Source scaffolded; native Windows compilation BLOCKED by host Application Control (`os error 4551`).**

## Architecture

- [src-tauri/Cargo.toml](../../src-tauri/Cargo.toml): Tauri v2 (`tauri = "2"`, `keyring = "3"` with `windows-native` feature, `serde`, `serde_json`).
- [src-tauri/tauri.conf.json](../../src-tauri/tauri.conf.json): `1280×900` main window (`390×700` minimum), strict loopback CSP, no `withGlobalTauri`.
- [src-tauri/capabilities/default.json](../../src-tauri/capabilities/default.json): least-privilege `core:default` capability only (no shell plugin).
- [src-tauri/src/lib.rs](../../src-tauri/src/lib.rs):
  - Ephemeral loopback port (`127.0.0.1:0`) and hidden Node backend spawn (`CREATE_NO_WINDOW` on Windows, zero terminal window).
  - Windows Credential Manager secret storage (`c-suite-boardroom` service for `openrouter` and `anthropic` keys) via scoped IPC commands (`desktop_status`, `save_provider_key`, `delete_provider_key`).
  - Dedicated persistent SQLite profile under `app_local_data_dir()` (`workspace.sqlite`), or `C_SUITE_DB_PATH` override.
  - Clean child process teardown on `RunEvent::Exit`.

## Local build & run commands

```sh
cargo test --manifest-path src-tauri/Cargo.toml
cargo run --manifest-path src-tauri/Cargo.toml
```

## Observed host block (2026-12-17)

On Windows (`rustc 1.99.1`, `cargo 1.99.1`, `stable-x86_64-pc-windows-msvc`), `cargo test --manifest-path src-tauri/Cargo.toml` compiled 150+ crates cleanly and then failed on `tauri-runtime v2.13.1` with:

```text
could not execute process `C:\dev\personal\c-suite\src-tauri\target\debug\build\tauri-runtime-...\build-script-build` (never executed)
Caused by: An Application Control policy has blocked this file. (os error 4551)
```

Rust compilation, unit tests, and desktop window execution therefore remain **BLOCKED / NOT_RUN** on this host. A code-signing workflow or an Application Control–exempted build directory/host is required before compiling and distributing native Windows `.exe`/`.msi` binaries.
