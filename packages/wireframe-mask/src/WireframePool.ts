import type {WireframeOptions} from './parameters.ts'
import type {WireframeAnswer, WireframeJob} from './wireframe.worker.ts'
import type {Pixels, WireframeMask} from './WireframeModule.ts'

import {clamp} from 'math'

import isImageBitmap from './isImageBitmap.ts'

/** a picture to draw: any image the browser makes an `ImageBitmap` of, scaled to the size asked for, or pixels like `ImageData`, drawn at their own size */
export type WireframePicture = ImageBitmapSource | Pixels

/** a wireframe a worker drew */
export type DrawnWireframe = WireframeMask & {
  /** how long drawing it took in its worker, without scaling the picture or the messages */
  milliseconds: number
}

type Task = {
  job: WireframeJob
  resolvers: PromiseWithResolvers<DrawnWireframe>
}
type Slot = {
  task?: Task
  worker: Worker
}

const isPixels = (picture: WireframePicture): picture is Pixels => 'data' in picture
/** Frees the image of a job that won’t go to a worker. */
function closeJob({picture}: WireframeJob) {
  if (isImageBitmap(picture)) {
    picture.close()
  }
}

/**
 * Workers that draw wireframes, as many at once as there are workers, the rest waiting in line. Each loads the WebAssembly module and warms it on a test card as it starts, so that the first picture draws as fast as any.
 */
export default class WireframePool {
  #disposed = false
  #lastJob = 0
  readonly #queue: Array<Task> = []
  readonly #slots: Array<Slot>

  constructor({workers = clamp(Math.floor(navigator.hardwareConcurrency / 2), 1, 4)}: {
    /** how many pictures may draw at once, each in a worker of its own */
    workers?: number
  } = {}) {
    this.#slots = Array.from({length: Math.max(1, Math.floor(workers))}, (_, index) => {
      const worker = new Worker(new URL('wireframe.worker.ts', import.meta.url), {
        type: 'module',
        name: `wireframe-${index + 1}`,
      })
      const slot: Slot = {worker}
      worker.addEventListener('message', ({data: {error, mask, milliseconds}}: MessageEvent<WireframeAnswer>) => {
        const task = slot.task
        slot.task = undefined
        if (mask) {
          task?.resolvers.resolve({
            ...mask,
            milliseconds: milliseconds ?? 0,
          })
        } else {
          task?.resolvers.reject(new Error(error ?? 'The wireframe worker answered nothing.'))
        }
        this.#dispatch()
      })
      worker.addEventListener('error', event => {
        slot.task?.resolvers.reject(new Error(`The wireframe worker failed: ${event.message}`))
        slot.task = undefined
        this.#dispatch()
      })
      return slot
    })
  }

  /** how many workers draw */
  get size() {
    return this.#slots.length
  }

  /** Stops the workers; waiting and running pictures reject. */
  dispose() {
    this.#disposed = true
    for (const slot of this.#slots) {
      slot.worker.terminate()
      slot.task?.resolvers.reject(new Error('The wireframe pool was disposed.'))
      slot.task = undefined
    }
    for (const task of this.#queue.splice(0)) {
      closeJob(task.job)
      task.resolvers.reject(new Error('The wireframe pool was disposed.'))
    }
  }

  /**
   * The wireframe of the picture: an image scaled to `size` pixels along its longer side first, pixels drawn at their own size. The image only needs to stay as it is until this is called, as it is copied right away.
   * Aborting takes a waiting picture out of the line and rejects a drawing one’s promise without stopping its worker.
   */
  async draw(picture: WireframePicture, {options, signal, size = 1024}: {
    options?: WireframeOptions
    signal?: AbortSignal
    /** the longer side of an image’s wireframe, in pixels */
    size?: number
  } = {}): Promise<DrawnWireframe> {
    signal?.throwIfAborted()
    const resolvers = Promise.withResolvers<DrawnWireframe>()
    const task: Task = {
      job: {
        id: ++this.#lastJob,
        options,
        size: Math.max(1, Math.round(size)),
        picture: isPixels(picture) ? {
          data: picture.data,
          width: picture.width,
          height: picture.height,
        } : await createImageBitmap(picture),
      },
      resolvers,
    }
    // Also if that happened while the image was copied.
    if (this.#disposed || signal?.aborted) {
      closeJob(task.job)
      signal?.throwIfAborted()
      throw new Error('The wireframe pool was disposed.')
    }
    if (signal) {
      const abort = () => {
        const waiting = this.#queue.indexOf(task)
        if (waiting !== -1) {
          this.#queue.splice(waiting, 1)
          closeJob(task.job)
        }
        resolvers.reject(signal.reason)
      }
      signal.addEventListener('abort', abort, {once: true})
      resolvers.promise.finally(() => signal.removeEventListener('abort', abort)).catch(() => {})
    }
    this.#queue.push(task)
    this.#dispatch()
    return resolvers.promise
  }

  #dispatch() {
    while (this.#queue.length) {
      const slot = this.#slots.find(candidate => !candidate.task)
      if (!slot) {
        return
      }
      const task = this.#queue.shift()!
      slot.task = task
      // An image goes over, pixels are copied, as the caller may need them still.
      slot.worker.postMessage(task.job, isImageBitmap(task.job.picture) ? [task.job.picture] : [])
    }
  }
}
