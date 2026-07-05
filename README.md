# EchoDeck

EchoDeck is an answer-first real-time interview assistant for macOS. It listens through Yandex SpeechKit streaming STT, detects likely interviewer questions locally, and starts fast parallel streaming answers from configurable Yandex and Polza.ai model slots.

The transcript is secondary. The main workflow is:

```text
live interviewer speech → partial/final STT → local QuestionDetector → Auto Answer → streaming answer columns
```

EchoDeck is a normal, visible productivity/study window. It includes a **Stealth mode** (`Cmd+Shift+D` or the toolbar button) that prevents the window from being captured by screen-sharing applications (Zoom, Teams, Google Meet, QuickTime Player) while remaining fully visible on the local screen.

## What is implemented

- Live microphone capture in the renderer through Web Audio, resampled to mono 16-bit little-endian PCM.
- Bidirectional Yandex SpeechKit gRPC v3 streaming with partial and final results, automatic backoff, and proactive stream renewal before the five-minute service limit.
- Fast local QuestionDetector that runs on partial/final SpeechKit events without calling an LLM.
- Auto Answer mode that can trigger from stabilized partial text before the full question is finalized.
- Duplicate suppression, cooldown, and final-text replacement logic for noisy partials.
- Timestamped rolling transcript, visibly separated partial text, copy, clear, Start, and Stop controls. Transcript remains available but is not the primary product surface.
- App-level `H` hotkey that is ignored while typing in inputs. It sends the latest detected question when possible, otherwise the recent context plus active partial.
- One to six configurable, parallel streaming answer requests. Normal mode defaults to three readable columns; Benchmark mode runs all six slots in a compact comparison table. One failed model does not delay the others.
- Current detected question panel with source, confidence, language, detection time, and answer request time.
- Current Yandex AI Studio Responses API streaming and Polza Chat Completions SSE parsing.
- Context-isolated preload bridge. API keys never enter the renderer and are never printed in the UI.

The API contracts were checked against the current official documentation:

- [SpeechKit v3 RecognizeStreaming](https://aistudio.yandex.ru/docs/en/speechkit/stt-v3/api-ref/grpc/Recognizer/recognizeStreaming.html)
- [Yandex AI Studio Responses API](https://aistudio.yandex.ru/docs/en/ai-studio/api/Responses/createResponse.html)
- [Polza.ai Chat Completions](https://polza.ai/docs/api-reference/chat/completions)

## Requirements

- macOS 12 or newer
- Node.js 20 or newer
- An active Yandex Cloud billing account
- A Yandex service account/API key allowed to use SpeechKit STT and AI Studio text generation
- A Polza.ai API key

## Install

```bash
npm install
cp .env.example .env
```

Edit `.env` manually. Never commit it.

EchoDeck also includes a dedicated **Settings** screen. It edits the same development `.env` file (or the app user-data `.env` in a packaged build), creates `.env.backup` before every write, and requires a full restart before changes take effect. API keys are masked in the normal settings payload and are revealed or copied only by an explicit action.

The default live workspace keeps the main answer surface visible at all times: YandexGPT 5.1 Pro, YandexGPT Lite, Polza Qwen3 Max, and a compact Polza GPT-4o Vision column. Visual Answer stays beside the text models instead of replacing them. The transcript starts as a thin strip, the screenshot preview is compact, and Visual debug/payload details are absent unless explicitly enabled. Copy transcript, Clear transcript, Benchmark, context details, and **Reset layout** live under **More**.

Click Compact on the toolbar or press Cmd+Shift+C. On Windows and Linux, use Ctrl+Shift+C. Compact Mode is also available under **More**; `UI_SHOW_COMPACT_BUTTON=false` hides only the physical toolbar button. If the primary global shortcut is unavailable, EchoDeck tries Cmd+Option+C on macOS (Ctrl+Alt+C elsewhere) and displays the active fallback in the toolbar.

Drag the separators between the four columns to resize them. EchoDeck stores the widths locally when `UI_REMEMBER_LAYOUT=true`; **More → Reset layout** or **Settings → Reset layout** restores the default `1fr / 1fr / 1fr / .9fr` proportions. Columns stop shrinking at a readable minimum and the workspace scrolls horizontally in a narrow window.

Saved splitter sizes are restored as proportions, not fixed pixels. This lets the same preferred layout expand across fullscreen and ultra-wide displays without leaving an unused band on the right. The answer workspace consumes all height between the compact transcript strip and the fixed bottom Ask field; long text and Visual answers scroll inside their own columns.

UI defaults are configurable:

```env
UI_COMPACT_MODE=true
UI_EXPANDED_VISUAL_DEFAULT=false
UI_SHOW_TRANSCRIPT_DEFAULT=true
UI_SHOW_BENCHMARK_BUTTON=false
UI_ANSWER_FONT_SIZE=15
UI_TRANSCRIPT_FONT_SIZE=13
UI_TRANSCRIPT_DEFAULT_EXPANDED=false
UI_VISUAL_PREVIEW_DEFAULT_EXPANDED=false
UI_SHOW_VISUAL_DEBUG_PANEL=false
UI_REMEMBER_LAYOUT=true
UI_QUESTION_CARD_DETAILS_DEFAULT=false
UI_SHOW_TEXT_CONTEXT_INLINE=false
UI_DARK_MODE=true
```

The top status area is a single **Detected Question Card**. Before listening it shows one quiet waiting message. Once EchoDeck understands a question, the question becomes the dominant text with compact source, language, confidence, and context pills. **Details** reveals timestamps, full TextSession counters, topic, and the raw STT snippet; long questions stay clamped to two lines until Details is opened. `UI_QUESTION_CARD_DETAILS_DEFAULT=true` opens that disclosure initially. `UI_SHOW_TEXT_CONTEXT_INLINE=true` adds the character counter beside the compact `Context ON · N turns` pill.

The transcript remains immediately below the question card as a low-emphasis single-line strip (`Transcript · N segments · Listening`). Select it to reveal the full transcript without changing the four-column answer workspace.

```dotenv
YANDEX_API_KEY=your_service_account_api_key
YANDEX_FOLDER_ID=your_folder_id
YANDEX_STT_LANGUAGE=auto
YANDEX_STT_SAMPLE_RATE=16000

YANDEX_GPT_PRO_MODEL_URI=the_exact_pro_model_uri_from_ai_studio
YANDEX_GPT_LITE_MODEL_URI=the_exact_lite_model_uri_from_ai_studio

POLZA_API_KEY=your_polza_key
POLZA_BASE_URL=https://polza.ai/api/v1

VISION_PROVIDER=polza
VISION_MODEL=openai/gpt-4o
VISION_MODEL_LABEL=Polza GPT-4o Vision
VISION_MAX_TOKENS=220
VISION_TEMPERATURE=0.2
VISION_TIMEOUT_MS=20000
VISION_SCREENSHOT_MAX_WIDTH=1600
VISION_SCREENSHOT_JPEG_QUALITY=0.85
VISION_HIDE_APP_BEFORE_CAPTURE=true
VISION_CAPTURE_HIDE_DELAY_MS=200
VISUAL_DEBUG=false
VISUAL_FOLLOWUP_ENABLED=true
VISUAL_FOLLOWUP_HISTORY_TURNS=6
VISUAL_FOLLOWUP_MAX_CONTEXT_CHARS=2500
VISION_VOICE_FOLLOWUP_ENABLED=true
VISION_VOICE_FOLLOWUP_WINDOW_SECONDS=15
VISION_VOICE_FOLLOWUP_SHORTCUT=CommandOrControl+Shift+V

ANSWER_MODEL_1_PROVIDER=yandex
ANSWER_MODEL_1_LABEL=YandexGPT 5.1 Pro
ANSWER_MODEL_1_MODEL_URI_ENV=YANDEX_GPT_PRO_MODEL_URI
ANSWER_MODEL_1_ENABLED=true
ANSWER_MODEL_1_REASONING=omit

ANSWER_MODEL_2_PROVIDER=yandex
ANSWER_MODEL_2_LABEL=YandexGPT Lite
ANSWER_MODEL_2_MODEL_URI_ENV=YANDEX_GPT_LITE_MODEL_URI
ANSWER_MODEL_2_ENABLED=true
ANSWER_MODEL_2_REASONING=omit

ANSWER_MODEL_3_PROVIDER=polza
ANSWER_MODEL_3_LABEL=Polza Qwen3 Max
ANSWER_MODEL_3_MODEL=qwen/qwen3-max
ANSWER_MODEL_3_ENABLED=true
ANSWER_MODEL_3_REASONING=omit

ANSWER_MODEL_4_PROVIDER=polza
ANSWER_MODEL_4_LABEL=Polza GPT-5.4 Mini
ANSWER_MODEL_4_MODEL=openai/gpt-5.4-mini
ANSWER_MODEL_4_ENABLED=false
ANSWER_MODEL_4_REASONING=low

ANSWER_MODEL_5_PROVIDER=polza
ANSWER_MODEL_5_LABEL=Polza GPT-4o Mini
ANSWER_MODEL_5_MODEL=openai/gpt-4o-mini
ANSWER_MODEL_5_ENABLED=false
ANSWER_MODEL_5_REASONING=omit

ANSWER_MODEL_6_PROVIDER=polza
ANSWER_MODEL_6_LABEL=Step 3.7 Flash
ANSWER_MODEL_6_MODEL=stepfun/step-3.7-flash
ANSWER_MODEL_6_ENABLED=false
ANSWER_MODEL_6_REASONING=omit

ANSWER_LANGUAGE_MODE=auto
ANSWER_MAX_TOKENS=120
ANSWER_TEMPERATURE=0.2
ANSWER_HOTKEY=H
TRANSCRIPT_WINDOW_SECONDS=15

TEXT_CONTEXT_ENABLED=true
TEXT_CONTEXT_MODE=custom
TEXT_CONTEXT_MAX_TURNS=999
TEXT_CONTEXT_MAX_CHARS=20000
TEXT_CONTEXT_AUTO_SUMMARY=false
TEXT_CONTEXT_DEBUG=false
 TEXT_CONTEXT_NEW_TOPIC_SHORTCUT=CommandOrControl+Shift+N
 STEALTH_SHORTCUT=CommandOrControl+Shift+D

 AUTO_ANSWER=true
AUTO_ANSWER_ON_PARTIAL=true
AUTO_ANSWER_DEBOUNCE_MS=400
AUTO_ANSWER_CONTEXT_SECONDS=8
AUTO_ANSWER_MIN_CHARS=20
AUTO_ANSWER_COOLDOWN_MS=6000
ANSWER_PROVIDER_FIRST_TOKEN_TIMEOUT_MS=10000
```

Do not invent model URIs. Copy the exact URI for each model from your Yandex AI Studio folder/model page. `YANDEX_FOLDER_ID` is visible in the AI Studio folder URL and is also used by the Responses API through the `x-folder-id` header.

`YANDEX_STT_LANGUAGE=auto` enables sentence-level automatic language detection and is the recommended mode for Russian interviews containing English IT terms or full English questions. EchoDeck explicitly sends SpeechKit's `WHITELIST` with `language_code=['auto']`; omitting this block does not enable automatic detection. Use `ru-RU` for almost entirely Russian audio or `en-US` for almost entirely English audio.

`ANSWER_LANGUAGE_MODE=auto` makes normal and Visual providers follow the latest clear question. `ru` prefers Russian and `en` prefers English, while an explicit request for another language still wins. The legacy `ANSWER_LANGUAGE` variable is accepted only as a fallback.

## Answer model slots and Benchmark mode

Slots `ANSWER_MODEL_1_*` through `ANSWER_MODEL_6_*` are defined in `.env.example`. Normal mode renders and calls only slots with `ENABLED=true`, which defaults to YandexGPT 5.1 Pro, YandexGPT Lite, and Polza Qwen3 Max (`qwen/qwen3-max`). Polza GPT-5.4 Mini (`openai/gpt-5.4-mini`), Polza GPT-4o Mini, and Step 3.7 Flash are disabled benchmark-only slots.

The toolbar **Benchmark** switch temporarily runs all six configured slots, including disabled experimental slots. Instead of six narrow reading columns, Benchmark mode uses a compact comparison table with model, status, first-token latency, complete latency, answer preview, Copy, and an expandable full answer. Switch it off to return to the three readable Normal columns. Live requests default to temperature `0.2` and a 120-token output limit.

`ANSWER_MODEL_N_REASONING` accepts `omit`, `low`, `medium`, `high`, or `disabled`. `omit` sends no reasoning field; this is the safe default for Polza models. GPT-5.4 Mini defaults to `low`, which sends the documented `reasoning: { effort: "low" }` shape. `disabled` sends `reasoning: { enabled: false }` and should only be selected for a model that explicitly supports disabling reasoning. Yandex requests never receive Polza reasoning fields. If an `omit` Polza request reports mandatory reasoning, EchoDeck logs a warning and retries that model once with `low`.

## Visual Answer / Ask Screen

**Ask Screen** captures the display under the cursor once, combines it with the current detected question, the latest 10–15 seconds of transcript, and any text currently typed in the manual question field, then streams a separate visual answer from Polza `openai/gpt-4o`. The toolbar button works inside EchoDeck. The Electron global shortcut works while Chrome, a browser tab, a code editor, a video call, or another app is focused. It never runs automatically and does not block normal audio Auto Answer.

The default global shortcut is `Cmd+Shift+S` on macOS (`CommandOrControl+Shift+S` in Electron accelerator syntax). If that accelerator is already reserved, EchoDeck automatically tries `Cmd+Option+S` (`CommandOrControl+Option+S`). The toolbar always displays the accelerator that was actually registered and shows a warning if neither can be registered. Configure both choices in `.env`:

```dotenv
VISION_GLOBAL_SHORTCUT=CommandOrControl+Shift+S
VISION_GLOBAL_SHORTCUT_FALLBACK=CommandOrControl+Option+S
```

The screenshot is held only in memory. EchoDeck selects the display under the cursor (falling back to the primary display), requests a screen thumbnail through Electron `desktopCapturer`, limits it to `VISION_SCREENSHOT_MAX_WIDTH`, converts it to JPEG at `VISION_SCREENSHOT_JPEG_QUALITY`, and sends it as an OpenAI-compatible `image_url` data URL. When EchoDeck is focused, `VISION_HIDE_APP_BEFORE_CAPTURE=true` briefly hides it for `VISION_CAPTURE_HIDE_DELAY_MS` (200 ms by default), captures the content underneath, and restores EchoDeck before the provider request. Set the option to `false` if hiding causes window-manager issues.

The Visual workspace column shows capture/send/stream/complete/error state, user-perceived latency, a small validated thumbnail, the latest answer, typed follow-up, voice follow-up, Copy, Preview, and Expand controls. **Expand** opens a focused overlay; **Back to Live** or `Esc` closes it and returns to the exact same four-column workspace. The full conversation remains scrollable and follows new streamed chunks. Copy always copies the complete latest visual answer, including text outside the visible area. Pressing Ask Screen again cancels and replaces the previous visual request. If the manual question field contains text, that question has priority over transcript context. Quiz and multiple-choice screenshots are answered directly instead of being generically described.

`VISUAL_DEBUG=false` and `UI_SHOW_VISUAL_DEBUG_PANEL=false` keep payload details out of the normal workspace. Enable both and fully restart EchoDeck to reveal the compact **Debug / payload details** disclosure. The safe summary can verify `imageAttached=true` plus `detectedQuestion`, `recentContext`, optional `manualQuestion`, session/follow-up metadata, image MIME, prefix, and length. It never shows image base64, the API key, or the full raw payload.

The transcript starts collapsed when `UI_TRANSCRIPT_DEFAULT_EXPANDED=false`. Its strip shows listening state, segment count, and up to two recent lines without reserving a full column. Select the strip to expand the complete transcript and select it again to collapse.

On macOS, Screen Recording permission is still required. Enable EchoDeck under **System Settings → Privacy & Security → Screen Recording**, then fully restart the app. In development, enable Electron and, if necessary, Terminal; the packaged build appears as EchoDeck.

## Visual Follow-up Chat

After **Ask Screen** completes, use the input under the Visual Answer panel to ask another question about the same screenshot. Press Enter or click **Ask follow-up**; Shift+Enter adds a newline. EchoDeck keeps the full screenshot only in Electron main-process memory, preserves a compact visual conversation, and streams each new answer into that conversation. No screenshot is written to disk.

For a hands-free follow-up, speak the question through the existing Yandex SpeechKit transcription and then click **Ask visual from speech** or press `Cmd+Shift+V` (`CommandOrControl+Shift+V`). This action is always explicit: transcript updates alone never send a visual request. EchoDeck prefers a recently detected question, then the latest final transcript segment, a meaningful partial, and finally the recent transcript window. The selected speech is capped at 500 characters and appears as **You (voice)** in the visual conversation.

Every follow-up explicitly resends the previous screenshot to Polza `openai/gpt-4o`; it does not rely on the provider retaining the image. The request also includes the initial detected question/context, the latest follow-up, and a bounded history. `VISUAL_FOLLOWUP_HISTORY_TURNS` defaults to 6 turns and `VISUAL_FOLLOWUP_MAX_CONTEXT_CHARS` defaults to 2500 characters. A new **Ask Screen** capture creates a new visual session and clears the old follow-up history.

Set `VISUAL_FOLLOWUP_ENABLED=false` to remove the follow-up UI and reject follow-up IPC requests. While a visual request is streaming, the input is disabled.

Voice follow-up is controlled independently with `VISION_VOICE_FOLLOWUP_ENABLED`. `VISION_VOICE_FOLLOWUP_WINDOW_SECONDS` defaults to 15 seconds, and `VISION_VOICE_FOLLOWUP_SHORTCUT` configures its global accelerator. The button and shortcut require an existing visual session, recent speech, and no active visual stream. Each typed or voice follow-up resends the same screenshot to Polza; EchoDeck never writes it to disk.

## Stealth mode

**Stealth mode** prevents EchoDeck's window from being captured by screen-sharing and recording apps (Zoom, Teams, Google Meet, QuickTime Player, OBS, etc.) while keeping it fully visible on the local screen.

On macOS, the feature calls `[window setSharingType:NSWindowSharingNone]` on the underlying `NSWindow`, which tells the system to exclude the window from screen-capture APIs. No additional system permissions (like Screen Recording) are required — only window-level attributes are modified.

### Usage

- **Keyboard shortcut:** Press `Cmd+Shift+D` by default (configurable via `STEALTH_SHORTCUT` in `.env`) — global, works even when EchoDeck is not focused.
- **Toolbar button:** Click the **Stealth** button in the toolbar (toggles between **Stealth ON** and **Stealth OFF**).
- **Settings:** Configure the shortcut under **Settings → Hotkeys → Stealth mode**. Restart to apply.
- **Indicator:** The toolbar button shows an `EyeOff` icon and purple highlight when stealth is active.

When stealth is enabled, any screen share or recording that includes EchoDeck's area will show a blank or black rectangle where the window sits. The local display remains unaffected.

### How it works

1. The main process registers a global shortcut (`CommandOrControl+Shift+D`).
2. When triggered, it calls `mainWindow.setContentProtection(true)`, which sets `NSWindowSharingNone` on macOS.
3. The renderer is notified via IPC and updates the UI indicator.
4. Toggling off restores `NSWindowSharingDefault` via `setContentProtection(false)`.

The implementation uses Electron's built-in `BrowserWindow.setContentProtection()` API — no native addon or helper binary is needed.

## Text Topic Context

Normal Auto Answer, manual questions, and **Ask last 15s / H** share a separate text topic session. Each question is added immediately; once the parallel responses finish, EchoDeck stores only one successful assistant answer using this priority: YandexGPT 5.1 Pro, YandexGPT Lite, then Polza Qwen3 Max. Later questions can therefore resolve references such as “this”, “it”, “это”, or “этого” from the recent topic.

The recommended interview setting is `TEXT_CONTEXT_MODE=custom`, `TEXT_CONTEXT_MAX_TURNS=999`, and `TEXT_CONTEXT_MAX_CHARS=20000`. The 999-turn value is a practical non-limiting count; the 20,000-character cap is the real safety limit that keeps prompts bounded. Benchmark requests may use the same context, but experimental benchmark-only answers are never stored in the session. Set `TEXT_CONTEXT_ENABLED=false` to stop retaining or sending text topic context. Automatic summarization is not implemented; `TEXT_CONTEXT_AUTO_SUMMARY` remains `false`.

Context is kept until **New topic** is pressed or EchoDeck restarts. Press **New topic** or `Cmd+Shift+N` (`CommandOrControl+Shift+N`) to forget only the text topic. This does not stop SpeechKit, clear the transcript, or change the Visual Answer screenshot/session. The next normal question starts a fresh topic. `TEXT_CONTEXT_DEBUG=true` adds a collapsed **Show text context** view containing exactly the compact, safe text context; API keys and raw provider payloads are never shown.

```dotenv
TEXT_CONTEXT_ENABLED=true
TEXT_CONTEXT_MODE=custom
TEXT_CONTEXT_MAX_TURNS=999
TEXT_CONTEXT_MAX_CHARS=20000
TEXT_CONTEXT_AUTO_SUMMARY=false
TEXT_CONTEXT_DEBUG=false
TEXT_CONTEXT_NEW_TOPIC_SHORTCUT=CommandOrControl+Shift+N
```

## Auto Answer mode

`AUTO_ANSWER=true` is the intended default. With it enabled, EchoDeck continuously watches SpeechKit partial and final events:

1. A partial/final text update reaches the local QuestionDetector immediately.
2. If it looks like an interviewer question and is long enough, the app shows it in **Current detected question**.
3. For partial text, EchoDeck waits `AUTO_ANSWER_DEBOUNCE_MS` milliseconds so the text can stabilize.
4. It starts all active answer models in parallel and labels the request as **Auto partial** or **Auto final**.
5. If a final result materially changes a still-streaming partial question, the old answer request is cancelled and restarted.
6. Near-duplicate questions are suppressed for `AUTO_ANSWER_COOLDOWN_MS`.

The detector is intentionally local and fast. It recognizes Russian and English question phrases such as `что`, `как`, `объясните`, `имеете ли`, `what`, `why`, `can you`, `explain`, `difference between`, plus question marks and short question-like phrases. It avoids obvious candidate answer phrases such as `да у меня был опыт` and `я бы сначала...`, and ignores household assistant commands such as timers, lights, music, calls, and reminders.

Before models are called, EchoDeck extracts a short latest question candidate from the raw partial/final STT. It splits noisy text by punctuation and soft interview separators such as `хорошо`, `отлично`, `следующий вопрос`, `последний вопрос`, and `практический вопрос`. This prevents giant mixed transcript chunks from being sent as the question.

If a provider stays in Connecting and does not produce a first streamed token within `ANSWER_PROVIDER_FIRST_TOKEN_TIMEOUT_MS`, only that provider column turns into an error. Other providers continue independently.

To disable automatic triggers and use EchoDeck like a manual assistant:

```dotenv
AUTO_ANSWER=false
```

The `H` fallback remains available. It uses physical `KeyboardEvent.code === "KeyH"`, so it still works on a Russian keyboard layout, and it is ignored while focus is inside the manual input.

## Yandex permissions and key setup

1. Create or choose a Yandex Cloud folder with an active billing account.
2. Create a service account in that folder.
3. Grant it `ai.speechkit-stt.user` and `ai.languageModels.user` (or suitably broader) roles.
4. Create an API key with the required AI scopes. Current Yandex documentation lists `yc.ai.speechkitStt.execute` and an AI Studio text-generation scope; available scope names can vary by key UI generation, so use the current console recommendations.
5. Put the secret API key in `YANDEX_API_KEY`; do not paste it into source files.

SpeechKit authenticates the service-account API key as `Authorization: Api-Key …`. AI Studio text requests also include the configured folder ID. EchoDeck requires the folder ID because text generation needs it even though SpeechKit can infer a service account's home folder.

## Run in development

```bash
npm run dev
```

The Electron window opens automatically. On first Start, macOS asks for microphone permission. If it was denied previously, open:

`System Settings → Privacy & Security → Microphone → EchoDeck`

Restart the app after changing permission.

## Build the macOS app

```bash
npm run build:mac
```

Unsigned DMG and ZIP artifacts are written to `release/`. On another Mac, Gatekeeper may require Control-click → Open because the MVP is not notarized. Production distribution should add an Apple Developer ID, hardened runtime, signing, and notarization.

## Exact test sequence

### 1. Manual question test

1. Launch with `npm run dev`.
2. Type `What is a JavaScript closure?` in the bottom field.
3. Press Enter or click Ask.
4. Confirm the three enabled columns immediately show Connecting/Streaming independently, then Complete.
5. Use each Copy answer button.

This test does not require microphone access, but it does require all three LLM credentials/model URIs.

### 2. Polza streaming test

1. Temporarily leave the Yandex model URIs empty while keeping `POLZA_API_KEY` configured.
2. Ask a manual question.
3. Confirm the enabled Qwen column streams while the two Yandex columns show clear setup errors.
4. Restore the Yandex model URIs.

### 3. YandexGPT streaming test

1. Configure `YANDEX_API_KEY`, `YANDEX_FOLDER_ID`, and the exact Pro model URI.
2. Ask `Объясни замыкание в JavaScript в двух предложениях.`
3. Confirm Pro streams in Russian and finishes in two to four short sentences.
4. Confirm both Pro and Lite stream independently; switch on Benchmark to compare them with the disabled Polza models. A failure must not stop other models.

### 4. SpeechKit Auto Answer microphone test

1. Click Start and approve microphone access.
2. Ask a clear question, for example: `Can you explain the difference between REST API and GraphQL?`
3. Confirm **Current detected question** appears while the transcript may still be partial.
4. Confirm answer columns switch to Connecting/Streaming automatically without pressing `H`.
5. Confirm source labels show **Auto partial** or **Auto final** and latency badges appear.
6. Press `H` while focus is outside the question input. Confirm it still works as a manual fallback.
7. Click Stop and confirm the microphone indicator returns to Idle.

### 5. Recorded mixed-language interview test

1. Set `YANDEX_STT_LANGUAGE=auto`, `ANSWER_LANGUAGE_MODE=auto`, and `TRANSCRIPT_WINDOW_SECONDS=15`, then fully restart the app.
2. Prefer routing the recording through a virtual input such as VB-Cable or BlackHole. If that is unavailable, play it through speakers and record that lower-quality route in the QA notes.
3. Click Start before playback. Confirm italic partial text changes during speech and turns into timestamped final segments.
4. Do not press `H` after the first clear question. Confirm Auto Answer triggers by itself.
5. Press `H` after another question while focus is outside the manual input. Expand **Last sent question/context** and verify that the detected question plus short context were sent.
6. Confirm each provider shows independent status plus `first` and `complete` latency badges. One provider failure must not block the others.
7. Test one Russian question and one complete English question. With `ANSWER_LANGUAGE_MODE=auto`, answers must follow the question language.
8. Click Stop while a partial is visible. Confirm the active words remain as a final transcript segment and can still be used by the fallback.

### 6. Visual Answer test

1. Open a slide, architecture diagram, chart, table, screenshot, or code editor and place the cursor on that display.
2. Optionally speak a question or type a focused manual question without submitting it.
3. Keep the other app focused and press `Cmd+Shift+S`, or return to EchoDeck and press **Ask Screen**. If the primary shortcut conflicts with another app, use the fallback shown in the toolbar (`Cmd+Option+S` by default).
4. Confirm a screenshot preview appears and the status advances through Capturing, Sending, Streaming, and Complete.
5. Confirm the visual answer streams inside the fourth workspace column while all three text model columns remain visible. If Visual debug is enabled, expand **Debug / payload details** to inspect the safe question/transcript summary.
6. Ask a follow-up and confirm the same preview remains while a new user/assistant turn streams into the visual conversation.
7. Press Ask Screen twice during a slow request and confirm the first request is replaced.

### 7. Edge-case checklist

- Press `H` with an empty transcript: a clear non-crashing notice should appear.
- Type `h` inside the manual field: it must remain input text and must not trigger an answer request.
- Hold `H`: repeated keyboard events must not launch duplicate requests.
- Change the macOS keyboard layout: the physical H hotkey still works through `KeyboardEvent.code`.
- Start/Stop repeatedly and confirm the microphone returns to Idle.
- Clear while listening and copy while partial text is active.
- Stop while a partial is active; the last words must remain in the transcript.
- Disconnect a provider or use an invalid endpoint and confirm only that column fails.

## Architecture

```text
Microphone → AudioWorklet → mono PCM16 → preload IPC → Electron main
                                                     → SpeechKit gRPC v3
                                                     → partial/final IPC events
                                                     → local QuestionDetector
                                                     → Auto Answer gate/debounce/cooldown

Detected question / manual fallback → preload IPC → Electron main
                                                ├─ enabled Yandex Responses SSE slots
                                                └─ enabled Polza Chat Completions SSE slots
                                                     → independent chunk IPC events

Toolbar Ask Screen ───────────────┐
Electron global shortcut → IPC ───┴→ shared renderer Ask Screen flow
                                      → Electron main → desktopCapturer cursor-display JPEG
                                      → main-memory VisualSession
                                      → Polza openai/gpt-4o multimodal Chat Completions SSE

Visual follow-up → preload IPC → existing main-memory screenshot + bounded turn history
                               → resend image_url to Polza → streaming Visual Answer IPC events
```

The renderer owns presentation state and the rolling timestamped transcript. Electron main owns credentials, provider clients, request cancellation, SpeechKit reconnection, and network error translation. The preload exposes a small typed API; Node integration is disabled.

## Troubleshooting

- **Setup required banner:** Add every named variable to `.env`, then fully restart `npm run dev`.
- **Microphone permission denied:** Enable the app in macOS Privacy & Security. A terminal-launched unsigned dev app can appear under Electron or your terminal host.
- **SpeechKit `UNAUTHENTICATED` / `PERMISSION_DENIED`:** Verify the API key scopes, service-account roles, billing status, and that the key belongs to the intended folder.
- **SpeechKit connects but no text appears:** Keep `YANDEX_STT_SAMPLE_RATE=16000`; verify the selected microphone in macOS Sound settings and speak continuously for a few seconds.
- **Yandex model error:** Copy the exact current model URI from AI Studio. The app intentionally does not guess defaults.
- **Polza 401/403:** Check `POLZA_API_KEY`. The app sends it only as a Bearer token to the configured Polza base URL.
- **Polza model unavailable:** Verify the affected `ANSWER_MODEL_N_MODEL` identifier is available to your Polza account.
- **Screen Recording permission denied in dev mode:** Enable Screen Recording for Electron. If capture still fails, also enable Terminal. Fully stop `npm run dev` with `Ctrl+C`, quit Electron, and restart `npm run dev`. If macOS shows multiple stale Electron entries, remove the old entries and grant permission again to the active Electron/Terminal process. The Visual Answer error panel includes **Open Screen Recording Settings** plus collapsed non-secret diagnostics showing the app name, executable basename, macOS status, source count, and thumbnail availability.
- **Global Ask Screen shortcut unavailable:** Another app may own both configured accelerators. Change `VISION_GLOBAL_SHORTCUT` and `VISION_GLOBAL_SHORTCUT_FALLBACK`, fully restart EchoDeck, and check the registered accelerator in the toolbar or collapsed Visual Answer shortcut diagnostics.
- **Vision model rejects image input:** Confirm `VISION_PROVIDER=polza`, `VISION_MODEL=openai/gpt-4o`, and inspect the exact Polza response shown in the Visual Answer panel.
- **Visual timeout:** Increase `VISION_TIMEOUT_MS` or retry on a stable connection. Ask Screen cancels the prior visual request before retrying.
- **Screenshot unreadable:** Increase `VISION_SCREENSHOT_MAX_WIDTH` or JPEG quality, place the cursor on the intended display, and keep the relevant slide/code visible. EchoDeck hides itself briefly when it is the focused window unless `VISION_HIDE_APP_BEFORE_CAPTURE=false`.
- **Preview unavailable:** The provider request can still succeed independently. Confirm the renderer CSP contains `img-src 'self' data: blob:` and restart the current build.
- **No answer on `H`:** The hotkey is app-level and disabled while an input is focused. Click the transcript or an answer column first.
- **English is rendered as Russian phonetics in `auto`:** Fully restart the current build. EchoDeck must send `language_code=['auto']`; older builds incorrectly omitted the language restriction block.
- **Build opens but transcription fails:** Confirm `electron/proto` was packaged into `Contents/Resources/proto`; the builder config does this through `extraResources`.

## Useful checks

```bash
npm run typecheck
npm test
npm run build
```
