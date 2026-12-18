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
