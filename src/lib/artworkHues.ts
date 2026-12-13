import type {Hues} from './hues.ts'
import type {HuesAnswer, HuesJob} from './hues.worker.ts'
import type {Texture} from 'three/webgpu'

/** the longer side of the copy of a work’s image its hues are counted on */
const sampleSize = 64
/** the hues of the works counted so far, by the texture of their image */
const counted = new WeakMap<Texture, Promise<Hues | undefined>>
/** the jobs asked of the worker, by their id */
const jobs = new Map<number, PromiseWithResolvers<Hues | undefined>>
let lastJob = 0
let worker: Worker | undefined

/**
 * The hues of the work whose image the texture holds, see `huesOf`, or none if it has none to speak of or they couldn’t be counted, counted once on a copy {@link sampleSize} pixels along its longer side.
 * The browser scales the copy, and a worker reads its pixels back and counts them, as reading them on the main thread would wait for the GPU to finish what it was given, for up to a frame.
 */
export default function artworkHues(artwork: Texture<HTMLCanvasElement>) {
  let hues = counted.get(artwork)
  if (!hues) {
    hues = count(artwork.image).catch((error: unknown): undefined => {
      console.warn('The work’s hues could not be counted.', error)
    })
    counted.set(artwork, hues)
  }
  return hues
}

/** Has the worker count the hues of the image, scaled down to {@link sampleSize} pixels along its longer side first. */
async function count(image: HTMLCanvasElement) {
  const scale = Math.min(1, sampleSize / Math.max(image.width, image.height))
  const picture = await createImageBitmap(image, {
    resizeWidth: Math.max(1, Math.round(image.width * scale)),
    resizeHeight: Math.max(1, Math.round(image.height * scale)),
    resizeQuality: 'medium',
  })
  const id = ++lastJob
  const job = Promise.withResolvers<Hues | undefined>()
  jobs.set(id, job)
  const message: HuesJob = {
    id,
    picture,
  }
  huesWorker().postMessage(message, [picture])
  return job.promise
}
/** The worker that counts the hues, which starts with the first work and stays for the page. */
function huesWorker() {
  if (worker) {
    return worker
  }
  worker = new Worker(new URL('hues.worker.ts', import.meta.url), {
    type: 'module',
    name: 'hues',
  })
  worker.addEventListener('message', ({data: {error, hues, id}}: MessageEvent<HuesAnswer>) => {
    const job = jobs.get(id)
    jobs.delete(id)
    if (error === undefined) {
      job?.resolve(hues)
    } else {
      job?.reject(new Error(error))
    }
  })
  worker.addEventListener('error', event => {
    for (const job of jobs.values()) {
      job.reject(new Error(`The hues worker failed: ${event.message}`))
    }
    jobs.clear()
  })
  return worker
}
