import type {DescribeRenderPass, PassSample} from './ThreeInspector.ts'
import type {TelemetryClient} from './types.ts'
import type {WebGPURenderer} from 'three/webgpu'
import type {Attributes, Span, TraceContext} from 'victoria-browser-client'

import {GPUTimer, InspectorBase} from 'three/webgpu'

import ThreeInspector from './ThreeInspector.ts'

export type ThreeDiagnosticsOptions = {
  describePass?: DescribeRenderPass
  gpuIntervalMs?: number
  hitchCooldownMs?: number
  hitchThresholdMs?: number
}
type LongFrame = PerformanceEntry & {
  blockingDuration: number
  renderStart: number
  scripts: ReadonlyArray<{
    duration: number
    forcedStyleAndLayoutDuration: number
    invokerType: string
    sourceFunctionName: string
    sourceURL: string
  }>
  styleAndLayoutStart: number
}
type PendingHitch = {
  end: number
  passes: Array<PassSample>
  span: Span
  start: number
  timer: ReturnType<typeof setTimeout>
}

/** Sparse exact-frame GPU samples and bounded forensic traces. No render-loop awaits. */
export default class ThreeDiagnostics {
  readonly gpuAvailable: boolean
  readonly inspector: ThreeInspector
  readonly longFramesAvailable = typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')
  private connected = false
  private generation = 0
  private readonly gpuIntervalMs: number
  private readonly hitchCooldownMs: number
  private readonly hitchThresholdMs: number
  private readonly lastHitch = [-Infinity, -Infinity, -Infinity]
  private readonly longFrames: Array<LongFrame> = []
  private nextGpu = 0
  private observer?: PerformanceObserver
  private readonly pending = new Set<PendingHitch>
  private readonly previousInspector: InspectorBase
  private resolving = false
  private sampled = false
  private readonly timer: GPUTimer

  constructor(private readonly telemetry: TelemetryClient, private readonly renderer: WebGPURenderer, options: ThreeDiagnosticsOptions = {}) {
    const {device} = renderer.backend as WebGPURenderer['backend'] & {device?: {features: {has: (name: string) => boolean}}}
    this.previousInspector = renderer.inspector
    this.gpuAvailable = device?.features.has('timestamp-query') === true
    this.inspector = new ThreeInspector(telemetry.now, options.describePass)
    this.timer = new GPUTimer(renderer)
    this.gpuIntervalMs = options.gpuIntervalMs ?? 1000
    this.hitchThresholdMs = options.hitchThresholdMs ?? 100
    this.hitchCooldownMs = options.hitchCooldownMs ?? 5000
    for (const value of [this.gpuIntervalMs, this.hitchThresholdMs, this.hitchCooldownMs]) {
      if (!Number.isFinite(value) || value <= 0) {
        throw new RangeError('Diagnostic intervals and thresholds must be positive.')
      }
    }
  }

  get inspectorAvailable() {
    return this.renderer.inspector === this.inspector
  }

  beginFrame() {
    this.inspector.reset()
    this.sampled = this.gpuAvailable && this.inspectorAvailable && !this.resolving && this.telemetry.now() >= this.nextGpu
    this.inspector.timer = this.sampled ? this.timer : undefined
  }

  connect() {
    this.connected = true
    // Never steal a user-installed inspector.
    if (this.previousInspector.constructor === InspectorBase) {
      this.renderer.inspector = this.inspector
    }
    if (this.longFramesAvailable) {
      this.observer = new PerformanceObserver(list => {
        this.longFrames.push(...list.getEntries() as Array<LongFrame>)
        this.longFrames.splice(0, Math.max(0, this.longFrames.length - 16))
      })
      this.observer.observe({type: 'long-animation-frame'})
    }
    return () => {
      this.reset()
      this.connected = false
      this.observer?.disconnect()
      if (this.inspectorAvailable) {
        this.renderer.inspector = this.previousInspector
      }
    }
  }

  endFrame(durationMs: number, attributes: Attributes, snapshot: () => Attributes, parent?: TraceContext) {
    const end = this.telemetry.now()
    let hitch: PendingHitch | undefined
    if (durationMs >= this.hitchThresholdMs) {
      const severity = [250, 1000].filter(threshold => durationMs >= threshold).length
      if (end - this.lastHitch[severity] >= this.hitchCooldownMs && this.pending.size < 4) {
        for (let level = 0; level <= severity; level++) {
          this.lastHitch[level] = end
        }
        const start = end - durationMs
        const span = this.telemetry.startSpan('three.frame.hitch', {
          attributes: {
            ...attributes,
            ...snapshot(),
            'frame.duration_ms': durationMs,
            'render.pass_details.dropped': this.inspector.dropped,
            'gpu.sampled': this.sampled,
          },
          parent,
          startTime: start,
        })
        hitch = {
          span,
          start,
          end,
          passes: [...this.inspector.passes],
          timer: setTimeout(() => this.finishHitch(hitch!), 500),
        }
        this.pending.add(hitch)
        this.nextGpu = 0
      }
      // An unexpected hitch cannot be timed retroactively. Sample its next frame.
    }
    if (this.sampled) {
      this.sampled = false
      this.nextGpu = hitch ? 0 : end + this.gpuIntervalMs
      this.resolving = true
      // eslint-disable-next-line typescript/no-floating-promises -- resolve catches diagnostic failures; rendering must never await a GPU readback.
      void this.resolve([...this.inspector.passes], {...attributes}, hitch, this.generation, this.inspector.dropped === 0, durationMs)
    }
  }

  reset() {
    this.generation++
    this.sampled = false
    this.nextGpu = 0
    this.inspector.timer = undefined
    for (const hitch of this.pending) {
      this.finishHitch(hitch)
    }
    this.longFrames.length = 0
    this.inspector.reset()
  }

  private finishHitch(hitch: PendingHitch) {
    if (!this.pending.delete(hitch)) {
      return
    }
    clearTimeout(hitch.timer)
    // The observer runs after presentation. Hold the hitch briefly without extending
    // its duration or waiting indefinitely for a GPU readback.
    for (const frame of this.longFrames) {
      const start = performance.timeOrigin + frame.startTime
      if (start >= hitch.end || start + frame.duration <= hitch.start) {
        continue
      }
      hitch.span.addEvent('browser.long_animation_frame', {
        duration_ms: frame.duration,
        blocking_duration_ms: frame.blockingDuration,
        render_start_ms: frame.renderStart,
        style_and_layout_start_ms: frame.styleAndLayoutStart,
      }, start)
      for (const script of frame.scripts.toSorted((a, b) => b.duration - a.duration).slice(0, 4)) {
        let source = ''
        try {
          const url = new URL(script.sourceURL)
          if (url.protocol === 'https:' || url.protocol === 'http:') {
            source = (url.origin + url.pathname).slice(0, 200)
          }
        } catch {}
        hitch.span.addEvent('browser.long_animation_frame.script', {
          duration_ms: script.duration,
          invoker_type: script.invokerType.slice(0, 80),
          'source.url': source,
          'source.function': script.sourceFunctionName.slice(0, 120),
          forced_style_and_layout_ms: script.forcedStyleAndLayoutDuration,
        }, start)
      }
    }
    // Most expensive contexts first: the Span event byte budget may truncate the tail.
    for (const pass of hitch.passes.toSorted((a, b) => (b.gpuMs ?? b.cpuMs ?? 0) - (a.gpuMs ?? a.cpuMs ?? 0))) {
      const attributes: Record<string, number | string> = {
        uid: pass.uid,
        kind: pass.kind,
      }
      if (pass.name) {
        attributes.name = pass.name
      }
      if (pass.cpuMs !== undefined) {
        attributes['cpu.inclusive_ms'] = pass.cpuMs
      }
      if (pass.gpuMs !== undefined) {
        attributes['gpu.duration_ms'] = pass.gpuMs
      }
      if (pass.width !== undefined) {
        attributes['target.width'] = pass.width
      }
      if (pass.height !== undefined) {
        attributes['target.height'] = pass.height
      }
      if (pass.samples !== undefined) {
        attributes['target.samples'] = pass.samples
      }
      hitch.span.addEvent(pass.kind === 'compute' ? 'three.compute.pass' : 'three.render.pass', attributes, pass.start)
    }
    hitch.span.end('ok', {}, hitch.end)
  }

  private report(type: 'compute' | 'render', passes: ReadonlyArray<PassSample>, attributes: Attributes, hitch: PendingHitch | undefined, frameDurationMs: number) {
    const total = passes.reduce((sum, pass) => sum + pass.gpuMs!, 0)
    if (frameDurationMs > 0) {
      this.telemetry.metric(`three.gpu.${type}.frame_duration`, frameDurationMs, {
        unit: 'ms',
        attributes,
      })
    }
    this.telemetry.metric(`three.gpu.${type}.duration`, total, {
      unit: 'ms',
      attributes,
    })
    this.telemetry.increment(`three.gpu.${type}.samples`, 1, {
      unit: '{frame}',
      attributes,
    })
    hitch?.span.addEvent('three.gpu.sample', {
      type,
      'gpu.duration_ms': total,
    }, hitch.end)
  }

  /** Reports the GPU time of each pass once all of them are read back. The passes belong to the hitch as well, whose span tells them their time if it still waits. */
  private async resolve(passes: ReadonlyArray<PassSample>, attributes: Attributes, hitch: PendingHitch | undefined, generation: number, complete: boolean, frameDurationMs: number) {
    try {
      const timings = await Promise.all(passes.map(pass => pass.timing))
      // A missing time is no sample rather than 0.
      if (!this.connected || generation !== this.generation || timings.some(ms => typeof ms !== 'number')) {
        return
      }
      for (const [index, pass] of passes.entries()) {
        pass.gpuMs = timings[index]!
      }
      if (!complete) {
        return
      }
      for (const type of ['render', 'compute'] as const) {
        const selected = passes.filter(pass => pass.kind === 'compute' === (type === 'compute'))
        if (selected.length) {
          this.report(type, selected, attributes, hitch, frameDurationMs)
        }
      }
    } catch (error) {
      if (this.connected && generation === this.generation) {
        this.telemetry.log('GPU timing resolution failed.', {
          level: 'warn',
          attributes: {'error.type': Error.isError(error) ? error.name : typeof error},
        })
      }
    } finally {
      this.resolving = false
    }
  }
}
