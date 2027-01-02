# C-Suite: Concurrent Unreal 5.9 + Local Voice Qualification Report

**Date:** January 2, 2027  
**App Commit:** `388a63d` (main)  
**Hardware:** NVIDIA GeForce RTX 5070 Ti (`16,303 MiB` VRAM, `GPU-fc02420a-db6c-17b9-f81b-6261983a23de`), AMD Ryzen 7 7800X3D, `64,599 MiB` RAM, Windows 11 Pro  
**Incremental Expenditure:** `$0.00`  
**Issues / Architecture:** `#14` and `#15` remain **OPEN**; production rendering architecture remains **UNDECIDED**; GG-CORE & Game Builder Deluxe remain **UNMODIFIED**.

> [!IMPORTANT]
> **Scope & Provenance Boundary:** This report qualifies **two-workload concurrency** (interactive 9-seat Unreal Engine 5.9 + live local Sonic Rift/Kokoro-82M CUDA speech synthesis & audible playback). **GG-CORE was NOT invoked**, no inference telemetry was fabricated, and **three-workload qualification remains `DEFERRED`** until GG-CORE is authorized and ready. All nine canonical executive facial checkpoints (`MH_Daniel` `13964bb`, `MH_Alex` v4 `2b92b4f`, and the 7 pending team faces at `21f26c8`) remain untouched; Seats `2–7, 9` use clearly designated `technical` placeholders.

---

## 1. Explicit Qualification Dispositions

| Criterion | Disposition | Summary Evidence |
|---|---|---|
| **1. Live Local Kokoro Speech Synthesis & Audible Playback** | **PASS** | Sonic Rift `Kokoro-82M` (`voiceModelSha256: 496dba118d1a58f5f3db2efc88dbdc216e0483fc89fe6e47ee1f2c53f18ad1e4`) on CUDA synthesized and audibly played live PCM WAVs via `http://127.0.0.1:8765/v1/audio/speech` (`200–498 ms` synthesis, `227–512 ms` playback onset, `remoteCalls: 0`). |
| **2. Speaker-to-Avatar Mapping & Interactive Lip-Sync** | **PASS** | Live `on_tick` Slate controller (`run_unreal_boardroom.py`) mapped Turn 1 -> Seat 1 (`alex`, `bm_lewis`), Turn 2 -> Seat 8 (`daniel`, `am_michael`), Turn 3 -> Seat 3 (`priya` placeholder, `af_nova`), scrubbing solved 260-curve MetaHuman face sequences by live 20 ms WAV RMS amplitude (not Sequencer). |
| **3. Listener Gaze, Blinking & Seated Gestures** | **PASS** | All 9 seats ran `AS_9S_Seat{1..9}_60s` (occlusion-aware gaze rerouting + restrained gestures) and `AS_9S_Seat{1..9}_BlinkFace` (`SkeletalMeshComponent` single-node live playback). |
| **4. Sequential Turns & Immediate Speech Interruption** | **PASS** | Across 3 repeatable trials, mid-utterance Principal interruption on Turn 3 purged `winsound` playback, cleared queued Turn 4 (`queuedCleared: 1`), reset Seat 3 to `BlinkFace`, and recorded **`10–14 ms`** interruption latency (`staleAudioPlayed: false`). |
| **5. Synchronized Resource Baselines + 3 Repeatable Trials** | **PASS** | Captured Idle, Voice-Only, Render-Only, and 3x Unreal+Voice trials with UTC-aligned `100 ms` `nvidia-smi`, `250 ms` CPU/RAM, and UE frame-time traces (`telemetry-summary.json`). |
| **6. Interactive Boardroom Video Capture** | **PARTIAL** | `local/concurrent-boardroom/videos/interactive_unreal_voice_9seat.mp4` (`27.437 s`, `1280×720` H.264+AAC) muxes exact time-aligned live Kokoro turns + Turn 3 interruption; however, `ffmpeg gdigrab` window capture was occluded by UE's startup `Message Log` dialog (`evidence/interactive_contact_sheet.png`). |
| **7. Three-Workload Concurrency (UE + Voice + GG-CORE)** | **DEFERRED** | GG-CORE not invoked (`$0.00` / no live LLM). `tools/assess-concurrent-boardroom.mjs` exits `2` (`INVALID_RECEIPT: missing inference control/trials`) on `two-workload-receipt.json`, confirming `render` + `voice` controls pass schema checks with zero fabricated inference data. |
| **8. Pre-Existing Visual/Contact Defects** | **PARTIAL / FAIL** | Preserved honestly from `v2`: `18/18` palms nonpenetrating (`+26.7..+38.6 mm`, above `0–10 mm` target); `WI_DefaultGarment` `ChaosClothComponent` A-pose sleeve flare/shorts drape unresolved. |

---

## 2. Comparative Resource Table (RTX 5070 Ti, `1920×1080` Epic)

All metrics are measured from synchronized UTC-aligned raw traces (`local/concurrent-boardroom/`):

| Workload | Duration (ms) | Mean FPS | Frame `p50` / `p95` / `p99` (ms) | Peak VRAM (MiB) | Min Headroom (MiB) | Mean / Peak GPU% | Mean / Peak CPU% | Peak RAM (MiB) | Max Syn / Playback Start (ms) | Interrupt Latency (ms) | Errors |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Idle System** | `15,612` | — | — | `2,447` | `13,856` | `5.9%` / `16%` | `13.9%` / `45.3%` | `34,246` | — | — | `0` |
| **Local Voice Only** (`Kokoro-82M` CUDA) | `31,478` | — | — | `3,547` | `12,756` | `5.2%` / `28%` | `10.9%` / `25.3%` | `37,023` | `269` / `279` | — | `0` |
| **9-Seat Unreal Only** (Windowed, Unfocused*) | `20,335` | `3.0` | `333.47` / `334.55` / `335.42` | `5,611` | `10,692` | `7.8%` / `13%` | `10.7%` / `18.1%` | `44,981` | — | — | `0` |
| **Unreal + Voice Trial 1** (Unfocused*) | `26,335` | `3.0` | `333.36` / `334.64` / `335.93` | `6,736` | `9,567` | `5.4%` / `36%` | `12.5%` / `30.5%` | `47,636` | `306` / `317` | `14` | `0` |
| **Unreal + Voice Trial 2** (Focused*) | `26,570` | `31.6` | `8.55` / `331.38` / `335.43` | `7,058` | `9,245` | `32.5%` / `54%` | `26.8%` / `51.4%` | `48,299` | `498` / `512` | `10` | `0` |
| **Unreal + Voice Trial 3** (Unfocused*) | `26,001` | `3.0` | `333.36` / `335.50` / `336.47` | `6,617` | `9,686` | `12.9%` / `45%` | `21.4%` / `36.9%` | `48,365` | `213` / `227` | `10` | `0` |

> [!NOTE]
> **\*UE Editor Background Throttling Finding:** Unreal Editor's default *"Use Less CPU when in Background"* throttles unfocused editor viewports to `3.0 FPS` (`~333.4 ms` frame time), which occurred in `render_only`, `Trial 1`, and `Trial 3`. When the UE window held foreground focus in `Trial 2`, `p50` dropped to **`8.55 ms`** (`31.6 FPS` overall due to brief focus transitions; compare `110.8 FPS` focused in `unreal-boardroom-9seat/REPORT.md`). **Action for GG-CORE 3-workload runs:** disable `Use Less CPU when in Background` (`bThrottleCPUWhenNotInForeground=False`) or ensure UE Editor holds foreground focus during all `render` and `combined` trials.
>
> **VRAM Budget Headroom:** Peak combined Unreal + Kokoro VRAM reached **`7,058 MiB`**, leaving **`9,245 MiB`** headroom on the `16,303 MiB` RTX 5070 Ti for a single resident GG-CORE ChatML model + KV cache.

---

## 3. Reproducible Execution Procedure

1. **Verify offline assessor harness:**
   ```powershell
   node --test tests/concurrent-boardroom.test.mjs
   ```
2. **Capture Idle Baseline (`15 s`):**
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File local\concurrent-boardroom\telemetry_logger.ps1 -GpuCsv local\concurrent-boardroom\idle_gpu.csv -SysCsv local\concurrent-boardroom\idle_sys.csv -StopFile local\concurrent-boardroom\stop_idle.flag -MaxSeconds 15
   ```
3. **Start Sonic Rift (`127.0.0.1:8765`) & Capture Voice-Only Baseline:**
   ```powershell
   Start-Process cmd -ArgumentList '/c','Start-Sonic-Rift-Voice.cmd'
   python -B local\concurrent-boardroom\run_voice_only.py
   ```
   *(Stop Sonic Rift before running the isolated `render-only` control.)*
4. **Capture Render-Only Control (`20 s` active):**
   ```powershell
   $env:CS_MODE = 'render-only'
   & 'C:\Users\krkna\Epic Games\UE_5.9\Engine\Binaries\Win64\UnrealEditor.exe' 'c:\dev\personal\c-suite\local\digital-human-qual\prototype-c-metahuman\UEProject\CSuiteMetaHuman.uproject' '-ExecCmds=py c:/dev/personal/c-suite/local/concurrent-boardroom/run_unreal_boardroom.py' -ResX=1920 -ResY=1080 -WINDOWED -nosplash -nop4
   ```
5. **Restart Sonic Rift & Run 3 Repeatable Unreal+Voice Trials (`CS_TRIAL=1..3`):**
   ```powershell
   $env:CS_MODE = 'unreal-voice'; $env:CS_TRIAL = '1' # repeat for 2, 3
   & 'C:\Users\krkna\Epic Games\UE_5.9\Engine\Binaries\Win64\UnrealEditor.exe' 'c:\dev\personal\c-suite\local\digital-human-qual\prototype-c-metahuman\UEProject\CSuiteMetaHuman.uproject' '-ExecCmds=py c:/dev/personal/c-suite/local/concurrent-boardroom/run_unreal_boardroom.py' -ResX=1920 -ResY=1080 -WINDOWED -nosplash -nop4
   ```
6. **Aggregate Telemetry & Check Receipt Schema:**
   ```powershell
   node local\concurrent-boardroom\aggregate_results.mjs
   node tools\assess-concurrent-boardroom.mjs local\concurrent-boardroom\two-workload-receipt.json
   ```

---

## 4. GG-CORE Three-Workload Integration Handoff

When GG-CORE is authorized and ready:

1. **Single Resident Model Policy:** Load **one** resident local ChatML model in GG-CORE serving all nine executive personas sequentially—do **not** load nine separate models (`9,245 MiB` VRAM headroom observed above).
2. **Qualify GG-CORE Alone First** (per `docs/qualification/context-evaluation.md`):
   ```powershell
   $env:C_SUITE_EVAL_PROVIDER = 'ggcore'
   $env:C_SUITE_GG_CORE_CONTEXT = '<effective_context_tokens>'
   node tools/provider-smoke.mjs '<exact_ggcore_model>'
   ```
3. **Capture Isolated `inference` Control + 3 `combined` Trials:**
   - Extend `local/concurrent-boardroom/ggcore-receipt-template.json` by populating `ggCoreBuild`, `modelSha256` (actual local GGUF/weights SHA-256), `modelSettingsSha256`, `inference` control run (`requestAt`, `firstTokenAt`, `generation: [start, end]`), and `>= 3` `combined` runs with genuine overlapping `generation` and `synthesis` intervals (`minTripleOverlapMs`), `interruptAt`, and `audioStoppedAt`.
   - Disable UE Editor's *"Use Less CPU when in Background"* (`bThrottleCPUWhenNotInForeground=False`) before running `render` and `combined` trials.
4. **Validate Full Three-Workload Receipt:**
   ```powershell
   node tools/assess-concurrent-boardroom.mjs local/concurrent-boardroom/three-workload-receipt.json
   ```
