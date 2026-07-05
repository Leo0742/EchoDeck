# Compact Mode QA

## Automated verification

- `npm run typecheck` — pass
- `npm test` — pass (39 files, 180 tests)
- `npm run build` — pass

Coverage includes the full-toolbar entry button, primary/fallback Electron global shortcut registration, renderer shortcut IPC, three-output filtering, Compact Start/Stop handler identity, separate compact-column persistence and reset, minimum widths, missing-model placeholders, empty and active Visual states, latest-answer copy payload selection, compact environment parsing, masked settings, and native window-bounds storage/restoration.

## Rendered QA

Tested with the built renderer's demo data at 1280×720, the configured compact size (1000×560), and the minimum compact size (720×420).

| Scenario | Result |
| --- | --- |
| Fresh full workspace → Compact → Full | Pass; full workspace and manual ask bar return unchanged |
| Cmd/Ctrl+Shift+C | Pass; switches to exactly three compact output cards |
| Text question answered | Pass; Pro and Qwen latest answers and latency rows render |
| Ask Screen | Pass; GPT-4o Vision answer and tiny thumbnail render |
| Visual follow-up from speech control | Pass; appears only after a Visual session exists |
| New Topic while compact | Covered by unchanged shared handler; button remains stable |
| Resize compact columns | Pass; both separators resize adjacent columns, preserve minimum widths, and restore the saved compact proportions after Full View |
| Resize compact window | Pass at the configured compact size and macOS fullscreen/wide layout |
| Console errors/warnings | None during the rendered flow |

## Native Electron checks

The renderer-to-main `compact-mode:set` path uses a dedicated bounds controller. Unit tests verify that the previous full bounds are retained across duplicate compact requests and restored on exit, with minimum sizes changing from 720×420 back to 1040×680.

Real Electron development builds were launched at 1280×720 and 1440×900, plus macOS fullscreen. The physical **Compact OFF** button and active `Cmd+Shift+C` badge remained visible at both window sizes and fullscreen. Clicking it entered the 1000×560 Compact window; clicking **Full View** restored the saved full window. Fullscreen also switched cleanly between full and compact presentation. No Electron main-process errors were emitted.

Electron reported successful registration of `CommandOrControl+Shift+C`. A macOS hardware-key-code chord toggled Compact Mode while EchoDeck was focused and again while Finder was focused; the main process logged `global shortcut triggered` for both checks. Primary registration, fallback registration, main-to-renderer IPC, and the shared renderer toggle callback are also covered by automated tests.

Compact **Start** changed the live status from `READY` to `LISTENING`, and **Stop** returned it to `READY`, using the existing STT handlers. A real manual text question completed successfully in YandexGPT 5.1 Pro and Polza Qwen3 Max. **Ask Screen** completed through Polza GPT-4o Vision and the resulting preview/response remained visible in Compact Mode after resizing. The captured preview was dark in this macOS run, but capture and provider response completed. Compact Mode does not modify any of these pipelines.
