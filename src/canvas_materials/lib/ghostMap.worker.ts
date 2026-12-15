// Reads works’ ghost maps and reveals their ghosts over their pictures off the main thread, one job at a time, see `ghostMapWorker.ts`.
import {ghostLevels, revealedPicture} from './ghostMap.ts'

/** what the page asks of the worker: the levels of a ghost map, decoded upside down, or a picture with the ghosts of its ghost map revealed over it, as the image model answered both */
export type GhostMapTask = {
  ghostMap: Blob
  kind: 'reveal'
  picture: Blob
} | {
  ghostMap: ImageBitmap
  kind: 'levels'
}
/** a task as the page hands it to the worker, numbered */
export type GhostMapJob = GhostMapTask & {id: number}
/** the levels of a ghost map, one byte a pixel, its rows from the bottom up, as a texture’s v runs */
export type GhostReading = {
  height: number
  levels: Uint8Array
  width: number
}
/** what the worker answers a job with: its levels or the revealed picture, or why it couldn’t */
export type GhostMapAnswer = {
  error?: string
  id: number
  reading?: GhostReading
  revealed?: Blob
}

/** The levels of `ghostMap` at its own size, in the order of its rows. */
function read(ghostMap: ImageBitmap): GhostReading {
  try {
    const {width, height} = ghostMap
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d', {willReadFrequently: true})!
    context.drawImage(ghostMap, 0, 0)
    return {
      levels: ghostLevels({
        data: context.getImageData(0, 0, width, height).data,
        width,
        height,
      }),
      width,
      height,
    }
  } finally {
    ghostMap.close()
  }
}
/** The answer to `job`. */
async function answer(job: GhostMapJob): Promise<GhostMapAnswer> {
  const {id} = job
  if (job.kind === 'levels') {
    return {
      id,
      reading: read(job.ghostMap),
    }
  }
  return {
    id,
    revealed: await revealedPicture(job.picture, job.ghostMap),
  }
}
addEventListener('message', ({data}: MessageEvent<GhostMapJob>) => {
  answer(data).then(answered => {
    postMessage(answered, {transfer: answered.reading ? [answered.reading.levels.buffer] : []})
  }).catch((error: unknown) => {
    const answered: GhostMapAnswer = {
      id: data.id,
      error: Error.isError(error) ? error.message : String(error),
    }
    postMessage(answered)
  })
})
