# EchoDeck Real-World QA Report

Date: 2026-07-01 (Europe/Moscow)

## 2026-07-01 live-test precision update

### User test result

The latest live user test showed real progress: Auto Answer triggered automatically and Yandex answers streamed quickly. The main remaining bug was precision: the detector sometimes sent a huge mixed STT chunk or candidate-answer text instead of one short interviewer question.

Observed bad patterns:

- A detected question included candidate answer text, corrupted STT, a REST/GraphQL question, and a later practical backend question in one giant block.
- Candidate answer text such as `потому что у меня уже есть реальные учебные и личные проекты...` could be treated as a question.
- Some real interviewer questions had no question mark and needed imperative/question-pattern detection: `расскажите пожалуйста...`, `представьте... что будете проверять`, `почему мы должны...`.
- Polza could remain in Connecting longer than useful while Yandex providers had already completed.

### Fixes implemented

- Added `extractLatestQuestionCandidate(text, recentSegments)` before every Auto Answer trigger.
- The extractor splits raw STT by punctuation and soft separators: `.`, `?`, `!`, `,`, `тогда`, `хорошо`, `отлично`, `следующий вопрос`, `последний вопрос`, `практический вопрос`.
- Question text is now a short candidate, normally below 300 characters, instead of a raw partial/final transcript block.
- Added stronger Russian/English interviewer-question patterns and noisy live-test patterns, including:
  - `расскажите пожалуйста`, `какой у вас опыт`, `с какими технологиями`, `представьте`, `что будете проверять`, `почему мы должны`;
  - `can you explain`, `you explain the difference`, `explain the difference between`;
  - `рест` near `граф`, `rest` near `graph`, `коммерческого опыта`.
- Added candidate-answer rejection for starts such as `да`, `у меня есть`, `я бы сначала`, `потому что`, `I worked`, `because`, unless a strong question pattern is also present.
- Current detected question is not replaced when the new partial/final text is not a valid question.
- Cooldown is now per normalized question candidate: the same question is suppressed, but a materially different next question can trigger even during cooldown.
- Added per-provider first-token timeout: `ANSWER_PROVIDER_FIRST_TOKEN_TIMEOUT_MS=10000`. A stuck provider column now errors instead of staying Connecting forever.
- Last sent debug panel now includes extracted question, recent context, source, and raw STT snippet used for extraction.

### Before/after examples

| Input | Before | After |
| --- | --- | --- |
| `добрый день ... расскажите пожалуйста какой у вас опыт программирования...` | Could include greeting/prefix | Extracts `расскажите пожалуйста какой у вас опыт программирования с какими технологиями вы уже работали` |
| `... следующий вопрос you explain the difference between ... rest ... ground fuel ...` | Could be buried in a long mixed chunk | Detects a short noisy REST/GraphQL-like question candidate |
| `потому что у меня уже есть реальные учебные и личные проекты...` | Could trigger Auto Answer | Rejected as candidate answer |
| `последний вопрос почему мы должны взять вас... нет коммерческого опыта` | Could be missed without `?` | Detected as interviewer question |

### Validation

| Command | Result |
| --- | --- |
| `npm run typecheck` | PASS |
| `npm test` | PASS — 28 tests |
| `npm run build` | PASS |
| `npm run build:mac` | PASS — app, DMG, ZIP |

### Current acceptance status

The app is improved for the real success criterion: when the interviewer asks a question, EchoDeck should extract the latest short question candidate and start useful answers quickly. This does not claim perfect STT quality; SpeechKit can still corrupt English IT terms, but the detector is now less likely to send candidate answers or giant mixed transcript blocks to the models.

## 2026-07-01 Auto Answer implementation update

### Objective

EchoDeck was changed from a transcript-first/manual-H assistant into an answer-first interview assistant:

```text
Yandex SpeechKit partial/final events
→ local QuestionDetector
→ Auto Answer debounce/cooldown/restart gate
→ parallel streaming LLM answer columns
```

No additional STT provider was added. Yandex SpeechKit streaming gRPC v3 remains the only speech-recognition path.

### Environment configuration

Secrets were present in the real `.env` and were not printed. The public/non-secret runtime settings were verified as:

```dotenv
YANDEX_STT_LANGUAGE=auto
ANSWER_LANGUAGE=auto
AUTO_ANSWER=true
AUTO_ANSWER_ON_PARTIAL=true
AUTO_ANSWER_DEBOUNCE_MS=400
AUTO_ANSWER_CONTEXT_SECONDS=8
AUTO_ANSWER_MIN_CHARS=20
AUTO_ANSWER_COOLDOWN_MS=6000
POLZA_BASE_URL=https://polza.ai/api/v1
POLZA_MODEL=openai/gpt-5.5
```

SpeechKit still sends explicit `languageRestriction: { restrictionType: "WHITELIST", languageCode: ["auto"] }`, which is required for true `auto` language detection in this implementation.

### Implemented

- Added `QuestionDetector` for fast local Russian/English question detection on partial and final text.
- Added small STT artifact normalization only for obvious technical terms: `ай пи ай` → `API`, `рест ай пи ай` → `REST API`, `граф кюэл` → `GraphQL`, `фаст апи` → `FastAPI`.
- Added Auto Answer debounce from partial text, immediate final trigger, duplicate cooldown, and final-material-change restart.
- Added visible Auto Answer ON/OFF toggle.
- Added **Current detected question** panel with source, confidence, language, detection time, and answer request time.
- Changed model prompt to send only detected question plus short recent context, not long transcript blocks by default.
- Kept `H` as fallback; it uses physical `KeyH`, ignores repeats/modifiers, and is ignored while typing.
- Added source labels in answer columns: Auto partial, Auto final, Manual H, Manual buffer.
- Updated `.env.example`, real `.env`, README, and unit tests.

### Unit/regression coverage

Added tests for:

- Russian question detection.
- English question detection.
- Mixed noisy STT question detection.
- Candidate answer phrases that must not trigger.
- Partial question trigger before final punctuation.
- Duplicate prevention during cooldown.
- Final replacement while a partial answer is still streaming.
- New question after cooldown.
- Physical `KeyH` under non-Latin keyboard layout.
- Ignoring H while typing.

### Validation commands

| Command | Result |
| --- | --- |
| `npm run typecheck` | PASS |
| `npm test` | PASS — 19 tests |
| `npm run build` | PASS |
| `npm run build:mac` | PASS after rerun with macOS `hdiutil` outside sandbox |

Artifacts created:

- `release/mac-arm64/EchoDeck.app`
- `release/EchoDeck-0.1.0-arm64.dmg`
- `release/EchoDeck-0.1.0-arm64-mac.zip`

### Auto-answer timing status

The local Auto Answer path is configured to trigger after `AUTO_ANSWER_DEBOUNCE_MS=400` for partial text. After the debounce fires, answer request start happens immediately in renderer state and Electron IPC; provider first-token latency is still measured per column from request start to first streamed chunk.

A full live interview-audio acceptance pass was not completed in this turn because it requires the user's actual microphone/loopback test setup. The app is ready for that pass; the success criterion is not "transcript appears", but "a useful answer starts appearing quickly enough after an interviewer question."

### Current usability assessment

This version is structurally usable for the 10-second interview-answer scenario: it can trigger from partial STT, starts providers in parallel, and avoids manual H as the normal path. The remaining acceptance risk is SpeechKit recognition quality on real mixed Russian/English audio and provider/network latency under the user's actual route.

## Environment

- macOS 26.5.1 (25F80), Apple Silicon arm64, MacBook Air
- Node.js 20.20.0, npm 11.12.1
- Electron 40.4.1 (now pinned exactly in `package.json` and `package-lock.json`)
- Renderer QA: Codex in-app Browser at `http://localhost:5173/?demo`, default 1280×720 viewport
- Desktop QA: Electron dev app, 1480×920 default window
- Input: built-in MacBook Air microphone, 48 kHz hardware input resampled by EchoDeck to mono PCM16 at 16 kHz
- Output: built-in MacBook Air speakers

## Recording and audio route

- User-provided recording: `Новая запись 3.m4a`
- Original temporary source during QA: `/Users/leonidbolbacan/Library/Containers/com.apple.VoiceMemos/Data/tmp/.com.apple.uikit.itemprovider.temporary.nXd0gS/Новая запись 3.m4a`
- Stable QA copy outside the repository: `/Users/leonidbolbacan/Documents/Codex/2026-06-27/files-mentioned-by-the-user-you/work/interview-sample.m4a`
- SHA-256: `8cd665f2c83b1a219dd9cc3e5ad296d8010b03d6e023da75baea4c9996aab498`
- Format: mono AAC, 48 kHz, 116.18 seconds
- Route used: speaker-to-built-in-microphone fallback. VB-Cable is installed, but changing macOS-wide default input/output was not authorized by the execution environment. This route adds room coloration and echo-cancellation artifacts, so terminology accuracy is a conservative result.

## Environment fields used

Secrets were never printed, copied into the renderer, or committed.

```dotenv
YANDEX_API_KEY=<set, masked>
YANDEX_FOLDER_ID=<set, masked>
YANDEX_STT_LANGUAGE=auto
YANDEX_STT_SAMPLE_RATE=16000
YANDEX_GPT_PRO_MODEL_URI=<set, masked>
YANDEX_GPT_LITE_MODEL_URI=<set, masked>
POLZA_API_KEY=<set, masked>
POLZA_BASE_URL=https://polza.ai/api/v1
POLZA_MODEL=openai/gpt-5.5
ANSWER_LANGUAGE=auto
ANSWER_HOTKEY=H
TRANSCRIPT_WINDOW_SECONDS=15
```

## Test results

### Baseline and UI

- PASS: `npm run typecheck`, `npm test`, and `npm run build` after dependency recovery.
- PASS: Electron window opens and renderer has no relevant console warnings/errors.
- PASS: missing credentials produce the setup banner without crashing.
- PASS: navy terminal layout remains readable with transcript, answers, context panel, and latency badges.
- PASS: no horizontal overflow at the tested desktop viewport.
- PASS: manual field, Start/Stop, Clear, provider copy, and empty-H notice work.
- PASS: H is ignored while typing in the manual input.

### Manual Russian question

Question: `Объясни разницу между REST API и GraphQL простыми словами.`

All providers streamed independently and answered in Russian.

| Provider | First token | Complete | Result |
| --- | ---: | ---: | --- |
| YandexGPT Pro | 1.3 s | 1.5 s | PASS |
| YandexGPT Lite | 1.0 s | 1.6 s | PASS |
| Polza GPT-5.5 | 2.2 s | 3.5 s | PASS |

### Full mixed-language recording

- PASS: partial text appeared while speech was active and changed to final timestamped segments.
- PASS: Stop returned the app to Idle and released the capture path.
- PASS: Russian interview questions remained understandable despite the speaker-to-mic route.
- BEFORE FIX: English questions and IT terms were transliterated into Russian phonetics (`Python` → `пайтон`, `FastAPI` → `фаз ти пи ай`, English REST/GraphQL question → `ин ин симпл ворс...`).
- Root cause: `YANDEX_STT_LANGUAGE=auto` caused EchoDeck to omit `languageRestriction`, but SpeechKit v3 requires an explicit `WHITELIST` with `language_code=['auto']`.
- AFTER FIX targeted regression: `Can you explain the difference between REST API and GraphQL in simple words?` was recognized exactly in English with `auto` enabled.
- Speaker-route terminology remained weakest for short English terms embedded inside Russian sentences. A virtual loopback rerun is recommended for a fair production-quality benchmark.

#### Transcript quality audit

The pre-fix full-recording transcript was not merely cosmetically inaccurate: several technical terms lost enough information to change the meaning.

| Expected term | Observed before the `auto` fix | Assessment |
| --- | --- | --- |
| Python | `пайтон` | Understandable transliteration, not canonical |
| backend API | `лбк энд ай пи ай` | Unusable |
| desktop applications | `микс топ и фрикэйшн` | Unusable |
| JavaScript | `джава скрипт` | Understandable transliteration |
| machine learning | `машину лени` | Wrong meaning |
| FastAPI | `фаз ти пи ай` | Unreliable |
| endpoints | `отдел поинтс` / `ответы поинтс` | Wrong meaning |
| authentication flow | `простое аудио` | Wrong meaning |
| SQL | omitted | Missing |
| REST API / GraphQL | terms disappeared from the English question | Unusable for exact question recovery |

The explicit `auto` configuration fixed the targeted full-English regression: the complete REST/GraphQL question was then recognized exactly. This proves the earlier English-only failure was primarily configuration, not an absent transcription model.

A later idle-room check also produced a false final segment, `darum werde ich mir eine gute idee geben`, even though the test recording had not started. This is a real background-noise hallucination and must not be treated as valid interview content. The bundled SpeechKit v3 response schema exposes text and audio time ranges but no confidence score, so EchoDeck cannot safely reject it by confidence today. A conservative audio-level VAD/noise gate and a visible “discard segment” action are recommended; an uncalibrated hard filter was not added because it could remove quiet real speech.

A complete post-fix replay was attempted, but macOS rejected this AAC file through `afplay` (`AudioQueueNew failed ('fmt?')`) and `afconvert` (`ExtAudioFileSetProperty ('cfmt') failed ('fmt?')`). Opening QuickTime for the fallback replay was blocked by the QA execution environment's GUI-approval usage limit. Therefore the term-by-term table above is the measured pre-fix result, while the post-fix evidence is the exact targeted English regression rather than a claimed full-recording pass.

### H hotkey and context

- PASS: H sends the recent rolling window without starting a new recording.
- PASS: the active partial is included.
- PASS: **Last sent context** shows source, timestamp, character count, and expandable exact text.
- PASS: H does not fire inside the manual input.
- FIXED: physical H previously failed under a Russian keyboard layout because the code checked only `event.key`. It now also checks layout-independent `event.code === 'KeyH'`.
- PASS: H with an empty transcript shows `The recent transcript buffer is empty.` without a crash.
- PASS: Clear while listening does not stop or crash transcription.
- PASS: a partial visible at Stop is promoted into a final local segment instead of disappearing.

### English H regression after SpeechKit fix

Question: `Can you explain the difference between REST API and GraphQL in simple words?`

| Provider | First token | Complete | Result |
| --- | ---: | ---: | --- |
| YandexGPT Pro | 1.1 s | 1.6 s | PASS, useful English answer |
| YandexGPT Lite | 0.8 s | 0.9 s | Language PASS; returned a question paraphrase before prompt hardening |
| Polza GPT-5.5 | — | 10.6 s | `fetch failed`; failure remained isolated |

The Polza failure demonstrated that one failed provider does not block the other columns. Polza had completed normally in 3.5 seconds in the earlier manual pass, so this was a transient network/provider failure rather than a deterministic integration failure.

### Troubleshooting and final interview questions

Observed useful answers arrived within 10 seconds. Measured examples:

| Provider | First token | Complete | Observation |
| --- | ---: | ---: | --- |
| YandexGPT Pro | 2.0 s | 2.8 s | One noisy context returned `No clear question detected`; later final-question answer completed in 4.5 s |
| YandexGPT Lite | 0.7 s | 1.0 s | Fast, but occasionally repeated/rephrased the question |
| Polza GPT-5.5 | 4.1 s | 4.6 s | Useful troubleshooting answer; later answer completed in 5.8 s |

The prompt now explicitly forbids returning only a repetition/paraphrase of the question and asks models to repair obvious technical STT errors silently.

## Bugs fixed

1. SpeechKit automatic language detection was not actually enabled; `auto` is now sent explicitly through `languageRestriction`.
2. H failed under non-Latin keyboard layouts; the handler now uses `KeyboardEvent.code` with a key fallback.
3. Holding H could issue repeated requests; repeated keydown events are ignored.
4. Active partial text disappeared on Stop; it is now promoted to a final local segment.
5. Clear/final/partial state refs could briefly lag React state and send stale context; refs now update synchronously.
6. Raw final plus normalized refinement could appear as duplicate transcript rows; equal audio time ranges are now upserted even if IDs differ.
7. No visibility into sent data; added expandable **Last sent context**.
8. No latency telemetry; added first-token and completion badges per provider, including failed completion time.
9. Clipboard confirmation was unreliable through renderer `navigator.clipboard`; copying now uses Electron main-process clipboard IPC with success/error notice.
10. Answer language default was forced to English; defaults are now `YANDEX_STT_LANGUAGE=auto` and `ANSWER_LANGUAGE=auto`.
11. Lite could only repeat a question; prompt now explicitly requires an answer rather than a paraphrase.
12. Dependency resolution drifted from Electron 40.4.1 to 40.10.2 because no lockfile existed; Electron is pinned and `package-lock.json` is included.

## Remaining limitations

- The full 116-second recording was run through the lower-quality speaker-to-microphone route before the explicit SpeechKit `auto` fix. The exact English question was rerun after the fix, but a post-fix full recording through VB-Cable remains the best final acceptance test.
- Background noise can still produce a plausible-looking false final segment. The current SpeechKit response schema has no confidence value, and EchoDeck has no calibrated local VAD or per-segment discard control.
- SpeechKit chooses one most-probable language per sentence. Very short English terms inside a Russian sentence may still be transliterated even with correct auto configuration.
- The app does not expose an input-device selector; it follows the macOS default input.
- Provider latency uses renderer-observed event time, so it includes IPC/render scheduling and is intentionally user-perceived rather than server-only timing.
- Polza showed one transient `fetch failed`; a retry control/backoff policy is not yet implemented.
- The app and DMG are unsigned and not notarized.

## Final validation commands

| Command | Result |
| --- | --- |
| `npm run typecheck` | PASS |
| `npm test` | PASS — 19 tests |
| `npm run build` | PASS |
| `npm run build:mac` | PASS — arm64 app, DMG, and ZIP |

The freshly packaged `release/mac-arm64/EchoDeck.app` was launched from the project directory, started microphone capture without a worklet error, recognized `EchoDeck packaged transcription test`, and returned to Idle after Stop.

## Recommended next improvements

1. Add an in-app microphone selector and persist the selected `deviceId`.
2. Run a clean VB-Cable/BlackHole acceptance pass and compare word error rate for the listed IT terms.
3. Add an optional configurable technical glossary for prompt-side correction while keeping raw transcript visible.
4. Add a per-provider Retry button and one bounded retry for transient connection failures.
5. Add Playwright/Electron end-to-end tests for input-focus hotkey suppression, context expansion, and latency rendering.
# 2026-07-01 configurable answer model slots

- Replaced the fixed Pro/Lite/Polza GPT-5.5 routing with six `.env`-configured slots.
- Normal mode defaults to three enabled columns: YandexGPT 5.1 Pro, YandexGPT Lite, and Polza Qwen3 Max.
- Polza GPT-5.4 Mini, Polza GPT-4o Mini, and Step 3.7 Flash default to disabled and run only when Benchmark mode is enabled.
- Benchmark mode renders a compact comparison table with status, first-token and complete latency, preview, Copy, and expandable full answers.
- Every slot has independent streaming state, first-token latency, complete latency, timeout classification, and error text.
- Live-test correction: slot 2 now uses `openai/gpt-5.4-mini`; the obsolete `openai/gpt-5-mini` identifier is removed.
- All requests default to temperature `0.2` and a 120-token output limit. Reasoning is omitted unless configured per slot; GPT-5.4 Mini sends `reasoning: { effort: "low" }`.
- An omitted-reasoning Polza request retries once with low effort only when the provider reports that reasoning is mandatory. The warning is logged, not displayed in the UI.
- Validation: `npm run typecheck` PASS; `npm test` PASS (41 tests, including Normal/Benchmark SSR rendering); `npm run build` PASS; `npm run build:mac` PASS.

Historical results below refer to the previous fixed-provider build and are retained as a regression record.

# 2026-07-01 Visual Answer / Ask Screen

- Status: implemented; real Polza vision success is **not claimed** because no user-authorized live screenshot was captured or transmitted during automated QA.
- Vision model/config: Polza `openai/gpt-4o`, temperature `0.2`, max output `220`, first-token timeout `20000ms`.
- Capture: explicit user action only; Electron `desktopCapturer` primary-screen thumbnail, maximum width `1600`, in-memory JPEG quality `0.85`, plus a smaller in-memory preview.
- Permission behavior: denied/restricted macOS screen access produces the exact System Settings guidance in the Visual Answer panel without crashing.
- Streaming: independent coordinator and IPC channel, first-token/complete latency, cancellation/replacement, Copy, screenshot preview, and last visual context.
- Automated coverage: defaults, prompt truncation, text + `image_url` payload, replacement cancellation, timeout state, permission message, toolbar button, and panel SSR.
- Validation: `npm run typecheck` PASS; `npm test` PASS (52 tests); `npm run build` PASS. A fresh `npm run build:mac` was attempted but blocked before execution by the Codex environment usage/approval limit, so existing packaged artifacts do not prove this feature.
- Remaining manual acceptance: grant Screen Recording, capture a real slide/code/chart, verify `openai/gpt-4o` accepts the data URL through this Polza account, record real first-token/complete latency, and verify image readability.

# 2026-07-02 Visual Answer screen permission fix

- Removed the hard `getMediaAccessStatus('screen') === 'granted'` gate. A non-empty thumbnail returned by `desktopCapturer` is now the authoritative success signal; macOS permission status is diagnostic only.
- Added `checkScreenCaptureAvailability()` with app name, executable basename, permission status, source count, usable-thumbnail flag, and sanitized capture error.
- Added a fixed main-process `shell.openExternal` action for the Screen Recording privacy pane and a permission-only UI button.
- Added collapsed screen-capture diagnostics to the Visual Answer error panel. No keys, prompts, screenshot bytes, or base64 content are included.
- Validation: `npm run typecheck` PASS; `npm test` PASS (56 tests); `npm run build` PASS.
