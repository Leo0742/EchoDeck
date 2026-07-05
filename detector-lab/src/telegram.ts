import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

export interface TelegramEnvironment {
  TELEGRAM_BOT_TOKEN?: string
  TELEGRAM_CHAT_ID?: string
}

export async function sendTelegramReport(env: TelegramEnvironment = process.env, reportPath = 'detector-lab/reports/latest.md', log: Pick<Console, 'log' | 'warn'> = console) {
  const token = env.TELEGRAM_BOT_TOKEN?.trim()
  const chatId = env.TELEGRAM_CHAT_ID?.trim()
  if (!token) {
    log.warn('Telegram report skipped: TELEGRAM_BOT_TOKEN is missing.')
    return { sent: false, reason: 'missing_token' as const }
  }
  if (!chatId) {
    log.warn('Telegram bot token is installed, but TELEGRAM_CHAT_ID is missing. Send /start to the bot, then run: npm run detector:telegram:chat-id')
    return { sent: false, reason: 'missing_chat_id' as const }
  }
  const text = (await readFile(resolve(reportPath), 'utf8')).slice(0, 4096)
  const response = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true })
  })
  const payload = await response.json() as { ok?: boolean; description?: string }
  if (!response.ok || !payload.ok) throw new Error(`Telegram send failed: ${payload.description ?? response.statusText}`)
  log.log('Telegram report sent successfully.')
  return { sent: true as const }
}
