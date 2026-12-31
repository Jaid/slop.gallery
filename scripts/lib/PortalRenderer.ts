import type {InhalationFrame} from './inhalationSnapshot.ts'
import type {RingFrame} from './ringSnapshot.ts'
import type {TrailFrame} from './trailSnapshot.ts'
import type {PassNode} from 'three/webgpu'

import {max, mix, pass, renderOutput, vec4} from 'three/tsl'
import {ACESFilmicToneMapping, LinearMipmapLinearFilter, RenderPipeline} from 'three/webgpu'

import DetachedRenderer from '#src/lib/rendering/studio/base/DetachedRenderer.ts'

import {inhalationScene} from './inhalationSnapshot.ts'
import {ringScene} from './ringSnapshot.ts'
import {trailScene} from './trailSnapshot.ts'

export {renderWhirl} from './trailAudio.ts'

export type PortalInput = InhalationFrame | RingFrame | TrailFrame

function sceneFor(input: PortalInput) {
  if ('ring' in input) {
    return ringScene(input)
  }
  return 'trail' in input ? trailScene(input) : inhalationScene(input)
}

export default class PortalRenderer extends DetachedRenderer {
  private readonly age: number
  private context?: OffscreenCanvasRenderingContext2D
  private readonly layers: Array<{
    advance: (age: number) => void
    dispose: () => void
    source: PassNode
  }> = []
  private readonly pipeline: RenderPipeline

  constructor(input: PortalInput) {
    // A 2160-pixel capture at 4× needs 8640 pixels, more than WebGPU grants by default.
    const side = Math.floor(input.size * input.scale)
    super({
      alpha: true,
      requiredLimits: side > 8192 ? {maxTextureDimension2D: side} : {},
    })
    this.age = input.age
    const {renderer} = this
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.setSize(input.size, input.size, false)
    // Fade between the two premultiplied images after tone mapping. Dimming the HDR light instead would keep the bright rim nearly opaque and change the colors where the effect crosses it.
    const {portalOpacity} = input
    const main = this.layer(input)
    const output = portalOpacity > 0 && portalOpacity < 1 ? mix(this.layer({
      ...input,
      portalOpacity: 0,
    }), main, portalOpacity) : main
    this.pipeline = new RenderPipeline(renderer, output)
    this.pipeline.outputColorTransform = false
  }

  protected releaseResources() {
    this.pipeline.dispose()
    for (const {dispose, source} of this.layers) {
      source.dispose()
      dispose()
    }
  }

  /** Copy the entire frame, including transparent pixels where the previous frame glowed. Canvas readback unpremultiplies the colors for the encoder. */
  async send(age: number) {
    await this.init()
    const canvas = this.renderer.domElement
    const {width, height} = canvas
    if (!this.context) {
      const readback = new OffscreenCanvas(width, height)
      const context = readback.getContext('2d', {willReadFrequently: true})
      if (!context) {
        throw new Error('Could not create a canvas to read the frame’s pixels.')
      }
      context.globalCompositeOperation = 'copy'
      this.context = context
    }
    this.draw(age)
    this.context.drawImage(canvas, 0, 0)
    const {data} = this.context.getImageData(0, 0, width, height)
    await this.check()
    const response = await fetch('/frame', {
      method: 'POST',
      body: data,
    })
    if (!response.ok) {
      throw new Error(`Could not write frame at ${age}s: ${await response.text()}`)
    }
  }

  async snapshot() {
    await this.init()
    this.draw(this.age)
    const png = this.renderer.domElement.toDataURL('image/png')
    await this.check()
    return png.split(',', 2)[1]
  }

  private async check() {
    await this.device.queue.onSubmittedWorkDone()
    if (this.errors.length) {
      throw new Error(this.errors.join('\n'))
    }
  }

  private draw(age: number) {
    this.setTime(age)
    for (const layer of this.layers) {
      layer.advance(age)
    }
    this.pipeline.render()
  }

  private layer(input: PortalInput) {
    const {advance, camera, dispose, scene} = sceneFor(input)
    // At 2× one bilinear lookup averages all four samples in linear light. Beyond that, prefilter the glow before tone mapping so the lookup doesn’t skip texels.
    const source = pass(scene, camera, input.scale > 2 ? {
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
    } : undefined).setResolutionScale(input.scale)
    this.layers.push({
      advance,
      dispose,
      source,
    })
    const light = source.getTextureNode()
    // Match the light seen over black. In the premultiplied canvas the brightest channel is the least alpha that can carry that color. Keep the dark vortex’s coverage too.
    const rgb = renderOutput(vec4(light.rgb, 1)).rgb
    const alpha = max(light.a, max(rgb.r, max(rgb.g, rgb.b)))
    return vec4(rgb, alpha)
  }
}
