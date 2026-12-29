import corePath from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'
import workerPath from 'tesseract.js/dist/worker.min.js?url'
import type { Worker } from 'tesseract.js'

let workerPromise: Promise<Worker> | undefined

async function startWorker(langPath: string): Promise<Worker> {
  const { createWorker, OEM, PSM } = await import('tesseract.js')
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: new URL(workerPath, location.href).href,
    corePath: new URL(corePath, location.href).href,
    langPath: new URL(langPath, location.href).href,
  })
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK })
  return worker
}

/** Liest Text aus dem Bild; erlaubt sind nur die angegebenen Zeichen. */
export async function readText(image: HTMLCanvasElement, allowed: string, langPath: string): Promise<string> {
  workerPromise ??= startWorker(langPath)
  try {
    const worker = await workerPromise
    await worker.setParameters({ tessedit_char_whitelist: allowed })
    return (await worker.recognize(image)).data.text
  }
  catch (error) {
    workerPromise = undefined
    throw error
  }
}
