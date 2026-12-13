import type {HuesAnswer, HuesJob} from './hues.worker.ts'
import type {HueOptions, Hues} from './huesOf.ts'

/** The size of the picture where it tells it without being decoded, like a canvas, an image element or an `ImageBitmap` does, but not a `Blob`. */
function sizeOf(picture: ImageBitmapSource) {
  if ('naturalWidth' in picture) {
    return {
      width: picture.naturalWidth,
      height: picture.naturalHeight,
    }
  }
  if ('videoWidth' in picture) {
    return {
      width: picture.videoWidth,
      height: picture.videoHeight,
    }
  }
  if ('displayWidth' in picture) {
    return {
      width: picture.displayWidth,
      height: picture.displayHeight,
    }
  }
  if ('width' in picture && typeof picture.width === 'number' && typeof picture.height === 'number') {
    return {
      width: picture.width,
      height: picture.height,
    }
  }
}
/** A copy of the picture, scaled to `size` pixels along its longer side by the browser where the picture tells its size, otherwise as large as it is, for the worker to scale once it is decoded. */
async function scaledCopy(picture: ImageBitmapSource, size: number) {
  const known = sizeOf(picture)
  const longer = known ? Math.max(known.width, known.height) : 0
  if (!known || !(Math.min(known.width, known.height) > 0) || longer <= size) {
    return createImageBitmap(picture)
  }
  const scale = size / longer
  return createImageBitmap(picture, {
    resizeWidth: Math.max(1, Math.round(known.width * scale)),
    resizeHeight: Math.max(1, Math.round(known.height * scale)),
    resizeQuality: 'medium',
  })
}

/**
 * A worker that counts the hues of pictures off the page’s main thread, one after another, see `huesOf`. It starts with the first picture.
 * Reading back the pixels of a picture the GPU holds, like a canvas a texture was uploaded from, waits for the GPU to finish everything it was given, for up to a frame, which the worker does instead of the page.
 */
export default class HueCounter {
  #disposed = false
  readonly #jobs = new Map<number, PromiseWithResolvers<Hues | undefined>>
  #lastJob = 0
  #worker: Worker | undefined

  /**
   * The hues of the picture, or undefined for one without color to speak of: anything `createImageBitmap()` takes, like a canvas, an `<img>`, an `ImageBitmap`, `ImageData` or a `Blob`, scaled to `size` pixels along its longer side first. The picture only needs to stay as it is until this is called, as it is copied right away.
   * Aborting rejects at once, while the worker counts on, as a small picture takes it well under a millisecond.
   */
  async count(picture: ImageBitmapSource, {options, signal, size = 64}: {
    options?: HueOptions
    signal?: AbortSignal
    /** the longer side of the copy the hues are counted on, in pixels */
    size?: number
  } = {}): Promise<Hues | undefined> {
    signal?.throwIfAborted()
    const longer = Math.max(1, Math.round(size))
    const copy = await scaledCopy(picture, longer)
    // Also if that happened while the picture was copied.
    if (this.#disposed || signal?.aborted) {
      copy.close()
      signal?.throwIfAborted()
      throw new Error('The hue counter was disposed.')
    }
    const id = ++this.#lastJob
    const job = Promise.withResolvers<Hues | undefined>()
    this.#jobs.set(id, job)
    if (signal) {
      const abort = () => {
        this.#jobs.delete(id)
        job.reject(signal.reason)
      }
      signal.addEventListener('abort', abort, {once: true})
      job.promise.finally(() => signal.removeEventListener('abort', abort)).catch(() => {})
    }
    const message: HuesJob = {
      id,
      options,
      picture: copy,
      size: longer,
    }
    this.#start().postMessage(message, [copy])
    return job.promise
  }

  /** Stops the worker; the pictures it was counting reject, and so does any counted later. */
  dispose() {
    this.#disposed = true
    this.#worker?.terminate()
    this.#worker = undefined
    this.#fail(new Error('The hue counter was disposed.'))
  }

  /** Rejects every picture the worker was counting. */
  #fail(error: Error) {
    for (const job of this.#jobs.values()) {
      job.reject(error)
    }
    this.#jobs.clear()
  }

  /** The worker, started unless it runs already. */
  #start() {
    if (this.#worker) {
      return this.#worker
    }
    const worker = new Worker(new URL('hues.worker.ts', import.meta.url), {
      type: 'module',
      name: 'hues',
    })
    worker.addEventListener('message', ({data: {error, hues, id}}: MessageEvent<HuesAnswer>) => {
      const job = this.#jobs.get(id)
      this.#jobs.delete(id)
      if (error === undefined) {
        job?.resolve(hues)
      } else {
        job?.reject(new Error(error))
      }
    })
    // A worker that failed, like one whose script didn’t load, answers nothing more: the next picture starts another.
    worker.addEventListener('error', event => {
      worker.terminate()
      if (this.#worker === worker) {
        this.#worker = undefined
      }
      this.#fail(new Error(`The hues worker failed: ${event.message}`))
    })
    this.#worker = worker
    return worker
  }
}
