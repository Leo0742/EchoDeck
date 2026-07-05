import { config } from 'dotenv'
import { evaluateDataset } from './evaluateDataset'
import { sendTelegramReport } from './telegram'

config({ path: '.env.detector-lab', quiet: true })

async function main() {
  const datasetPath = process.env.DETECTOR_DATASET_PATH ?? 'detector-lab/datasets/general/echodeck_general_detector_batch_001.jsonl'
  const report = await evaluateDataset(datasetPath)
  console.log(`Hourly evaluation complete: ${report.totalTurns} turns, FN=${report.FN}, FP=${report.FP}`)
  await sendTelegramReport()
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
