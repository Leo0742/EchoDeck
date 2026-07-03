# EchoDeck real workflow QA

Date: 2026-07-02

## Environment and evidence

- Real Electron development app: tested with the preload/main-process bridge active.
- In-app Browser: available and used against the deterministic `?demo` renderer at 1280×720.
- Browser evidence: `/tmp/echodeck-real-workflow-qa/01-before-fresh-start.png`.
- The Browser demo is useful for layout and interaction states, but it does not prove microphone, screen-capture permission, or global-shortcut behavior. Those features were inspected in Electron and are also covered by main-process tests.

## Baseline findings before fixes

1. **Start/Auto lacks an explanation — failed.** In real Electron, a final transcript line (`что такое пайтон`) appeared while Auto was ON, but the right side only said “Transcript is live”. It did not explain that the detector rejected the phrase because it did not reach the configured minimum length, so the experience looked broken.
2. **Visual follow-up is hidden before capture — failed.** The compact Visual bar said that capture was ready, but it did not explain typed/voice follow-ups and the voice action did not exist until after capture.
3. **Empty state is cleaner but too passive — partial.** The three actions were visible, but the Start description did not promise auto answers and the Visual description did not explain the session that follows capture.
4. **Language preference is ambiguous — failed.** Existing `ANSWER_LANGUAGE` forced Russian/English unconditionally and did not implement the requested “unless explicitly asked otherwise” behavior. Visual prompts were not controlled by the same setting.
5. **Settings is safe but still technical — partial.** Groups, masking, save/reset, and restart messaging worked. The answer-language control used the old variable and advanced fields were presented at the same level as common fields.

## Scenario matrix

| Scenario | Baseline | What passed | Problem / change needed |
|---|---|---|---|
| A — Fresh start | Partial | Essential actions visible; no persistent empty Visual/model grid. | Make action copy more explicit and less passive. |
| B — Start listening | Fail | Start begins STT and transcript appears. | Add a live Auto phase and a concrete rejection/wait reason. |
| C — Auto Answer | Partial | Clear detected questions already dispatch automatically and model statuses/latencies exist. | Expose “detected → sending → streaming” so the automatic transition is visible. |
| D — Text follow-up context | Pass | TextSession remains bounded and context indicator is compact. | No pipeline change required. |
| E — New topic | Pass | Clears only TextSession; transcript and VisualSession remain; confirmation notice exists. | No pipeline change required. |
| F — Screenshot task | Partial | Ask Screen/global shortcut share one capture path; preview and visual answer exist. | Explain activation before capture and auto-expand the panel. |
| G — Typed visual follow-up | Pass | Same screenshot and bounded conversation are reused. | Preserve behavior. |
| H — Voice visual follow-up | Partial | Same screenshot is reused and voice turns are labeled. | Show the disabled action before capture with an explanation. |
| I — 1280×720 | Pass | Essential toolbar actions and compact workspace fit. | Keep additions inside existing compact rows. |
| J — Settings | Partial | Eight groups, masked secrets, backup, reset, and restart notice work. | Rename/add language mode and visually separate advanced fields. |
| K — Mixed language | Fail | STT/question detector supports mixed scripts. | Use one `ANSWER_LANGUAGE_MODE` rule for normal and visual prompts. |

## Accessibility and stress-use risks

- A state change that exists only in transcript text is easy to miss during an interview; the Auto phase needs an `aria-live` status.
- Hidden disabled actions teach nothing. The pre-capture voice action should be visible, disabled, and have both tooltip and nearby explanation.
- Metadata remains deliberately compact, but primary status/reason text must stay at normal readable size and contrast.
- The manual fallback must remain one click away whenever transcript text exists.

## Fixes made and post-fix results

- **Fresh start — pass at 1280×720.** The page now says that Start provides live transcript and auto answers. The three compact cards disappear when transcript/answers exist.
- **Start/Auto status — pass.** Browser demo showed `Listening for interviewer question…` immediately after Start. The renderer now also distinguishes `Speech is too short`, `Waiting for final transcript`, `No clear question detected yet`, `Question detected`, `Sending question to models`, `Streaming answers`, and completion.
- **Short clear questions — fixed.** Concise definition questions such as `Что такое Python?` can pass the detector even when shorter than the general 20-character safety threshold.
- **Manual fallback — pass.** `Ask now` appears beside the Auto status when transcript exists and uses the latest detected question or rolling transcript.
- **Auto answers — pass in deterministic demo and unit workflow.** A clear Russian REST/GraphQL question produced three answer columns without requiring a second action; status and latency stayed compact.
- **Text context / New topic — pass through existing regression coverage.** TextSession behavior is unchanged; VisualSession and transcript remain independent.
- **Visual discoverability — pass.** The pre-capture bar explains Ask Screen, `Cmd+Shift+S`, and typed/voice reuse. `Ask visual from speech` is visible but disabled with a capture-first tooltip.
- **Visual activation — pass in Browser demo.** Ask Screen created a preview, automatically expanded the panel, enabled the voice action, and displayed `Visual session active`.
- **Typed visual follow-up — pass.** The existing screenshot was reused and a second user/assistant turn appeared.
- **Voice visual follow-up — pass by existing coordinator/component tests.** It reuses the image and labels the source as voice; live speech availability was not fabricated in Browser demo.
- **Settings — pass in real Electron.** All groups render, secrets remain masked, restart messaging remains visible, `ANSWER_LANGUAGE_MODE` appears in STT / Speech, and provider tuning is collapsed under Advanced.
- **More — pass.** Copy, Clear, Benchmark, and context details remain; the duplicate Settings menu item was removed.
- **Language modes — pass in prompt tests.** `auto`, `ru`, and `en` are applied consistently to normal, initial Visual, and Visual follow-up system prompts. Explicit requests for another language still win.

## Viewports tested

- 1280×720: in-app Browser, fresh, listening, answer, Visual, and Settings-entry states.
- 1480×920: real Electron fresh state and real Settings navigation.

## Verification summary

- In-app Browser was available and not blocked.
- Browser console: no warnings or errors.
- Real Electron UI: tested with the actual preload/main-process bridge.
- `npm run typecheck`: passed.
- `npm test`: 29 files / 139 tests passed.
- `npm run build`: passed.
- `npm run build:mac`: app and zip packaging completed; DMG creation remained unreliable because `hdiutil create` failed in this environment. The build is unsigned and still uses the default Electron icon.

## Remaining limitations

- Automated Browser QA cannot exercise Electron microphone permission, native screen capture, or global shortcuts.
- The Browser demo intentionally has no real Settings payload; Settings was therefore validated in Electron rather than claimed from the demo route.
- Speech quality still depends on the selected microphone, mixed-language STT output, and Yandex SpeechKit behavior.
- Live provider latency and availability vary by account/network and cannot be made deterministic by renderer tests.

---

## Live Workspace v2 QA — 2026-07-03

### Goal and baseline

The previous live layout promoted Visual Answer into a large separate region, left transcript/debug content permanently visible, and made returning to the normal answer workspace unclear. The new layout keeps the interview workspace stable: three text answers plus one Visual answer column, with transcript and preview details disclosed only when needed.

### Evidence

- 1280×720 fresh workspace: `/tmp/echodeck-workspace-v2/01-fresh-four-columns.png`
- 1280×720 active Visual answer: `/tmp/echodeck-workspace-v2/02-visual-inline.png`
- Deterministic renderer route: `http://localhost:5173/?demo&fresh`
- Source screenshot used as the baseline: `codex-clipboard-725603df-c592-4d2f-8865-26347d7bc0ad.png`

### Scenario results

| State | Result | Notes |
|---|---|---|
| A — Fresh start | Pass | Three text model columns and one compact Visual column are immediately visible; transcript is a thin collapsed strip; no large preview/debug region is reserved. |
| B — Start listening | Pass by existing workflow coverage | Transcript state is contained in the compact strip and does not reflow the four-column workspace. |
| C — Text question | Pass by regression tests | Existing three-model Auto Answer request path is unchanged; Visual remains an independent fourth column. |
| D — Ask Screen | Pass | Screenshot thumbnail and answer appear inside the Visual column; text columns remain visible. |
| E — Typed visual follow-up | Pass by component/session coverage | Follow-up input remains in the Visual column and reuses the existing VisualSession. |
| F — Voice visual follow-up | Pass by coordinator/component coverage | Action is always discoverable and is disabled before a screenshot exists. |
| G — Expand Visual | Pass | Focused overlay uses the same Visual content and has an explicit **Back to Live** action; `Esc` closes it. |
| H — Transcript expand/collapse | Pass | Collapsed by default, expands in place, and does not replace the answer workspace. |
| I — Resize columns | Pass by interaction/unit coverage | Drag separators resize adjacent columns; widths store locally; Reset layout clears saved widths. |
| J — 1280×720 | Pass | Essential controls and manual input remain accessible; horizontal workspace scrolling is permitted at the minimum readable widths. |
| K — Large window | Pass by responsive CSS inspection | Four columns share the available width using `1 / 1 / 1 / 1.15` proportions without a permanent Visual debug pane. |

### Security and regression notes

- Visual debug details are not rendered unless both Visual debug and the UI debug-panel preference are enabled.
- The renderer receives only the existing safe request summary; API keys and full screenshot base64 are not added to the DOM or logs.
- STT, Auto Answer, TextSession, VisualSession, model selection, Benchmark mode, Settings, and global shortcuts retain their existing request paths.

### Verification summary

- Real Electron development window at 1236×768: fresh four-column state verified with the actual preload/main-process bridge; Expand produced the focused Visual dialog and **Back to Live** restored the workspace.
- In-app Browser at 1280×720: fresh and active-Visual states verified; no renderer console errors were observed during the deterministic pass.
- `npm run typecheck`: passed.
- `npm test`: 31 files / 144 tests passed.
- `npm run build`: passed.
- `npm run build:mac`: current arm64 `.app` and ZIP were produced. DMG creation failed at `hdiutil create`; the existing older DMG in `release/` is not the current build. The app remains unsigned and uses Electron's default icon.

### Remaining limitations

- Deterministic Browser QA cannot prove native microphone permission, screen-capture permission, or system-wide shortcut dispatch; those remain covered by Electron main-process tests and real Electron smoke testing.
- The Computer Use accessibility bridge did not reliably target the transcript strip or drag separators by index, so transcript interaction and layout persistence are additionally verified by deterministic component/unit coverage rather than claimed as native pointer automation.
- At very narrow widths, horizontal scrolling is intentional so no model column becomes unreadable.
- Packaged macOS builds remain unsigned unless Apple signing credentials are supplied.

---

## Detected Question Card QA — 2026-07-03

### Before / after

- **Before:** the area between toolbar and answers stacked a Current detected question label, Auto Answer status row, question metadata, full Text Context row, and transcript row. The understood question competed with operational details.
- **After:** one compact Detected Question Card owns the area. Waiting state is 58px; detected state keeps the question prominent with only source, language, confidence, and `Context ON · N turns` pills. Timestamps, raw STT, request time, topic, and full turn/character counters live behind **Details**.
- Transcript is now a quiet 30px single-line strip with segment count, listening state, and a muted recent phrase.

### Real workflow results

| State | Result | Evidence / notes |
|---|---|---|
| Fresh start | Pass | Real Electron showed one waiting card and one quiet transcript strip; no empty Auto/Text Context rows. |
| Start listening | Pass | Real Electron changed the card to `Listening for interviewer question…` and the strip to `Transcript · Ready · Listening` without moving the workspace. Listening was stopped immediately after verification. |
| Detected short RU question | Pass by component regression | `Что такое замыкание?` renders as primary text with RU and confidence pills. Live speech was not fabricated during native QA. |
| Detected long mixed-language question | Pass by clamp/details regression | Normal card uses a two-line CSS clamp; Details removes the clamp and exposes complete metadata. |
| Context with several turns | Pass | Deterministic live renderer showed `Context ON · 2 turns`; Details showed `2 / 999 turns` and character usage. |
| Multiple transcript segments | Pass | Seven-segment deterministic state stayed on one muted line with the latest phrase truncated safely. |
| 1280×720 | Pass | Four answer columns and bottom question input remained visible with Details collapsed. |
| Large window 1600×900 | Pass | Card remained compact; answer workspace consumed the additional space. |

### Evidence

- Browser route: `http://localhost:5173/?demo&fresh` and `http://localhost:5173/?demo`
- Fresh 1280×720: `/tmp/echodeck-question-card-qa/01-fresh.png`
- Detected question 1280×720: `/tmp/echodeck-question-card-qa/02-detected.png`
- Expanded Details 1280×720: `/tmp/echodeck-question-card-qa/03-details.png`
- Detected question 1600×900: `/tmp/echodeck-question-card-qa/04-large.png`
- Final detected-question state after regression/build: `/tmp/echodeck-question-card-qa/05-final.png`
- Browser console warnings/errors: none.
- Real Electron development window: actual preload/main-process bridge, fresh and listening states.
- `npm run typecheck`: passed.
- `npm test`: 32 files / 149 tests passed.
- `npm run build`: passed.

---

## Fullscreen / large-window layout QA — 2026-07-03

### Root cause and fix

- Saved splitter widths were restored as fixed pixel tracks. After maximizing a window, the tracks kept their old total width and CSS Grid left the remaining horizontal space unused.
- Saved values are now converted to relative `fr` weights. User proportions persist, while all four tracks stretch to the current viewport width.
- The renderer root and live page now form an explicit `height: 100%` flex chain. Toolbar, question card, transcript, and Ask field use natural fixed height; Live Workspace is the only flexible region.
- Workspace, answer panels, and Visual column now carry `min-height: 0` plus full-height containment. Long answer bodies and Visual answers scroll internally instead of growing the whole page.

### Viewport results

| Viewport | Workspace grid | Result |
|---|---:|---|
| 1280×720 | 387px high | Pass — Ask field visible at y=626–707; root does not page-scroll. |
| 1440×900 | 567px high | Pass — four columns fill available width and height. |
| 1728×1117 | 814px high in the final fresh state | Pass — fullscreen-like layout; Ask field remains at bottom. |
| 2560×1080 | 747px high | Pass — ultra-wide tracks stretch to 2530px with no right-side dead band. |

### Interaction and content results

- Resized first/second columns persisted across reload (`531 / 331px` at 1728px) and expanded proportionally to `794 / 495px` at 2560px while the grid still reached the right edge.
- Reset layout restored the default `1 / 1 / 1 / .9` proportions.
- Deterministic long answers produced internal answer-body scrolling (`scrollHeight` up to 1506px inside a 319px body) while `#root` stayed exactly 720px tall.
- Active Visual reused the full column height; its answer area remained independently scrollable.
- Expand Visual covered the entire workspace grid and **Back to Live** restored the four-column layout.
- Real Electron smoke test covered normal and native fullscreen window states; the workspace and bottom Ask field remained fully allocated.

### Evidence

- 1728×1117 fullscreen-like: `/tmp/echodeck-fullscreen-qa/01-1728x1117.png`
- 2560×1080 with restored saved proportions: `/tmp/echodeck-fullscreen-qa/02-2560-saved-layout.png`
- 1280×720 long answers: `/tmp/echodeck-fullscreen-qa/03-1280-long-answers.png`
- 1280×720 active Visual: `/tmp/echodeck-fullscreen-qa/04-1280-visual-active.png`
- Final fresh 1728×1117: `/tmp/echodeck-fullscreen-qa/05-final-1728x1117.png`
- Browser console warnings/errors: none.

### Verification summary

- `npm run typecheck`: passed.
- `npm test`: 32 files / 151 tests passed.
- `npm run build`: passed.

### Limitations

- The Computer Use capture surface reports the Electron window at the host display's available resolution, so 1728×1117 and 2560×1080 geometry was measured through the deterministic in-app Browser rather than claimed from the native Mac display.
- Live provider response length remains bounded by configured token limits; deterministic `longAnswers` demo mode was used to verify overflow behavior without changing production providers.
