import type {HoistedChunk, HoistJob} from './hoistChunk.ts'

import {parentPort} from 'node:worker_threads'

import hoistChunk from './hoistChunk.ts'

/** what the worker answers a {@link HoistJob} with */
export type HoistAnswer = {
  chunk: HoistedChunk
} | {
  error: unknown
}

parentPort!.on('message', async (job: HoistJob) => {
  let answer: HoistAnswer
  try {
    answer = {chunk: await hoistChunk(job)}
  } catch (error) {
    answer = {error}
  }
  parentPort!.postMessage(answer)
})
