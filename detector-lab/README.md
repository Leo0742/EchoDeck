# EchoDeck Question Detector Lab

This text-only CLI evaluates the existing `src/questionDetector.ts` rules against JSONL datasets. It does not use audio, STT, Electron, browsers, or model providers.

## Commands

```bash
npm run detector:eval -- detector-lab/datasets/general/echodeck_general_detector_batch_001.jsonl
npm run detector:report
npm run detector:hourly
npm run detector:telegram:chat-id
```

Each evaluation excludes artificial `visual_context_marker` rows from detector calls and primary metrics. It reports dataset totals, skipped markers, and evaluated turns separately.

Every run writes `latest.json`, `latest.md`, `failures.jsonl`, and these Codex handoff artifacts under `detector-lab/reports/`:

- `latest-codex-handoff.md`
- `latest-codex-handoff.json`
- `latest-failure-groups.json`
- `latest-regression-candidates.jsonl`

Timestamped copies are stored in `detector-lab/reports/history/`. Generated reports are ignored by Git.

## Telegram

Copy `.env.detector-lab.example` to `.env.detector-lab`, keep permissions at `600`, and fill in secrets only on the server. If `TELEGRAM_CHAT_ID` is empty, evaluation and report generation still succeed. To discover it:

1. Open Telegram and send `/start` to the bot.
2. Load the environment file.
3. Run `npm run detector:telegram:chat-id`.
4. Add the detected ID to `.env.detector-lab`.
5. Run `sudo systemctl start echodeck-detector-lab.service`.

## systemd

Install `deploy/echodeck-detector-lab.service` and `deploy/echodeck-detector-lab.timer` under `/etc/systemd/system/`, then run:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now echodeck-detector-lab.timer
sudo systemctl start echodeck-detector-lab.service
```
