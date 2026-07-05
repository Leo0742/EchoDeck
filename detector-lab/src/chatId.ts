import { config } from 'dotenv'

config({ path: '.env.detector-lab', quiet: true })

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN is missing from the environment.')
  const response = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/getUpdates`)
  const data = await response.json() as { ok?: boolean; result?: Array<{ message?: { chat?: { id?: number | string } } }>; description?: string }
  if (!response.ok || !data.ok) throw new Error(`Telegram getUpdates failed: ${data.description ?? response.statusText}`)
  const ids = [...new Set((data.result ?? []).map((item) => item.message?.chat?.id).filter((id): id is number | string => id !== undefined))]
  if (!ids.length) {
    console.log('No chat_id found. Open Telegram, send /start to the bot, then run this command again.')
    return
  }
  console.log(`Detected chat_id: ${ids.at(-1)}`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
