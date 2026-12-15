import type {RadiographAnswer, RadiographJob} from './radiograph.worker.ts'
import type {WireframeMask} from 'wireframe-mask'

/** the jobs asked of the worker, by their id */
const jobs = new Map<number, PromiseWithResolvers<WireframeMask>>
let lastJob = 0
let worker: Worker | undefined

/** The mask of the radiograph `image` an image model painted, stretched over `width` × `height` pixels, read in a worker, as decoding, scaling and reading back a picture of a million pixels on the main thread would hitch a frame. */
export default function readRadiograph(image: Blob, {width, height}: {
  height: number
  width: number
}) {
  const id = ++lastJob
  const job = Promise.withResolvers<WireframeMask>()
  jobs.set(id, job)
  const message: RadiographJob = {
    id,
    image,
    width,
    height,
  }
  radiographWorker().postMessage(message)
  return job.promise
}

/** The worker that reads radiographs, which starts with the first and stays for the page; one that fails fails the jobs it had and makes way for a new one. */
function radiographWorker() {
  if (worker) {
    return worker
  }
  const started = new Worker(new URL('radiograph.worker.ts', import.meta.url), {
    type: 'module',
    name: 'radiograph',
  })
  started.addEventListener('message', ({data: {error, id, mask}}: MessageEvent<RadiographAnswer>) => {
    const job = jobs.get(id)
    jobs.delete(id)
    if (mask) {
      job?.resolve(mask)
    } else {
      job?.reject(new Error(error ?? 'The radiograph worker answered nothing.'))
    }
  })
  started.addEventListener('error', event => {
    if (worker === started) {
      worker = undefined
    }
    started.terminate()
    for (const job of jobs.values()) {
      job.reject(new Error(`The radiograph worker failed: ${event.message}`))
    }
    jobs.clear()
  })
  worker = started
  return started
}
