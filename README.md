<p align="right">
  <b>Русский</b> · <a href="README.en.md">English</a>
</p>

# EchoDeck

<p align="center">
  <b>AI-ассистент для интервью и учёбы в реальном времени для macOS</b><br />
  Live Speech-to-Text · Локальное определение вопросов · Параллельный LLM streaming · Visual screen Q&A · Контекстные follow-up вопросы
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
  <a href="TECHNICAL.md"><b>Техническая документация</b></a> ·
  <a href="QA_REPORT.md">QA-отчёт</a> ·
  <a href="REAL_WORKFLOW_QA.md">Real-workflow QA</a> ·
  <a href="detector-lab/README.md">Question Detector Lab</a>
</p>

## Обзор

EchoDeck — desktop-приложение для macOS, построенное вокруг answer-first workflow в реальном времени. Оно захватывает звук с микрофона, потоково отправляет его в Yandex SpeechKit, локально определяет вероятные вопросы интервьюера или технические вопросы и параллельно передаёт найденный вопрос нескольким настраиваемым провайдерам языковых моделей.

Транскрипт намеренно вторичен по отношению к рабочей области ответов. EchoDeck может начать формировать ответ уже по стабилизированному partial-результату Speech-to-Text, не ожидая полного завершения фразы, а подавление дублей, cooldown-логика и замена partial на final уменьшают количество повторных и устаревших запросов.

Отдельный workflow **Visual Answer** умеет захватывать экран под курсором, объединять скриншот с текущим голосовым или ручным контекстом и потоково получать мультимодальный ответ. Follow-up вопросы используют тот же скриншот в памяти и ограниченную историю визуального диалога.

Полная низкоуровневая конфигурация, контракты провайдеров, переменные окружения, поведение горячих клавиш, процедура тестирования, troubleshooting и детали реализации находятся в **[TECHNICAL.md](TECHNICAL.md)**. Предыдущий подробный README был сохранён там, а не удалён.

## Что демонстрирует проект

- **Разработка desktop-приложения** на Electron, React, TypeScript и Vite: context isolation, типизированные IPC-границы, global shortcuts, нативные permissions, упаковка приложения и специфичное для macOS поведение окон.
- **Обработка аудио и STT в реальном времени**: Web Audio, `AudioWorklet`, преобразование в mono PCM16, duplex-streaming Yandex SpeechKit gRPC v3, partial/final события, exponential reconnect backoff и проактивное обновление стрима.
- **Локальное NLP-подобное определение вопросов** без вызова LLM: RU/EN правила, нормализация STT-артефактов, паттерны интервью и технических вопросов, контекстные короткие follow-up фразы, извлечение кандидатов, confidence scoring, поиск дублей и подавление false positives.
- **Параллельная оркестрация AI-провайдеров**: независимые streaming-запросы в Yandex AI Studio и Polza.ai, измерение first-token/complete latency, изолированные ошибки провайдеров, cancellation, timeout isolation, настраиваемые model slots и Benchmark mode.
- **Мультимодальный screen Q&A**: выбор дисплея по положению курсора, Electron `desktopCapturer`, JPEG-resize, OpenAI-compatible `image_url` payload, заменяемые visual requests, screenshot sessions в памяти, текстовые и голосовые follow-up вопросы и ограниченная история.
- **Состояние диалогового контекста**: отдельная text-topic session, дедупликация пользовательских turn'ов, ограничения по количеству turn'ов и символам, выбор предпочтительного успешного ответа и явный reset через **New topic**.
- **Работа над продуктом и надёжностью**: Settings, Compact Mode, изменяемые размеры рабочих областей, защитные error states, обширные Vitest-проверки, отдельные QA-отчёты и самостоятельная лаборатория оценки Question Detector.

## Workflow продукта

```text
живая речь
   ↓
Web Audio / AudioWorklet
   ↓
mono PCM16
   ↓
Yandex SpeechKit gRPC v3
   ↓
partial + final STT
   ↓
локальный QuestionDetector
   ↓
Auto Answer gate / debounce / dedupe
   ↓
параллельные streaming-ответы моделей
```

Screen workflow работает независимо:

```text
Ask Screen / global shortcut
   ↓
дисплей под курсором
   ↓
Electron desktopCapturer → JPEG
   ↓
голосовой + ручной контекст + скриншот
   ↓
мультимодальный провайдер
   ↓
streaming Visual Answer + follow-up session
```

## Скриншот

<p align="center">
  <img src="design/implementation-final.png" alt="Рабочая область EchoDeck с ответами в реальном времени" width="92%" />
</p>

## Архитектура

```mermaid
flowchart LR
    Mic[Микрофон] --> Audio[Web Audio / AudioWorklet]
    Audio --> PCM[Mono PCM16]
    PCM --> Preload[Типизированный preload IPC]
    Preload --> Main[Electron main process]

    Main --> STT[Yandex SpeechKit gRPC v3]
    STT --> Events[Partial / Final STT]
    Events --> Detector[Локальный QuestionDetector]
    Detector --> Gate[Auto Answer gate]
    Gate --> Main

    Main --> Yandex[Yandex AI Studio Responses API]
    Main --> Polza[Polza Chat Completions]
    Yandex --> Renderer[React answer workspace]
    Polza --> Renderer

    Screen[desktopCapturer] --> Visual[Visual session в памяти main process]
    Visual --> Vision[Polza multimodal model]
    Vision --> Renderer

    Renderer --> Context[Text topic context]
    Context --> Main
```

**Renderer** отвечает за presentation state, отображение транскрипта, локальное определение вопросов, UI-решения Auto Answer и взаимодействие с рабочей областью. **Electron main process** владеет credentials, сетевыми запросами к провайдерам, SpeechKit streaming, screenshot capture, cancellation запросов, сохранением настроек, text/visual sessions, clipboard, нативными permissions и global shortcuts. **Preload bridge** публикует намеренно небольшой типизированный API; `contextIsolation` включён, а `nodeIntegration` в renderer отключён.

## Основные части приложения

| Область | Путь | Назначение |
|---|---|---|
| React renderer | `src/` | Live workspace, transcript, QuestionDetector, Auto Answer gate, состояние ответов, visual state, Settings UI, hotkeys, layouts и переиспользуемые компоненты. |
| Electron main | `electron/` | SpeechKit client, запросы к LLM-провайдерам, SSE parsing, text/visual sessions, screenshot capture, сохранение настроек, global shortcuts, IPC и desktop lifecycle. |
| Audio worklet | `public/pcm-worklet.js` | Захватывает аудиофреймы renderer до resampling и передачи в main process. |
| SpeechKit contract | `electron/proto/` | Локальное protobuf-описание SpeechKit gRPC v3, которое упаковывается вместе с desktop-приложением. |
| Detector lab | `detector-lab/` | Text-only evaluation harness для `QuestionDetector`: metrics, группировка ошибок, отчёты, regression candidates, Telegram reporting и опциональный systemd scheduling. |
| Design / UI QA | `design/`, `UI_AUDIT.md`, `UI_QA_REPORT.md`, `design-qa.md` | Эталонные скриншоты и материалы UI validation. |
| Workflow QA | `QA_REPORT.md`, `REAL_WORKFLOW_QA.md`, `COMPACT_MODE_QA.md` | Functional QA, real-workflow validation и проверки Compact Mode. |
| Technical reference | `TECHNICAL.md` | Полная подробная конфигурация, internals, настройка провайдеров, test sequence, troubleshooting и содержимое предыдущего README. |

## Основные возможности

### Live speech pipeline

- Захват микрофона на стороне renderer через `navigator.mediaDevices.getUserMedia` и Web Audio.
- Обработка аудио через `AudioWorklet`; у browser audio stack запрашиваются echo cancellation, noise suppression и automatic gain control.
- Downsampling в mono signed 16-bit PCM перед передачей по IPC.
- Двунаправленный streaming Yandex SpeechKit gRPC v3 с `LINEAR16_PCM`, настраиваемым sample rate, real-time processing, partial text, final segments и normalized refinements.
- Явная поддержка whitelist языков, включая `auto` для смешанной русско-английской речи.
- Exponential reconnect backoff и проактивный rollover стрима до достижения лимита длительности stream у сервиса.

### Локальный QuestionDetector и Auto Answer

Detector выполняется локально в renderer и не использует LLM для решения, является ли речь вопросом.

Он включает:

- семейства русских и английских triggers;
- direct-question, imperative, technical-topic, visual-topic, interview-frame и messy-interview patterns;
- короткие контекстные follow-up вопросы вроде “why?”, “what about security?” и русских эквивалентов;
- нормализацию распространённых STT-артефактов для терминов REST API, GraphQL, FastAPI, GIL, Pydantic, NumPy, PyTorch и `asyncio`;
- отбрасывание фраз, похожих на ответы, а также подавление household-assistant/noise сигналов;
- извлечение наиболее свежего question candidate из шумных смешанных фрагментов транскрипта;
- similarity fingerprints для cooldown и подавления near-duplicates;
- замену partial на final, если финализированный вопрос существенно изменился, пока ответ ещё streaming.

### Параллельные ответы текстовых моделей

EchoDeck поддерживает до шести настраиваемых answer slots. В обычном режиме вызываются только включённые slots; Benchmark mode может запустить все настроенные slots для сравнения.

Slots по умолчанию:

| Slot | Provider | Модель по умолчанию | Состояние по умолчанию |
|---|---|---|---|
| 1 | Yandex | YandexGPT 5.1 Pro | Включён |
| 2 | Yandex | YandexGPT Lite | Включён |
| 3 | Polza | Qwen3 Max | Включён |
| 4 | Polza | GPT-5.4 Mini | Benchmark / по умолчанию выключен |
| 5 | Polza | GPT-4o Mini | Benchmark / по умолчанию выключен |
| 6 | Polza | Step 3.7 Flash | Benchmark / по умолчанию выключен |

У каждого provider request собственные status и failure handling. Ошибка одного провайдера или отсутствие first token до настроенного timeout не блокируют остальные колонки. Yandex использует streaming API AI Studio Responses, Polza — Chat Completions SSE. Model identifiers, enabled slots, reasoning mode, output tokens, temperature и языковое поведение настраиваются через `.env`.

### Visual Answer

- Явно запускается с toolbar или global shortcut.
- Выбирает дисплей, ближайший к текущему курсору, с fallback на primary display.
- Использует Electron `desktopCapturer`, изменяет размер изображения и переводит его в JPEG.
- Держит полный скриншот в памяти Electron main process, не записывая его на диск.
- Отправляет screenshot + detected question + recent transcript + optional manual question как OpenAI-compatible multimodal request.
- Потоково выводит visual answer в отдельную колонку workspace.
- Поддерживает текстовые follow-up и follow-up, полученные из голоса, для того же скриншота.
- Повторно отправляет скриншот для каждого follow-up и ограничивает text history по turns и символам.
- Отменяет или заменяет устаревшие visual requests вместо одновременного выполнения конкурирующих capture flows.

### Контекст текстовой темы

Обычный Auto Answer, ручные текстовые запросы и fallback по недавнему транскрипту используют общую отдельную text session. Вопросы дедуплицируются в пределах короткого окна. После завершения параллельных моделей EchoDeck сохраняет один предпочтительный успешный ответ для будущего контекста, отдавая приоритет обычным слотам Yandex Pro, Yandex Lite, затем Polza Qwen.

Контекст ограничен настраиваемым числом turns и символов и остаётся отделённым от screenshot session Visual Answer. **New topic** очищает только этот text context: транскрипция не останавливается, transcript не удаляется, текущая visual session не сбрасывается.

### Desktop workflow и границы приватности

- Отдельный экран Settings, использующий тот же контракт `.env`.
- Context-isolated preload API; API keys остаются в main process и исключаются из обычного renderer configuration payload.
- Compact Mode со своим global shortcut и компактными размерами окна.
- Изменяемая по ширине answer workspace с сохранением пропорций колонок и возможностью reset.
- App-level fallback по клавише `H`, который игнорирует editable fields и repeated key events.
- Global shortcuts для Ask Screen, visual voice follow-up, сброса text topic, Compact Mode и content protection.
- Опциональный **Stealth/content-protection mode**, реализованный через Electron `BrowserWindow.setContentProtection()`.

## Технологический стек

| Слой | Технологии |
|---|---|
| Desktop runtime | Electron 40, electron-vite, electron-builder |
| Frontend | React 19, TypeScript, Vite, Lucide React |
| Audio | Web Audio API, AudioWorklet, Float32 → PCM16 resampling |
| Speech-to-Text | Yandex SpeechKit v3, gRPC, `@grpc/grpc-js`, `@grpc/proto-loader` |
| Text AI | Yandex AI Studio Responses API, Polza.ai Chat Completions, SSE streaming |
| Vision AI | Polza.ai OpenAI-compatible multimodal Chat Completions |
| IPC / desktop APIs | Electron preload/contextBridge, IPC, desktopCapturer, globalShortcut, clipboard, native permissions |
| Configuration | dotenv, `.env`, типизированная безопасная конфигурация для renderer |
| Testing | Vitest, TypeScript type checking, отдельные detector evaluation datasets и QA reports |
| Packaging | electron-builder, macOS DMG + ZIP targets, упакованный SpeechKit proto resource |

## Структура репозитория

```text
EchoDeck/
├── src/                    # React renderer и локальная detection/workflow логика
│   ├── components/         # Live workspace, answer, transcript, visual и settings UI
│   ├── App.tsx             # Оркестрация renderer
│   ├── questionDetector.ts # Локальный bilingual question/prompt detector
│   ├── autoAnswer.ts       # Dedupe/cooldown/restart gate
│   ├── audio.ts            # Микрофон + PCM16 resampling
│   └── ...
├── electron/               # Сервисы main process и IPC
│   ├── main.ts             # Window/app lifecycle и регистрация IPC
│   ├── speechkit.ts        # SpeechKit gRPC streaming
│   ├── answers.ts          # Координатор параллельных text-model запросов
│   ├── visualAnswer.ts     # Координатор multimodal request/session
│   ├── screenCapture.ts    # Screen capture дисплея под курсором
│   ├── settingsService.ts  # Сохранение Settings через environment
│   ├── textSession.ts      # Хранилище контекста text topic
│   └── proto/              # SpeechKit protobuf contract
├── detector-lab/           # Detector evaluation, metrics и reports
├── public/                 # Runtime asset AudioWorklet
├── design/                 # UI reference и implementation screenshots
├── TECHNICAL.md            # Полная technical reference / предыдущий подробный README
├── QA_REPORT.md            # Functional QA
├── REAL_WORKFLOW_QA.md     # Real-workflow validation
├── COMPACT_MODE_QA.md      # Compact Mode validation
└── package.json
```

## Быстрый старт

### Требования

- macOS 12 или новее
- Node.js 20 или новее
- Yandex Cloud folder с активным billing
- Yandex API key/service account с доступом к SpeechKit и AI Studio
- Polza.ai API key для стандартных text/vision slots Polza

### Установка

```bash
npm install
cp .env.example .env
```

Укажите необходимые credentials в `.env`:

```dotenv
YANDEX_API_KEY=...
YANDEX_FOLDER_ID=...
YANDEX_GPT_PRO_MODEL_URI=...
YANDEX_GPT_LITE_MODEL_URI=...
POLZA_API_KEY=...
```

Не придумывайте URI моделей Yandex: используйте точный URI из соответствующей конфигурации модели/folder в AI Studio.

### Запуск

```bash
npm run dev
```

При первом использовании macOS может запросить разрешение **Microphone**. Для **Ask Screen** дополнительно требуется разрешение **Screen Recording**.

## Основные scripts

| Команда | Назначение |
|---|---|
| `npm run dev` | Запустить Electron + Vite development application. |
| `npm run typecheck` | Выполнить TypeScript validation без генерации файлов. |
| `npm test` | Запустить Vitest suite. |
| `npm run build` | Выполнить type-check и собрать Electron application. |
| `npm run build:mac` | Собрать и упаковать macOS DMG/ZIP artifacts. |
| `npm run preview` | Запустить Vite preview server. |
| `npm run detector:eval -- <dataset>` | Оценить локальный QuestionDetector на JSONL dataset. |
| `npm run detector:report` | Сформировать detector evaluation reports. |
| `npm run detector:hourly` | Запустить scheduled detector-lab workflow. |
| `npm run detector:telegram:chat-id` | Определить настроенный Telegram chat ID для detector lab. |

## Сборка и permissions macOS

```bash
npm run build:mac
```

Artifacts записываются в `release/`. Текущая package-конфигурация создаёт macOS DMG и ZIP targets и включает protobuf contract SpeechKit как дополнительный упакованный resource.

Сейчас проект создаёт unsigned artifacts. Для распространения вне локальной разработки следует добавить Apple Developer signing, hardened runtime и notarization workflow.

## Тестирование и QA

Репозиторий содержит unit tests для основной логики renderer и main process, включая question detection, transcript handling, model configuration, answer requests, text context, screen capture, visual requests/sessions, shortcuts, layouts, settings и UI components.

Базовые проверки:

```bash
npm run typecheck
npm test
npm run build
```

Для более длинных manual/real-workflow процедур используйте:

- **[QA_REPORT.md](QA_REPORT.md)** — functional QA и implementation checks;
- **[REAL_WORKFLOW_QA.md](REAL_WORKFLOW_QA.md)** — проверка реального workflow;
- **[COMPACT_MODE_QA.md](COMPACT_MODE_QA.md)** — проверки Compact Mode;
- **[detector-lab/README.md](detector-lab/README.md)** — workflow оценки QuestionDetector на dataset.

## Техническая документация

Исходный подробный README намеренно **не был удалён или сокращён**. Он перенесён в **[TECHNICAL.md](TECHNICAL.md)** и остаётся источником низкоуровневых эксплуатационных деталей, включая:

- полный контракт `.env` и значения по умолчанию;
- конфигурацию провайдеров Yandex/Polza;
- поведение model slots и reasoning;
- настройку языка SpeechKit и permissions;
- internals payload/capture для Visual Answer;
- поведение текстовых и голосовых visual follow-up;
- content-protection behavior;
- правила text-topic context;
- логику detection/debounce/cooldown в Auto Answer;
- точную последовательность ручного тестирования;
- архитектурные заметки;
- troubleshooting и permission diagnostics.

## Статус

EchoDeck — рабочий desktop-проект для macOS с реализованными live STT, локальным определением вопросов, multi-provider streaming ответов, мультимодальным screen Q&A, text и visual context, настраиваемыми desktop workflows, тестами и QA tooling. Текущая сборка ориентирована на разработку и личную/разрешённую практику, а не на подписанное публичное распространение в стиле App Store.

## Почему проект важен для технического ревью

Для engineering reviewers EchoDeck демонстрирует практическую работу в следующих областях:

- разработка desktop UI на TypeScript/React;
- архитектура Electron main/renderer/preload и IPC boundaries;
- обработка live audio и gRPC streaming;
- rule-based bilingual text classification и evaluation;
- конкурентная оркестрация streaming API и isolation ошибок;
- построение multimodal requests и screen-capture workflows;
- проектирование stateful context/session;
- testing, QA, packaging, configuration и production-minded failure handling.

Используйте AI-ассистента только в ситуациях, где это разрешено правилами соответствующего интервью, экзамена, рабочего процесса или платформы.