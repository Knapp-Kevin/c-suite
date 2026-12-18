# Desktop portable source candidate (#17)

This is a local, portable **source** distribution, not a Windows installer or packaged runtime. The browser workspace remains authoritative; no Electron/native shell, service, production deployment, signing, automatic update or provider invocation has been added.

## Build the source candidate

In a complete Git checkout with Git and Node.js 22.13 or newer installed, create an existing output directory and run:

```text
node tools/package-portable.mjs FULL_40_CHARACTER_COMMIT_SHA EXISTING_OUTPUT_DIRECTORY
```

The tool archives the identified committed source, not the working directory. It rejects known private candidate paths (including local databases, environment files except the root example, private-key extensions), symlinks and unsupported tracked entries. This is a conservative exclusion guard, not a comprehensive secret/content audit. It produces a ZIP and a separate JSON receipt containing the exact commit, tree, byte count and SHA-256. No existing outputs are overwritten; the output filesystem must support hard links. Verify the checksum and obtain the expected SHA-256 through a trusted channel; the receipt is unsigned and does not establish authenticity by itself.

## Launch with an explicit persistent profile

The existing Windows quick start, `Start-C-Suite.cmd`, still defaults to `local/workspace.sqlite` inside the extracted directory. To reuse one database across separate extracted releases, select an existing real local directory explicitly. For example, from Windows Command Prompt, with a directory you have already created:

```bat
set "C_SUITE_PROFILE_DIR=C:\Users\YOUR_NAME\C-Suite-Profile"
Start-C-Suite.cmd
```

On a POSIX shell:

```sh
C_SUITE_PROFILE_DIR="$HOME/C-Suite-Profile" node tools/start-api.mjs
```

The launcher prints the selected database path before starting the existing loopback runtime. Relative input, UNC/device paths on Windows, non-directory paths and final-component symbolic links are rejected. Use a dedicated user-owned local directory with appropriate filesystem permissions; this option is not a filesystem security sandbox. No auto-migration, deletion, credential persistence or implicit profile change occurs. Stop all running copies before backing up/moving an existing SQLite profile; retain the original and verify the backup using SQLite-aware tooling before relying on the new location. Do not run two different release versions against the same profile concurrently. Existing provider key prompting and owner-controlled inference configuration remain unchanged.

## Executed evidence

[Implementation 8902522](https://github.com/Knapp-Kevin/c-suite/commit/8902522b71e293326645abebed778a20083f28e4), tree `a5e1f02b5700a96659f7522a60440f7b35ed42c2`. Node 24.24.0 on Linux: four launcher-profile tests and one Git archive fixture test passed, including a real SQLite record retained across changes of extracted release directory, Windows path semantics via the Node win32 path implementation, exact Git archive creation/checksum and refusal of an overwrite or known private tracked file. The implementation was assembled from exact remote source blobs, not a complete executable checkout; the full repository package was not generated or inspected.

## Retained admission gates

No native Windows test or installer is claimed. Complete current-source archive inspection, clean Windows install/start/stop/restart/uninstall and profile preservation, supported runtime/sidecar/secret/port lifecycle, user benefit and packaging decision, signed provenance and safe update/rollback qualification remain outstanding. #17 remains conditional and open; #18 retains the cross-lane admission obligations.

### Native Windows full-repository portable archive & recovery (2026-12-17)

- Host: Windows (`win32`), Node `v24.19.0`.
- `node tools/package-portable.mjs 6bb4b87dd41bce775f8596a9c101bb95df10d215 <tempDir>` exited `0`, producing `C-Suite-6bb4b87dd41b.zip` (`22558363` bytes, SHA-256 `a9cfabe205a33c168554edd9a5df321eea73ca1d92425f6bdf0b1071dccdc` independently matched via `Get-FileHash`) and matching JSON receipt for tree `bc4088c55fe1834a8d97c6c8f6f3434204f97f42`.
- `node tools/workspace-recovery.mjs backup` and `restore` on a disposable schema v8 SQLite database exited `0` with matching SHA-256 `f3c1e349394afe9cb176092879c6045aaccbc01ca2925ba746819a0d49eeb0bb`.
- `#17` remains open for demonstrated user benefit over browser launch, installer/signing provenance, and clean end-user install/uninstall walkthrough.

## Immediate workspace-folder launcher (2026-12-18)

Double-click `Start-C-Suite-Offline.cmd` from a complete checkout or extracted source candidate with Node 22.13+ installed. No prompt or provider credential is required; inherited provider credentials are cleared, paid inference and optional voice are disabled, and the launcher prints the loopback URL only after this process has confirmed authenticated readiness. Open http://127.0.0.1:4173; close the launcher terminal to stop. `Start-C-Suite.cmd` remains the interactive provider-key route; skipping both keys now starts offline. Existing workspace storage/profile selection is unchanged. A busy port is refused, not killed or silently reused. This is a source launcher, not a signed native executable. Browser automatic opening and a clean native executable launch remain Windows-host tasks.

Native Node 24.24.0 scoped execution: `node --test tests/launcher-offline.test.mjs` passed on Linux using the actual loopback server, real library and disposable SQLite profile. The test checked no TTY requirement, cleared inherited fictional keys/paid/voice, nine officers, actual HTML response, workspaces create/list, unauthenticated readiness denial and duplicate launch refusal. Exact materialized source blobs matched the Git baseline; full UI assets and Windows CMD execution not exercised. No provider traffic.
