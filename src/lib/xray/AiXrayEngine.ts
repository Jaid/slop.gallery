import type {XrayedWork, XrayPainter, XrayRequest} from './base/XrayEngine.ts'
import type {WireframeMask} from 'wireframe-mask'
import type {WireframeNode} from 'wireframe-mask/three'

import {wireframeNode} from 'wireframe-mask/three'

import {telemetry} from '../telemetry/index.ts'
import {XrayEngine} from './base/XrayEngine.ts'
import {radiographSize} from './radiograph.ts'
import readRadiograph from './readRadiograph.ts'

/** The `painting` until `signal` aborts, which only stops waiting for it, as the painting goes on for whoever asks next. */
async function waitFor<T>(painting: Promise<T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted()
  const stopped = Promise.withResolvers<never>()
  const abort = () => stopped.reject(signal.reason)
  signal.addEventListener('abort', abort, {once: true})
  try {
    return await Promise.race([painting, stopped.promise])
  } finally {
    signal.removeEventListener('abort', abort)
  }
}

/**
 * Has the page’s AI paint the X-ray of a work (`?xray_engine=ai`): a radiograph of what the work shows as a robot’s scanners would see it, lined up with it, a wireframe over every surface and the outlines of what things and beings hold inside, which the director asks its backend for (`AiBackend.xray`), the Slop Gallery service’s `paint` or OpenRouter’s image model, and a worker reads into a mask of its brightness, stretched over the work’s shape. It never starts the worker that draws wireframes.
 * A painting takes about 10–15 s and costs money, so every work is painted once for the page, whoever asked for it first, and whoever stops waiting leaves it to go on; only a failed one is forgotten, so the next to ask has it painted anew. Without AI, nothing is painted, and whatever shows the X-ray stays dark.
 */
export class AiXrayEngine extends XrayEngine {
  readonly id = 'ai'
  readonly look = 'radiograph'
  /** the paintings of works whose image is a file, like an import or a fusion’s result, which go with it */
  private readonly filePaintings = new WeakMap<Blob, Promise<WireframeMask>>
  private painter: XrayPainter | undefined
  /** the paintings of works whose image comes from a URL, like the gallery’s own */
  private readonly urlPaintings = new Map<string, Promise<WireframeMask>>

  /** @param read reads a radiograph into a mask of the size given, in a worker by default */
  constructor(private readonly read: typeof readRadiograph = readRadiograph) {
    super()
  }

  /** whether it can have a work painted: the director it was given paints, as AI is on and its backend can be reached */
  get available() {
    return this.painter?.usingAi === true
  }

  override attach(painter: XrayPainter) {
    this.painter = painter
    return () => {
      if (this.painter === painter) {
        this.painter = undefined
      }
    }
  }

  /** Has the work painted ahead, see `XrayEngine.foresee`, unless it is painted or being painted already or nothing paints it without AI; a painting that fails is forgotten, so whoever asks next has it painted anew and is told where it fails again. */
  override foresee(source: Blob | string, width: number, height: number) {
    if (this.available && !this.paintingOf(source)) {
      this.paint(source, width, height).catch(() => {})
    }
  }

  /** A node of the work’s radiograph, which stays dark without AI, and, telling why, where the painting failed. It is no loading item, as the AI takes a while and captures shouldn’t wait for it. */
  node(work: XrayedWork): WireframeNode {
    const available = this.available
    const radiograph = wireframeNode(this.xray(work), 'artwork-radiograph')
    return {
      ...radiograph,
      ready: radiograph.ready.catch((error: unknown) => {
        if (available) {
          console.warn('The work’s X-ray could not be painted; it stays dark.', error)
        }
        return false
      }),
    }
  }

  /** A node of the work’s own image read as if it were its radiograph, through the worker that reads radiographs, as a preparation needs no painting, which would cost. */
  override prepare({artwork, source}: XrayedWork): WireframeNode {
    const {width, height} = artwork.image
    const image = typeof source === 'string' ? fetch(source).then(response => response.blob()) : Promise.resolve(source)
    const read = wireframeNode(image.then(blob => this.read(blob, radiographSize(width, height))), 'artwork-radiograph')
    return {
      ...read,
      ready: read.ready.catch(() => false),
    }
  }

  xray({artwork, source}: XrayedWork, {signal}: XrayRequest = {}) {
    if (signal?.aborted) {
      return Promise.reject(signal.reason)
    }
    const painting = this.paintingOf(source) ?? this.paint(source, artwork.image.width, artwork.image.height)
    return signal ? waitFor(painting, signal) : painting
  }

  /** Has the work painted in the shape of its image, `width` by `height`, and keeps the painting for whoever asks next, unless it fails. */
  private paint(source: Blob | string, width: number, height: number) {
    const painter = this.painter
    if (!painter?.usingAi) {
      return Promise.reject(new Error('Without AI, nothing paints the X-ray of a work.'))
    }
    const asked = performance.now()
    const size = radiographSize(width, height)
    const painting = painter.xray(source, width / height).then(image => this.read(image, size)).then(mask => {
      telemetry?.event('xray.painted', {
        'xray.width': mask.width,
        'xray.height': mask.height,
        'xray.ms': Math.round(performance.now() - asked),
      })
      return mask
    })
    // A failure isn’t kept, so the next to ask has the work painted anew.
    painting.catch(() => {
      if (this.paintingOf(source) !== painting) {
        return
      }
      if (typeof source === 'string') {
        this.urlPaintings.delete(source)
      } else {
        this.filePaintings.delete(source)
      }
    })
    if (typeof source === 'string') {
      this.urlPaintings.set(source, painting)
    } else {
      this.filePaintings.set(source, painting)
    }
    return painting
  }

  private paintingOf(source: Blob | string) {
    return typeof source === 'string' ? this.urlPaintings.get(source) : this.filePaintings.get(source)
  }
}
