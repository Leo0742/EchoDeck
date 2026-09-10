<p align="right">
  <a href="README.md">Русский</a> · <b>English</b>
</p>

# EchoDeck

<p align="center">
  <b>Real-time AI interview and study assistant for macOS</b><br />
  Live Speech-to-Text · Local question detection · Parallel LLM streaming · Visual screen Q&A · Context-aware follow-ups
</p>

<p align="center">
  <a href="https://www.electronjs.org/"><img src="https://img.shields.io/badge/Electron-334155?style=for-the-badge&logo=electron&logoColor=9FEAF9" alt="Electron" /></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-334155?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-334155?style=for-the-badge&logo=typescript&logoColor=60A5FA" alt="TypeScript" /></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-334155?style=for-the-badge&logo=vite&logoColor=646CFF" alt="Vite" /></a>
  <a href="https://grpc.io/"><img src="https://img.shields.io/badge/gRPC-334155?style=for-the-badge&logo=google&logoColor=white" alt="gRPC" /></a>
  <a href="https://aistudio.yandex.ru/"><img src="https://img.shields.io/badge/Yandex%20SpeechKit-334155?style=for-the-badge&logo=yandexcloud&logoColor=white" alt="Yandex SpeechKit" /></a>
  <a href="https://vitest.dev/"><img src="https://img.shields.io/badge/Vitest-334155?style=for-the-badge&logo=vitest&logoColor=6E9F18" alt="Vitest" /></a>
</p>

<p align="center">
  <a href="TECHNICAL.md"><b>Technical documentation</b></a> ·
  <a href="QA_REPORT.md">QA report</a> ·
  <a href="REAL_WORKFLOW_QA.md">Real-workflow QA</a> ·
  <a href="detector-lab/README.md">Question Detector Lab</a>
</p>

## Overview

EchoDeck is a macOS desktop application built around an answer-first real-time workflow. It captures live microphone audio, streams it to Yandex SpeechKit, detects likely interviewer or technical questions locally, and sends the detected question to multiple configurable language-model providers in parallel.

The transcript is intentionally secondary to the answer workspace. EchoDeck can begin an answer from a stabilized partial Speech-to-Text result instead of waiting for the entire utterance to finish, while duplicate suppression, cooldown logic, and final-result replacement reduce repeated or stale requests.

A separate **Visual Answer** workflow can capture the display under the cursor, combine the screenshot with the current spoken/manual context, and stream a multimodal answer. Follow-up questions reuse the same in-memory screenshot and a bounded visual conversation history.

For the complete low-level configuration, provider contracts, environment variables, shortcut behavior, testing procedure, troubleshooting, and implementation notes, see **[TECHNICAL.md](TECHNICAL.md)**. The previous detailed README was preserved there rather than deleted.

## What this project demonstrates

- **Desktop application engineering** with Electron, React, TypeScript, Vite, context isolation, typed IPC boundaries, global shortcuts, native permissions, packaging, and macOS-specific window behavior.
- **Real-time audio and STT processing** with Web Audio, `AudioWorklet`, mono PCM16 conversion, Yandex SpeechKit gRPC v3 duplex streaming, partial/final events, exponential reconnect backoff, and proactive stream renewal.
- **Local NLP-style question detection** without an LLM call: bilingual RU/EN rules, STT artifact normalization, interview/technical prompt patterns, context-aware short follow-ups, candidate extraction, confidence scoring, duplicate detection, and false-positive suppression.
- **Parallel AI-provider orchestration** with independent Yandex AI Studio and Polza.ai streaming requests, first-token/complete latency tracking, provider-specific failures, cancellation, timeout isolation, configurable model slots, and Benchmark mode.
- **Multimodal screen Q&A** with cursor-display selection, Electron `desktopCapturer`, JPEG resizing, OpenAI-compatible `image_url` payloads, replaceable visual requests, in-memory screenshot sessions, typed and voice follow-ups, and bounded history.
- **Stateful conversational context** with a separate text-topic session, deduplicated user turns, bounded character/turn limits, preferred successful answer selection, and explicit **New topic** reset behavior.
- **Product and reliability work** through Settings, Compact Mode, resizable workspaces, defensive error states, extensive Vitest coverage, dedicated QA reports, and a standalone Question Detector evaluation lab.

## Product workflow

```text
live speech
   ↓
Web Audio / AudioWorklet
   ↓
mono PCM16
   ↓
Yandex SpeechKit gRPC v3
   ↓
partial + final STT
   ↓
local QuestionDetector
   ↓
Auto Answer gate / debounce / dedupe
   ↓
parallel streaming model answers
```

The screen workflow runs independently:

```text
Ask Screen / global shortcut
   ↓
display under cursor
   ↓
Electron desktopCapturer → JPEG
   ↓
spoken + manual context + screenshot
   ↓
multimodal provider
   ↓
streaming Visual Answer + follow-up session
```

## Screenshot

<p align="center">
  <img src="design/implementation-final.png" alt="EchoDeck live answer workspace" width="92%" />
</p>

## Architecture

```mermaid
flowchart LR
    Mic[Microphone] --> Audio[Web Audio / AudioWorklet]
    Audio --> PCM[Mono PCM16]
    PCM --> Preload[Typed preload IPC]
    Preload --> Main[Electron main process]

    Main --> STT[Yandex SpeechKit gRPC v3]
    STT --> Events[Partial / Final STT]
    Events --> Detector[Local QuestionDetector]
    Detector --> Gate[Auto Answer gate]
    Gate --> Main

    Main --> Yandex[Yandex AI Studio Responses API]
    Main --> Polza[Polza Chat Completions]
    Yandex --> Renderer[React answer workspace]
    Polza --> Renderer

    Screen[desktopCapturer] --> Visual[Visual session in main memory]
    Visual --> Vision[Polza multimodal model]
    Vision --> Renderer

    Renderer --> Context[Text topic context]
    Context --> Main
```

The **renderer** owns presentation state, transcript rendering, local question detection, Auto Answer UI decisions, and workspace interaction. The **Electron main process** owns credentials, provider networking, SpeechKit streaming, screenshot capture, request cancellation, settings persistence, text/visual sessions, clipboard access, native permissions, and global shortcuts. The **preload bridge** exposes a deliberately small typed API; `contextIsolation` is enabled and renderer `nodeIntegration` is disabled.

## Main application areas

| Area | Path | Purpose |
|---|---|---|
| React renderer | `src/` | Live workspace, transcript, QuestionDetector, Auto Answer gate, answer state, visual state, settings UI, hotkeys, layouts, and reusable components. |
| Electron main | `electron/` | SpeechKit client, LLM provider requests, SSE parsing, text/visual sessions, screenshot capture, settings persistence, global shortcuts, IPC, and desktop lifecycle. |
| Audio worklet | `public/pcm-worklet.js` | Captures renderer audio frames before resampling and forwarding them to the main process. |
| SpeechKit contract | `electron/proto/` | Local protobuf definition packaged with the desktop application for SpeechKit gRPC v3. |
| Detector lab | `detector-lab/` | Text-only evaluation harness for `QuestionDetector`, metrics, failure grouping, reports, regression candidates, Telegram reporting, and optional systemd scheduling. |
| Design / UI QA | `design/`, `UI_AUDIT.md`, `UI_QA_REPORT.md`, `design-qa.md` | Reference screenshots and UI validation material. |
| Workflow QA | `QA_REPORT.md`, `REAL_WORKFLOW_QA.md`, `COMPACT_MODE_QA.md` | Functional, real-workflow, and compact-mode verification notes. |
| Technical reference | `TECHNICAL.md` | Full detailed configuration, internals, provider setup, test sequence, troubleshooting, and previous README content. |

## Core features

### Live speech pipeline

- Renderer-side microphone capture through `navigator.mediaDevices.getUserMedia` and Web Audio.
- Audio processing through an `AudioWorklet`, with echo cancellation, noise suppression, and automatic gain control requested from the browser audio stack.
- Downsampling to mono signed 16-bit PCM before IPC transfer.
- Yandex SpeechKit gRPC v3 bidirectional streaming with `LINEAR16_PCM`, configurable sample rate, real-time processing, partial text, final segments, and normalized refinements.
- Explicit language whitelist support, including `auto` for mixed Russian/English speech.
- Exponential reconnect backoff and a proactive stream rollover before the service stream-duration boundary.

### Local QuestionDetector and Auto Answer

The detector executes locally in the renderer and does not use an LLM to decide whether speech is a question.

It includes:

- Russian and English trigger families;
- direct-question, imperative, technical-topic, visual-topic, interview-frame, and messy-interview patterns;
- context-aware short follow-ups such as “why?”, “what about security?”, or Russian equivalents;
- common STT artifact normalization for terms such as REST API, GraphQL, FastAPI, GIL, Pydantic, NumPy, PyTorch, and `asyncio`;
- answer-like phrase rejection and household-assistant/noise suppression;
- latest-question candidate extraction from noisy mixed transcript chunks;
- similarity fingerprints for cooldown and near-duplicate suppression;
- partial-to-final replacement when the finalized question materially changes while an answer is still streaming.

### Parallel text-model answers

EchoDeck exposes up to six configurable answer slots. Normal mode calls only enabled slots; Benchmark mode can run all configured slots for comparison.

Default normal slots are:

| Slot | Provider | Default model | Default state |
|---|---|---|---|
| 1 | Yandex | YandexGPT 5.1 Pro | Enabled |
| 2 | Yandex | YandexGPT Lite | Enabled |
| 3 | Polza | Qwen3 Max | Enabled |
| 4 | Polza | GPT-5.4 Mini | Benchmark / disabled by default |
| 5 | Polza | GPT-4o Mini | Benchmark / disabled by default |
| 6 | Polza | Step 3.7 Flash | Benchmark / disabled by default |

Each provider request has independent status and failure handling. A provider that fails or does not produce its first token before the configured timeout does not block the remaining columns. Yandex uses the AI Studio Responses streaming API; Polza uses Chat Completions SSE. Model identifiers, enabled slots, reasoning mode, output tokens, temperature, and language behavior are configurable through `.env`.

### Visual Answer

- Triggered explicitly from the toolbar or a global shortcut.
- Selects the display nearest the current cursor, falling back to the primary display.
- Uses Electron `desktopCapturer`, resizes the image, and converts it to JPEG.
- Keeps the full screenshot in Electron main-process memory rather than writing it to disk.
- Sends screenshot + detected question + recent transcript + optional manual question as an OpenAI-compatible multimodal request.
- Streams the visual answer into a dedicated workspace column.
- Supports typed follow-ups and voice-derived follow-ups against the same screenshot.
- Resends the screenshot for each follow-up and bounds the text history by turns and characters.
- Cancels/replaces stale visual requests rather than allowing multiple competing capture flows.

### Text topic context

Normal Auto Answer, manual text requests, and the recent-transcript fallback share a dedicated text session. Questions are deduplicated within a short window. After parallel models finish, EchoDeck stores one preferred successful answer for future context, prioritizing the normal Yandex Pro, Yandex Lite, then Polza Qwen slot.

The context is bounded by configurable turn and character limits and remains separate from the Visual Answer screenshot session. **New topic** clears only this text context; it does not stop transcription, erase the transcript, or remove the current visual session.

### Desktop workflow and privacy boundaries

- Dedicated Settings view backed by the same `.env` configuration contract.
- Context-isolated preload API; API keys remain in the main process and are omitted from the normal renderer configuration payload.
- Compact Mode with its own global shortcut and compact window dimensions.
- Resizable answer workspace with persisted proportional widths and reset behavior.
- App-level `H` fallback that ignores editable fields and repeated key events.
- Global shortcuts for Ask Screen, visual voice follow-up, text-topic reset, Compact Mode, and content protection.
- Optional **Stealth/content-protection mode** implemented through Electron `BrowserWindow.setContentProtection()`.

## Tech stack

| Layer | Technologies |
|---|---|
| Desktop runtime | Electron 40, electron-vite, electron-builder |
| Frontend | React 19, TypeScript, Vite, Lucide React |
| Audio | Web Audio API, AudioWorklet, Float32 → PCM16 resampling |
| Speech-to-Text | Yandex SpeechKit v3, gRPC, `@grpc/grpc-js`, `@grpc/proto-loader` |
| Text AI | Yandex AI Studio Responses API, Polza.ai Chat Completions, SSE streaming |
| Vision AI | Polza.ai OpenAI-compatible multimodal Chat Completions |
| IPC / desktop APIs | Electron preload/contextBridge, IPC, desktopCapturer, globalShortcut, clipboard, native permissions |
| Configuration | dotenv, `.env`, typed safe configuration exposed to renderer |
| Testing | Vitest, TypeScript type checking, dedicated detector evaluation datasets and QA reports |
| Packaging | electron-builder, macOS DMG + ZIP targets, packaged SpeechKit proto resource |

## Repository structure

```text
EchoDeck/
├── src/                    # React renderer and local detection/workflow logic
│   ├── components/         # Live workspace, answer, transcript, visual and settings UI
│   ├── App.tsx             # Renderer orchestration
│   ├── questionDetector.ts # Local bilingual question/prompt detector
│   ├── autoAnswer.ts       # Dedupe/cooldown/restart gate
│   ├── audio.ts            # Microphone + PCM16 resampling
│   └── ...
├── electron/               # Main-process services and IPC
│   ├── main.ts             # Window/app lifecycle and IPC registration
│   ├── speechkit.ts        # SpeechKit gRPC streaming
│   ├── answers.ts          # Parallel text-model coordinator
│   ├── visualAnswer.ts     # Multimodal request/session coordinator
│   ├── screenCapture.ts    # Cursor-display screen capture
│   ├── settingsService.ts  # Environment-backed Settings persistence
│   ├── textSession.ts      # Text topic context store
│   └── proto/              # SpeechKit protobuf contract
├── detector-lab/           # Detector evaluation, metrics and reports
├── public/                 # AudioWorklet runtime asset
├── design/                 # UI reference and implementation screenshots
├── TECHNICAL.md            # Full technical reference / previous detailed README
├── QA_REPORT.md            # Functional QA
├── REAL_WORKFLOW_QA.md     # Real-workflow validation
├── COMPACT_MODE_QA.md      # Compact Mode validation
└── package.json
```

## Quick start

### Requirements

- macOS 12 or newer
- Node.js 20 or newer
- Yandex Cloud folder with active billing
- Yandex API key/service account with SpeechKit and AI Studio access
- Polza.ai API key for the default Polza text/vision slots

### Install

```bash
npm install
cp .env.example .env
```

Configure the required credentials in `.env`:

```dotenv
YANDEX_API_KEY=...
YANDEX_FOLDER_ID=...
YANDEX_GPT_PRO_MODEL_URI=...
YANDEX_GPT_LITE_MODEL_URI=...
POLZA_API_KEY=...
```

Do not invent Yandex model URIs; use the exact URI from the corresponding AI Studio model/folder configuration.

### Run

```bash
npm run dev
```

On first use, macOS may request **Microphone** permission. **Ask Screen** additionally requires **Screen Recording** permission.

## Main scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Electron + Vite development application. |
| `npm run typecheck` | Run TypeScript validation without emitting files. |
| `npm test` | Run the Vitest suite. |
| `npm run build` | Type-check and build the Electron application. |
| `npm run build:mac` | Build and package macOS DMG/ZIP artifacts. |
| `npm run preview` | Run the Vite preview server. |
| `npm run detector:eval -- <dataset>` | Evaluate the local QuestionDetector against a JSONL dataset. |
| `npm run detector:report` | Render detector evaluation reports. |
| `npm run detector:hourly` | Run the scheduled detector-lab workflow. |
| `npm run detector:telegram:chat-id` | Discover the configured detector-lab Telegram chat ID. |

## Build and macOS permissions

```bash
npm run build:mac
```

Artifacts are written to `release/`. The current package configuration creates macOS DMG and ZIP targets and includes the SpeechKit protobuf contract as an extra packaged resource.

The project currently produces unsigned artifacts. Distribution outside local development should add the appropriate Apple Developer signing, hardened runtime, and notarization workflow.

## Testing and QA

The repository includes unit tests around the main renderer and main-process logic, including question detection, transcript handling, model configuration, answer requests, text context, screen capture, visual requests/sessions, shortcuts, layouts, settings, and UI components.

Useful baseline checks are:

```bash
npm run typecheck
npm test
npm run build
```

For the longer manual/real-workflow verification procedures, use:

- **[QA_REPORT.md](QA_REPORT.md)** — functional QA and implementation checks;
- **[REAL_WORKFLOW_QA.md](REAL_WORKFLOW_QA.md)** — real workflow validation;
- **[COMPACT_MODE_QA.md](COMPACT_MODE_QA.md)** — Compact Mode checks;
- **[detector-lab/README.md](detector-lab/README.md)** — QuestionDetector dataset evaluation workflow.

## Technical documentation

The original detailed README was intentionally **not deleted or shortened away**. It has been moved to **[TECHNICAL.md](TECHNICAL.md)** and remains the source for low-level operational details, including:

- the full `.env` contract and defaults;
- Yandex/Polza provider configuration;
- model-slot and reasoning behavior;
- SpeechKit language and permission setup;
- Visual Answer payload/capture internals;
- typed and voice visual follow-up behavior;
- content-protection behavior;
- text-topic context rules;
- Auto Answer detection/debounce/cooldown logic;
- exact manual test sequence;
- architecture notes;
- troubleshooting and permission diagnostics.

## Status

EchoDeck is a working macOS desktop project with implemented live STT, local question detection, multi-provider answer streaming, multimodal screen Q&A, text and visual context, configurable desktop workflows, tests, and QA tooling. The current build is oriented toward development and personal/authorized practice rather than signed public App Store-style distribution.

## Why it matters for review

For engineering reviewers, EchoDeck demonstrates practical work across:

- TypeScript/React desktop UI development;
- Electron main/renderer/preload architecture and IPC boundaries;
- live audio processing and gRPC streaming;
- rule-based bilingual text classification and evaluation;
- concurrent streaming API orchestration and failure isolation;
- multimodal request construction and screen-capture workflows;
- stateful context/session design;
- testing, QA, packaging, configuration, and production-minded failure handling.

Use AI assistance only in situations where it is permitted by the relevant interview, assessment, workplace, or platform rules.