import type {Encoding} from './draw.ts'
import type {EncodingJob, EncodingResult} from './encode.worker.ts'

const pending = new Map<number, PromiseWithResolvers<Blob>>
let lastId = 0
let worker: Worker | undefined
/** Transfers an owned image to the page’s encoder. Even starting convertToBlob can synchronously decode, rasterize and read back a whole frame. */
export default function offload(source: ImageBitmap | VideoFrame, options: Encoding) {
  worker ??= start()
  const id = ++lastId
  const job = Promise.withResolvers<Blob>()
  worker.postMessage({
    id,
    options,
    source,
  } satisfies EncodingJob, [source])
  pending.set(id, job)
  return job.promise
}

function start() {
  const encoder = new Worker(new URL('encode.worker.ts', import.meta.url), {
    type: 'module',
    name: 'artwork-encoder',
  })
  encoder.addEventListener('message', ({data}: MessageEvent<EncodingResult>) => {
    const job = pending.get(data.id)
    pending.delete(data.id)
    if ('image' in data) {
      job?.resolve(data.image)
    } else {
      job?.reject(new Error(data.error))
    }
  })
  const failed = () => {
    if (worker !== encoder) {
      return
    }
    encoder.terminate()
    worker = undefined
    for (const job of pending.values()) {
      job.reject(new Error('The artwork encoder worker failed.'))
    }
    pending.clear()
  }
  encoder.addEventListener('error', failed)
  encoder.addEventListener('messageerror', failed)
  return encoder
}
