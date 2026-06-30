# EchoDeck

EchoDeck is a normal, visible macOS productivity window for continuous Yandex SpeechKit transcription and fast parallel answers from YandexGPT Pro, YandexGPT Lite, and Polza.ai. It deliberately has no stealth, screen-share hiding, hidden overlay, or detection-evasion behavior.

## What is implemented

- Live microphone capture in the renderer through Web Audio, resampled to mono 16-bit little-endian PCM.
- Bidirectional Yandex SpeechKit gRPC v3 streaming with partial and final results, automatic backoff, and proactive stream renewal before the five-minute service limit.
- Timestamped rolling transcript, visibly separated partial text, copy, clear, Start, and Stop controls.
- App-level `H` hotkey that is ignored while typing in inputs. It sends the last configured transcript window plus the active partial.
- Three parallel, independent streaming answer requests. One failed provider does not delay the others.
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

```dotenv
YANDEX_API_KEY=your_service_account_api_key
YANDEX_FOLDER_ID=your_folder_id
YANDEX_STT_LANGUAGE=en-US
YANDEX_STT_SAMPLE_RATE=16000

YANDEX_GPT_PRO_MODEL_URI=the_exact_pro_model_uri_from_ai_studio
YANDEX_GPT_LITE_MODEL_URI=the_exact_lite_model_uri_from_ai_studio

POLZA_API_KEY=your_polza_key
POLZA_BASE_URL=https://polza.ai/api/v1
POLZA_MODEL=openai/gpt-5.5

ANSWER_LANGUAGE=en
ANSWER_HOTKEY=H
TRANSCRIPT_WINDOW_SECONDS=15
```

Do not invent model URIs. Copy the exact URI for each model from your Yandex AI Studio folder/model page. `YANDEX_FOLDER_ID` is visible in the AI Studio folder URL and is also used by the Responses API through the `x-folder-id` header.

`YANDEX_STT_LANGUAGE=en-US` optimizes recognition for English speech. Set it to `auto` for automatic language detection or `ru-RU` for Russian. `ANSWER_LANGUAGE=en` makes every provider answer in English; use `auto` to match the question language.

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
4. Confirm all three columns immediately show Connecting/Streaming independently, then Complete.
5. Use each Copy answer button.

This test does not require microphone access, but it does require all three LLM credentials/model URIs.

### 2. Polza streaming test

1. Temporarily leave the Yandex model URIs empty while keeping `POLZA_API_KEY` configured.
2. Ask a manual question.
3. Confirm the Polza column streams text and completes while the two Yandex columns show clear setup errors.
4. Restore the Yandex model URIs.

### 3. YandexGPT streaming test

1. Configure `YANDEX_API_KEY`, `YANDEX_FOLDER_ID`, and both exact model URIs.
2. Ask `Объясни замыкание в JavaScript в двух предложениях.`
3. Confirm Pro and Lite stream independently in Russian and finish in two to four short sentences.
4. If one fails, its column shows the HTTP/API error without stopping the other providers.

### 4. SpeechKit microphone test

1. Click Start and approve microphone access.
2. Speak for 20–30 seconds, mixing complete sentences with a short pause.
3. Confirm muted italic partial text changes live and becomes a timestamped final segment after an utterance boundary.
4. Press `H` while focus is outside the question input. Confirm only roughly the last 15 seconds plus the active partial are sent to the answer columns.
5. Click Stop and confirm the microphone indicator returns to Idle.

## Architecture

```text
Microphone → AudioWorklet → mono PCM16 → preload IPC → Electron main
                                                     → SpeechKit gRPC v3
                                                     → partial/final IPC events

Recent transcript / manual question → preload IPC → Electron main
                                                ├─ YandexGPT Pro Responses SSE
                                                ├─ YandexGPT Lite Responses SSE
                                                └─ Polza Chat Completions SSE
                                                     → independent chunk IPC events
```

The renderer owns presentation state and the rolling timestamped transcript. Electron main owns credentials, provider clients, request cancellation, SpeechKit reconnection, and network error translation. The preload exposes a small typed API; Node integration is disabled.

## Troubleshooting

- **Setup required banner:** Add every named variable to `.env`, then fully restart `npm run dev`.
- **Microphone permission denied:** Enable the app in macOS Privacy & Security. A terminal-launched unsigned dev app can appear under Electron or your terminal host.
- **SpeechKit `UNAUTHENTICATED` / `PERMISSION_DENIED`:** Verify the API key scopes, service-account roles, billing status, and that the key belongs to the intended folder.
- **SpeechKit connects but no text appears:** Keep `YANDEX_STT_SAMPLE_RATE=16000`; verify the selected microphone in macOS Sound settings and speak continuously for a few seconds.
- **Yandex model error:** Copy the exact current model URI from AI Studio. The app intentionally does not guess defaults.
- **Polza 401/403:** Check `POLZA_API_KEY`. The app sends it only as a Bearer token to the configured Polza base URL.
- **Polza model unavailable:** Verify `openai/gpt-5.5` is present for your Polza account or set `POLZA_MODEL` to the provider-authorized identifier requested by your account.
- **No answer on `H`:** The hotkey is app-level and disabled while an input is focused. Click the transcript or an answer column first.
- **Build opens but transcription fails:** Confirm `electron/proto` was packaged into `Contents/Resources/proto`; the builder config does this through `extraResources`.

## Useful checks

```bash
npm run typecheck
npm test
npm run build
```
