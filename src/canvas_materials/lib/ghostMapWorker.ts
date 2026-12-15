import type {GhostMapAnswer, GhostMapJob, GhostMapTask, GhostReading} from './ghostMap.worker.ts'

/** the readings of the ghost maps read so far, which every material showing a work shares, by the ghost map */
const readings = new WeakMap<Blob, Promise<GhostReading>>
/** the jobs asked of the worker, by their id */
const jobs = new Map<number, PromiseWithResolvers<GhostMapAnswer>>
let lastJob = 0
let worker: Worker | undefined
/** The reading of `ghostMap`, read once for every material showing it: decoded upside down, its rows running bottom up as a texture’s v does, with its colors as they are encoded, without color management, like the image model meant them, then read by the worker. A failure isn’t kept, so the next material tries again. */
export function readingOf(ghostMap: Blob) {
  let reading = readings.get(ghostMap)
  if (!reading) {
    const decoding = createImageBitmap(ghostMap, {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
      imageOrientation: 'flipY',
    })
    const read = decoding.then(async bitmap => {
      const {reading: levels} = await ask({
        kind: 'levels',
        ghostMap: bitmap,
      }, [bitmap])
      if (!levels) {
        throw new Error('The ghost map worker answered without levels.')
      }
      return levels
    })
    reading = read
    readings.set(ghostMap, read)
    read.catch(() => {
      if (readings.get(ghostMap) === read) {
        readings.delete(ghostMap)
      }
    })
  }
  return reading
}
/** The picture with the ghosts of its ghost map revealed over it, as a WebP, which the worker draws (see `revealedPicture` of `ghostMap.ts`), like for the model writing the caption of a haunted work. */
export async function revealGhosts(picture: Blob, ghostMap: Blob) {
  const {revealed} = await ask({
    kind: 'reveal',
    picture,
    ghostMap,
  })
  if (!revealed) {
    throw new Error('The ghost map worker answered without a picture.')
  }
  return revealed
}

/** The worker that reads the ghost maps and reveals their ghosts, which starts with the first job and stays for the page. */
function ghostMapWorker() {
  if (worker) {
    return worker
  }
  worker = new Worker(new URL('ghostMap.worker.ts', import.meta.url), {
    type: 'module',
    name: 'ghost-map',
  })
  worker.addEventListener('message', ({data}: MessageEvent<GhostMapAnswer>) => {
    const job = jobs.get(data.id)
    jobs.delete(data.id)
    if (data.error === undefined) {
      job?.resolve(data)
    } else {
      job?.reject(new Error(data.error))
    }
  })
  // The jobs asked for so far fail.
  worker.addEventListener('error', event => {
    for (const job of jobs.values()) {
      job.reject(new Error(`The ghost map worker failed: ${event.message}`))
    }
    jobs.clear()
  })
  return worker
}
/** Hands `task` to the worker, along with `transfer`, and resolves with its answer. */
function ask(task: GhostMapTask, transfer: Array<Transferable> = []) {
  const id = ++lastJob
  const asked = Promise.withResolvers<GhostMapAnswer>()
  jobs.set(id, asked)
  const job: GhostMapJob = {
    ...task,
    id,
  }
  ghostMapWorker().postMessage(job, transfer)
  return asked.promise
}
