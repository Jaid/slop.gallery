import type {WebgpuRendererOptions} from 'three-fiber-game'
import type {NodeFrame} from 'three/webgpu'

import {WebgpuRenderer} from 'three-fiber-game'

type Internals = WebgpuRenderer & {
  _animation: {stop: () => void}
  _nodes: {nodeFrame: NodeFrame}
}

const animationKey = '_animation' as const
const nodesKey = '_nodes' as const

/**
 * A WebGPU renderer apart from the world’s, with a GPU device of its own, like a studio’s or the one that renders moods into artworks made without AI.
 *
 * three keeps caches per renderer, so the gallery’s pipelines, its warmup and its streaming stay untouched, whatever it builds.
 * It draws only when it is asked to and does one thing at a time, see {@link queue}.
 */
export default abstract class DetachedRenderer {
  /** what the GPU’s device reported, for whoever draws to clear before and to read after */
  protected readonly errors: Array<string> = []
  protected readonly renderer: WebgpuRenderer
  private disposal?: Promise<void>
  private initialization?: Promise<void>
  private released = false
  /** settles once everything queued so far has finished */
  private tail: Promise<void> = Promise.resolve()

  constructor(options: WebgpuRendererOptions) {
    this.renderer = new WebgpuRenderer(options)
  }

  protected get device() {
    return (this.renderer.backend as typeof this.renderer.backend & {device: GPUDevice}).device
  }

  /** whether the renderer has been disposed and takes no more work */
  get disposed() {
    return this.released
  }

  /** the clock of the renderer’s shaders */
  protected get nodeFrame() {
    return (this.renderer as Internals)[nodesKey].nodeFrame
  }

  /** Releases the GPU device once whatever the renderer is doing has finished. It takes no more work from now on. */
  dispose() {
    if (!this.disposal) {
      this.released = true
      this.disposal = this.release()
    }
  }

  /** Like {@link dispose}, resolving once everything is released. */
  async disposeAsync() {
    this.dispose()
    await this.disposal
  }

  /** Requests the GPU device on the first call. three’s own animation loop stops, as the renderer draws only when it is asked to. */
  protected async init() {
    this.initialization ??= (async () => {
      await this.renderer.init()
      ;(this.renderer as Internals)[animationKey].stop()
      this.device.addEventListener('uncapturederror', event => this.errors.push(event.error.message))
    })()
    return this.initialization
  }

  /** Runs the job once every job queued before it has finished, as the renderer has one device and whatever it draws with. */
  protected async queue<Result>(job: () => Promise<Result>): Promise<Result> {
    const previous = this.tail
    const gate = Promise.withResolvers<void>()
    this.tail = gate.promise
    await previous
    try {
      return await job()
    } finally {
      gate.resolve()
    }
  }

  /** Frees what the renderer made of its own, before its device goes and after whatever it was doing has finished. */
  protected abstract releaseResources(): void

  /** Sets the time the renderer’s shaders read for the next frame, in seconds. */
  protected setTime(seconds: number) {
    const {nodeFrame} = this
    nodeFrame.frameId++
    nodeFrame.time = seconds
    nodeFrame.deltaTime = 1 / 60
  }

  private async release() {
    try {
      await this.tail
      this.releaseResources()
      await this.renderer.dispose()
    } catch (error) {
      console.error('Releasing a detached renderer failed.', error)
    }
  }
}
