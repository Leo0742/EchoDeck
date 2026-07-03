# EchoDeck UI QA report

Date: 2026-07-02

## Automated verification

- `npm run typecheck`: passed.
- `npm test`: passed, 27 files / 127 tests.
- `npm run build`: passed for Electron main, preload, and renderer.
- `npm run build:mac`: packaged `release/mac-arm64/EchoDeck.app` and produced a valid macOS zip. The unsigned build has no Developer ID identity. The DMG stage reported an `hdiutil create` failure in this environment, so the DMG is not treated as verified.
- `unzip -t release/EchoDeck-0.1.0-arm64-mac.zip`: passed with no compressed-data errors.

## Electron visual and interaction QA

Verified in the real Electron renderer with the main-process bridge active:

- Fresh start shows one compact Visual readiness strip instead of an empty Visual workspace.
- Fresh start shows one centered readiness state instead of an empty transcript plus three empty model columns.
- Start, Stop, New topic, Ask recent, Ask Screen, Auto, Settings, and More remain reachable.
- More opens above the workspace and contains Copy transcript, Clear transcript, Benchmark, context details, and Settings.
- Settings opens without destroying live application state and returns through Back to Live.
- All eight Settings groups render and navigate.
- API secrets are masked; reveal and copy are separate intentional controls.
- UI Preferences render accessible boolean switches and bounded number inputs.
- Settings Save/Reset/Restore controls remain fixed and visible.
- Existing navy terminal palette, compact radii, mint status color, and monospace metadata are preserved.

## Viewport stress review

| Target | Result | Notes |
|---|---|---|
| 1280×720 | Pass in Electron | Primary toolbar remains one line; Settings moves to an icon-priority treatment; ready cards fit; no essential control is clipped. |
| 1440×900 | Pass in Electron/default-window review | Two-pane Settings and transcript/model workspace retain readable proportions. |
| 1536×1024 | Pass by layout/CSS inspection | Grid uses bounded side navigation and flexible content; model columns use `minmax(0, 1fr)`. |
| 1728×1117 | Pass by layout/CSS inspection | Content remains bounded by readable component sizing rather than stretching metadata text. |

The local browser route was not used because this feature depends on Electron IPC, the main-process settings service, and global shortcuts. The available display could not show the two largest target windows at native size; those two rows were checked through the responsive grid rules and production renderer build rather than a native-size screenshot.

## Regression coverage added

- Secret values never appear in the normal settings snapshot.
- Unknown `.env` lines are preserved.
- `.env.backup` is created before updates.
- Missing `.env` is created with restrictive write mode.
- Numeric ranges and enabled-model identifiers are validated.
- Omitted secret fields are not overwritten.
- Settings navigation and masking render server-side without exposing a secret.
- UI preference defaults and font-size clamps are covered.

## Remaining packaging note

The generated app is unsigned. macOS distribution still needs a Developer ID certificate, notarization, a custom app icon, and a clean successful DMG run outside the restricted build environment.
