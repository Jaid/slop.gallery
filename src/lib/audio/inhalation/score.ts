import type {InhalationId} from '#src/inhalations/choice.ts'
import type {Request, Score} from './score.worker.ts'

import {sampleRate, soundFor} from './choice.ts'

type Recording = {
  bed: Float32Array<ArrayBuffer>
  buffer: AudioBuffer
}

const libraries = new WeakMap<BaseAudioContext, Map<string, Promise<Recording>>>

/** One score per environment, in at most two lengths. Render off the frame thread once, sharing even the first request between simultaneous portals. */
export function scoreFor(context: BaseAudioContext, design: InhalationId, length: number) {
  let recordings = libraries.get(context)
  if (!recordings) {
    recordings = new Map
    libraries.set(context, recordings)
  }
  const id = soundFor[design]
  const key = `${id}:${length}`
  let score = recordings.get(key)
  if (!score) {
    score = record(context, {
      id,
      length,
    }).catch(error => {
      recordings.delete(key)
      throw error
    })
    recordings.set(key, score)
  }
  return score
}

async function record(context: BaseAudioContext, job: Request): Promise<Recording> {
  const worker = new Worker(new URL('score.worker.ts', import.meta.url), {
    type: 'module',
    name: 'fusion-inhalation',
  })
  try {
    const {left, right, bed} = await new Promise<Score>((resolve, reject) => {
      worker.addEventListener('message', ({data}: MessageEvent<Score>) => resolve(data))
      worker.addEventListener('error', reject)
      worker.addEventListener('messageerror', reject)
      worker.postMessage(job)
    })
    const buffer = context.createBuffer(2, left.length, sampleRate)
    buffer.getChannelData(0).set(left)
    buffer.getChannelData(1).set(right)
    return {
      buffer,
      bed,
    }
  } finally {
    worker.terminate()
  }
}
