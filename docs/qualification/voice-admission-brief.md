# Optional Voice Admission Brief (#13)

Status: **Preview implemented (`C_SUITE_LOCAL_VOICE=0` by default); provider admission remains open for owner decision.**

## Current implementation

- [public/local-voice.mjs](../../public/local-voice.mjs) and [public/voice-queue.mjs](../../public/voice-queue.mjs) implement a strict presentation-only queue with explicit session opt-in, nine per-officer voice mappings, `localService === true` filtering, unique `voiceURI` enforcement, `<` / `>` spoken escaping, mute/unmute without replay, and fail-closed cancellation.
- Automated Playwright (`tools/qualify-synthetic.py`) and native unit tests (`tests/voice-queue.test.mjs`, `tests/local-voice.test.mjs`, `tests/phase-c-w2-simulation.test.mjs`) verify queue locking, remote-voice rejection, and UI fallback using simulated speech engines.

## Candidate local offline engines for owner evaluation

| Candidate | Mechanism | Key evaluation criteria |
|---|---|---|
| OS local Web Speech voices (`localService === true`) | Browser `speechSynthesis` with OS-installed offline voices | Verify on target Windows/macOS hosts that selected voices emit zero network telemetry and actually stop audibly on `cancel()`. |
| Piper ONNX local TTS sidecar | Local MIT-licensed neural TTS process over loopback | Verify binary provenance, voice model licenses, CPU/memory footprint, and explicit process lifecycle. |
| Whisper.cpp local STT (future push-to-talk) | Local MIT-licensed speech-to-text | Requires separate microphone permission UX, explicit draft review before sending, and zero background recording. |

## Observed Windows host voice inventory (2026-12-18)

Direct `System.Speech.Synthesis.SpeechSynthesizer` inspection on this Windows host reported only **2** installed offline SAPI voices:

- `Microsoft David Desktop` (`en-US`, Male, `enabled=True`)
- `Microsoft Zira Desktop` (`en-US`, Female, `enabled=True`)

Because [public/local-voice.mjs](../../public/local-voice.mjs) requires 9 distinct `voiceURI` mappings (one per executive) with `localService === true`, out-of-the-box Windows SAPI voices cannot satisfy unique 9-officer voice mapping without installing additional OS offline voice packs or admitting a local neural TTS sidecar (e.g., Piper ONNX).

Executable Chromium `160.0.8195.19` qualification (`python -B tools/qualify-voice.py` with `C_SUITE_LOCAL_VOICE=1`): **PASS** at `1280×900` and `390×844` — verified `#voiceEnable` fails closed (`disabled`) when `speechSynthesis.getVoices()` reports `localCount: 0`, `#voiceStatus` reads `"Voice off. Load local voices and consent to enable."`, zero horizontal overflow, zero page/console errors, and zero external requests. Actual audible playback, Stop-silence timing, and Narrator/NVDA coexistence remain open.

## Required owner admission gates before enabling by default

1. Exact named engine, version, and license/voice rights recorded.
2. Verified zero network telemetry and zero per-call cost.
3. Audible playback, Stop silence, and screen-reader (Narrator/NVDA) coexistence verified on target hardware.

## Host Voice Inventory & Offline TTS Evaluation (2026-12-18)

Direct registry and toolchain inspection on the Windows 10 AMD64 host observed:

- **Windows SAPI (`HKLM\...\Speech\Voices\Tokens`):** 2 installed voices (`Microsoft David Desktop - English (United States)`, `Microsoft Zira Desktop - English (United States)`).
- **Windows OneCore (`HKLM\...\Speech_OneCore\Voices\Tokens`):** 3 installed voices (`Microsoft David - English (United States)`, `Microsoft Mark - English (United States)`, `Microsoft Zira - English (United States)`).
- **Standalone offline TTS binaries (`piper`, `espeak-ng`):** Not installed on host (`0` found).

**Architectural & licensing assessment:**
- Browser `window.speechSynthesis` exposes `0` voices in headless Chromium (`qualify-voice.py` verified fail-closed disabled state) and at most 2–3 built-in Windows voices in desktop browsers, which is below the 9 distinct executive voices required to prevent misattribution without manual sharing consent.
- Bundling an external neural TTS runtime (e.g., Piper ONNX + eSpeak-NG + 9 voice models) would add ~150–400 MB of native/model binaries subject to WDAC unsigned-binary restrictions (`os error 4551`) and separate voice-model license review (MIT/GPL/CC-BY depending on voice pack).
- **Disposition:** Keep optional voice strictly decoupled from the core text-based workspace. `#13` remains **OPEN** until 9 distinct qualified offline voices (or an authorized Windows OneCore/Piper voice pack) and interactive Narrator/NVDA playback/cancellation are verified on target hardware.

## Sonic Rift Local Integration & Workstation Discovery (2026-12-18)

- **Workstation discovery:** Inspected `C:\dev\mythologiq\sonic-rift` (`sr-main`, `tvt-audio-studio`, `sr-kokoro` checkouts present; no prebuilt `.venv` or `engines/kokoro/.venv` installed; `http://127.0.0.1:8765/v1/health` offline during check). HuggingFace local cache (`%USERPROFILE%\.cache\huggingface\hub\models--hexgrad--Kokoro-82M`) already contains `Kokoro-82M` and 28 English preset voice weights (`af_*`, `am_*`, `bf_*`, `bm_*`), plus `openai/whisper-large-v3-turbo` and `ResembleAI/chatterbox`. No Sonic Rift files or environments were modified.
- **Licensing (`Sonic Rift` & `Kokoro-82M`):** Sonic Rift and `hexgrad/Kokoro-82M` are Apache-2.0; per Sonic Rift's `docs/runtime-license-inventory.md`, transitive G2P/audio packages (`espeakng-loader`, `phonemizer-fork`, `misaki`, `spacy`) require separate wheel license inspection before commercial/binary redistribution.
- **Delivered integration & synthetic qualification:** Implemented `src/sonic-rift.mjs`, server proxy + workspace `.voice-profile.json` persistence in `src/server.mjs`, `public/sonic-rift-voice.mjs`, `#voiceSettingsSection` in `public/index.html`/`public/app.js`, 3D boardroom active-speaker sync, `tests/sonic-rift-voice.test.mjs` (**3/3 PASS**), and `tools/qualify-sonic-rift-voice.py` (**PASS** at `1280×900` and `390×844` against loopback mock Sonic Rift API, `0` external requests).
- **Remaining live workstation acceptance for `#13`:** Start Sonic Rift's local API on `127.0.0.1:8765` with `hexgrad/Kokoro-82M`, verify live audible 9-executive playback, measure RTX 5070 Ti concurrent 3D+TTS latency/VRAM/RTF, and verify interactive Narrator/NVDA coexistence.

## Live Kokoro voice on the workstation (2026-12-18)

**Environment.** Sonic Rift's Kokoro engine environment was created at `C:\dev\mythologiq\sonic-rift\sr-main\engines\kokoro\.venv` following Sonic Rift's own engine recipe (`this_voice_thing/engines/kokoro.py`): Python 3.11, `torch==2.8.0`/`torchaudio==2.8.0` (cu128, served from the existing uv cache), `kokoro==0.9.4`, `misaki[en,zh]==0.9.4`, `transformers>=4.45,<5`, `soundfile`, `en_core_web_sm 3.8.0`, with `spacy-curated-transformers` and `curated-tokenizers` removed as Sonic Rift does. Kokoro-82M weights and voices came from the existing Hugging Face cache; nothing large was downloaded.

**Smart App Control.** The host enforces Smart App Control (`VerifiedAndReputablePolicyState=1`; Code Integrity events 3033/3077). It blocked the native extensions of the newest resolver picks: `thinc 10.0.0` (`numpy_ops`) and `thinc 8.3.11` (`premap_ids`). `spacy==3.8.4` with `thinc==8.3.4` (and `blis 1.2.1`) load and work. The policy was not changed or bypassed. Those pins are the only deviation from Sonic Rift's unpinned engine install.

**Host.** Sonic Rift's API normally runs inside its PySide6 desktop app. [`tools/sonic-rift-kokoro-host.py`](../../tools/sonic-rift-kokoro-host.py), started by [`Start-Sonic-Rift-Voice.cmd`](../../Start-Sonic-Rift-Voice.cmd), serves Sonic Rift's own `LocalApiServer` (same endpoints, same bearer authentication) from the Kokoro environment without the GUI:
- It binds to 127.0.0.1 only and refuses to start without a 32–128 character token.
- It runs offline (`HF_HUB_OFFLINE`, `TRANSFORMERS_OFFLINE`).
- It runs one synthesis at a time and returns buffered WAV only.
- It never logs text. Temporary WAVs are deleted after they are sent, and on start it purges temporary folders left by hosts that are no longer running. Folders are named by process id; the active host recreates its folder if it is removed externally. That removal was observed once and caused a 500 before this guard.
- It stops synthesis at the next Kokoro chunk when the client disconnects.
- It lists all 28 English presets (`a*`/`b*`).

**Defect fixed: cancellation did not reach Sonic Rift.** The C-Suite speech proxy listened for `req` `close`, which has already fired once the body is read. Cancelling in the browser therefore never aborted upstream synthesis. Measured before the fix, a disconnect left the generation slot busy for 3.27 s and the synthesis completed. It now listens on the response: the slot is released in 0.09 s and the host records a cancellation. A regression test covers it in `tests/sonic-rift-voice.test.mjs`.

**Owner policy: `am_adam` is not permitted.** The owner rejected `am_adam` as too generic and too widely used elsewhere. C-Suite now:
- filters it from catalogs;
- rejects it at the speech proxy, in the adapter and in profile validation;
- drops it from stored profiles on read.

The owner auditioned candidates rendered to `local/sonic-rift/alex-candidates/` (git-ignored) and chose **`bm_lewis`** for Alex. It is now his default, and the nine defaults are distinct. A saved profile that still names `am_adam` loses that entry on read, and Alex falls back to `bm_lewis` when voices are loaded.

**Live qualification.** Command: `python -B tools/qualify-sonic-rift-live.py`, with the host running. Receipt: `evidence/sonic-rift-voice/live-receipt.json`. Status: PASS. Real Kokoro synthesis on the RTX 5070 Ti, played through standalone Microsoft Edge with audio output on; consultation text came from a loopback fixture provider.
- **Previews:** all nine executives, Alex on `bm_lewis`, previewed with the configured voice. Time from click to playing audio was 0.20–0.28 s.
- **Direct consultation:** reached Alex's assigned voice with the active-speaker marker on Alex.
- **Council (4 executives):**
  - Playback was sequential; at most one clip played at any moment.
  - Every clip's speaker marker matched its voice.
  - The 3D boardroom held 50.3 fps idle and 50.0 fps during synthesis and playback.
  - GPU total was 10.9 GB in use at 60% utilisation; the host itself had 0.56 GB allocated and 0.86 GB reserved.
- **Stop:** pausing took 55 ms, and nothing played after Stop.
- **Cancel during synthesis:** the slot was released in 0.28 s; the host recorded 1 cancelled and 0 completed.
- **Mute and Disable:** no synthesis requests were sent while muted or disabled.
- **Service failure:** with the host process killed, the reply text still arrived and voice failed closed. The host restarted in 11.1 s, and playback recovered after reloading voices.
- **Isolation:** no page requests left the C-Suite origin, and the host held 0 non-loopback connections.
- **Credentials:** the token is entered once and cleared from the field. Saving it as an organization setting is refused, and it is never echoed.

Direct synthesis measurements (`am_*`/`af_*`/`bf_*`/`bm_*`, about 6 s utterances): real-time factor 0.025–0.029, about 0.15–0.20 s per utterance after warm-up. Warm-up is about 18 s cold and about 4 s warm.

**Owner listening (2026-12-18).** The owner listened to the voices. They rejected `am_adam` and chose `bm_lewis` for Alex. `af_nova` and `af_sky` (Priya and Nadia) measured close in pitch and spectral centroid (160/154 Hz, about 2150 Hz); the owner judged them distinct enough and kept both.

**Owner sign-off (2026-12-18).** The owner signed off on all nine executive voices as assigned:
- Alex: `bm_lewis`
- Marcus: `am_onyx`
- Priya: `af_nova`
- Elena: `af_bella`
- Nadia: `af_sky`
- Adrian: `bm_george`
- Morgan: `af_sarah`
- Daniel: `am_michael`
- Samira: `bf_emma`

**Not yet accepted.**
- Narrator/NVDA coexistence with speech.
- Embedded WebView2 playback (blocked by native-execution policy, #17).
