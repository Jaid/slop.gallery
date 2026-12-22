import type {Camera, ComputeNode, GPUTimer, RenderTarget, Scene} from 'three/webgpu'

import {InspectorBase} from 'three/webgpu'

export type RenderPassKind = 'fullscreen' | 'main' | 'offscreen' | 'shadow' | 'unknown'
export type RenderPassDescription = {
  kind: RenderPassKind
  name?: string
}
export type DescribeRenderPass = (scene: Scene, camera: Camera, target: RenderTarget | null) => RenderPassDescription | undefined
export type PassSample = {
  cpuMs?: number
  gpuMs?: number
  height?: number
  kind: RenderPassKind | 'compute'
  name?: string
  samples?: number
  start: number
  /** its GPU milliseconds without those of the passes it started, once they are read back, null without timestamps; only for passes under a {@link ThreeInspector.timer} */
  timing?: Promise<number | null>
  uid: string
  width?: number
}

/** Metadata only: never retains scenes, cameras, materials or render targets. */
export default class ThreeInspector extends InspectorBase {
  dropped = 0
  readonly passes: Array<PassSample> = []
  /** times each pass from now on; without it, no pass writes timestamps */
  timer?: GPUTimer
  private readonly active = new Map<string, PassSample>
  private timed?: {
    pass: PassSample
    timer: GPUTimer
  }

  constructor(private readonly now: () => number, private readonly describe?: DescribeRenderPass) {
    super()
  }

  override beginCompute(uid: string, _node: ComputeNode) {
    this.record({
      uid,
      kind: 'compute',
      start: this.now(),
    })
  }

  override beginRender(uid: string, scene: Scene, camera: Camera, target: RenderTarget | null) {
    const description = this.describe?.(scene, camera, target)
    let kind: RenderPassKind = target ? 'offscreen' : 'main'
    if ('isQuadMesh' in scene) {
      kind = 'fullscreen'
    }
    if (target?.depthTexture?.name === 'Shadow / Depth') {
      kind = 'shadow'
    }
    kind = description?.kind ?? kind
    this.record({
      uid,
      kind,
      name: description?.name?.slice(0, 80),
      width: target?.width,
      height: target?.height,
      samples: target?.samples,
      start: this.now(),
    })
  }

  override finishCompute(uid: string) {
    this.finishRender(uid)
  }

  override finishRender(uid: string) {
    const pass = this.active.get(uid)
    if (pass) {
      pass.cpuMs = Math.max(0, this.now() - pass.start)
      this.pauseTimer()
      this.active.delete(uid)
    }
    this.resumeTimer()
  }

  reset() {
    this.pauseTimer()
    this.passes.length = 0
    this.active.clear()
    this.dropped = 0
  }

  private pauseTimer() {
    if (!this.timed) {
      return
    }
    const {pass, timer} = this.timed
    this.timed = undefined
    const stretch = timer.end().then(result => result?.delta ?? null)
    pass.timing = pass.timing ? Promise.all([pass.timing, stretch]).then(([before, ms]) => (before === null || ms === null ? null : before + ms)) : stretch
  }

  private record(pass: PassSample) {
    this.pauseTimer()
    if (this.passes.length >= 128) {
      this.dropped++
      return
    }
    this.passes.push(pass)
    this.active.set(pass.uid, pass)
    this.resumeTimer()
  }

  /** Times the innermost pass, and it alone: a timer spans from the first pass drawn under it to the last, so running on through those a pass starts, it would take in the gaps in which the GPU waits for the next commands. */
  private resumeTimer() {
    const pass = this.active.values().toArray().at(-1)
    if (this.timer && pass && !this.timed) {
      this.timer.begin()
      this.timed = {
        pass,
        timer: this.timer,
      }
    }
  }
}
