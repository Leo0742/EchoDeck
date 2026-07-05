import { config } from 'dotenv'
import { evaluateDataset } from './evaluateDataset'
import { sendTelegramReport } from './telegram'

config({ path: '.env.detector-lab', quiet: true })

async function main() {
  console.log('Hourly detector lab run started.')
  const datasetPath = process.env.DETECTOR_DATASET_PATH ?? 'detector-lab/datasets/general/echodeck_general_detector_batch_001.jsonl'
  const report = await evaluateDataset(datasetPath)
  await sendTelegramReport()
  console.log(`Run completed successfully: ${report.evaluatedTurns} evaluated turns, ${report.skippedDatasetMarkers} markers skipped, FN=${report.FN}, FP=${report.FP}.`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
