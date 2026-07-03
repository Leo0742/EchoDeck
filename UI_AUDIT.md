# EchoDeck UI audit

Audit source: the supplied fresh-start screenshot and the current Electron/React implementation.

## Current hierarchy

The live window previously stacked six persistent layers: title bar, nine-action toolbar, detected-question panel, text-context strip, a full Visual Answer workspace, and the transcript/three-model workspace. The manual question field then occupied a seventh layer at the bottom.

## Primary friction

- The full Visual Answer panel appeared before a capture existed and consumed roughly a quarter of the useful viewport.
- Three empty answer columns and an empty transcript pane made the ready state look busy without adding information.
- Copy, Clear, Benchmark, and context/debug actions competed visually with Start, Ask recent, and Ask Screen.
- Visual voice follow-up appeared inside the Visual panel instead of beside the other live actions.
- Context/status rows accumulated vertically and reduced reading space.
- At 1280px width, the toolbar depended on wrapping and made the primary action order unpredictable.
- Several secondary labels used 8–9px type and low-contrast muted colors; these remain suitable only for metadata, not instructions or controls.

## Revised hierarchy

1. Compact draggable title bar.
2. Live action bar: Start/Stop, New topic, Ask recent, Ask Screen, contextual visual voice follow-up, Auto, Settings, More.
3. Current detected question and compact text-context status.
4. Conditional Visual Answer: a 44px readiness strip before capture; the full panel only while capturing or after a VisualSession exists.
5. Conditional live workspace: a concise ready state initially; transcript plus one answer-ready panel after speech; full model columns only after an answer request starts.
6. Manual question input.

Secondary actions moved to **More**: Copy transcript, Clear transcript, Benchmark, context details, and Settings.

## Settings information architecture

- API Providers
- STT / Speech
- Text Models
- Benchmark Models
- Text Context
- Visual Answer
- Hotkeys
- UI Preferences

Settings use the existing navy terminal palette and a two-pane macOS-style layout. API secrets are masked in the normal snapshot and require an intentional reveal or copy action.

## Responsive plan

- 1280×720: compact toolbar, Settings label can collapse to its icon, ready actions remain three concise cards, no persistent empty Visual panel.
- 1440×900 and above: full live action labels, transcript/model reading layout, two-pane Settings.
- Below 900px: Settings navigation becomes horizontal, fields stack, live workspace becomes a single column.

## Implementation risks

- `.env` changes require a full Electron restart because providers and global shortcuts initialize in the main process.
- A packaged app needs a writable configuration path; packaged settings therefore use the app user-data directory while development edits the repository `.env`.
- Global shortcuts can conflict with other macOS apps; registration diagnostics remain available.
- Secret values must never be included in normal settings payloads or logs.
