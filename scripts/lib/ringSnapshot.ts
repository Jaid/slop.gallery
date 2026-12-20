import type {MomentRings} from '#src/lib/gallery/fusion/portalRings.ts'
import type {portalPalette} from '#src/lib/gallery/fusion/PortalVisuals.ts'
import type {PortalRingId, RingWay} from '#src/portal_rings/index.ts'
import type {PassNode} from 'three/webgpu'

import {max, mix, pass, renderOutput, vec4} from 'three/tsl'
import {ACESFilmicToneMapping, AdditiveBlending, CustomBlending, LinearMipmapLinearFilter, Material, Mesh, OneFactor, PerspectiveCamera, RenderPipeline, Scene, SrcAlphaFactor, ZeroFactor} from 'three/webgpu'

import PortalCore from '#src/lib/gallery/fusion/PortalCore.ts'
import {portalRadius} from '#src/lib/gallery/fusion/portalFrame.ts'
import DetachedRenderer from '#src/lib/rendering/studio/base/DetachedRenderer.ts'
import {ringChoices} from '#src/portal_rings/index.ts'
import {glowReach} from '#src/portal_rings/lib/ringNodes.ts'
import {ringMoments} from '#src/portal_rings/moments.ts'

export type RingFrame = {
  age: number
  life: number
  palette: typeof portalPalette
  portalOpacity: number
  ring: PortalRingId
  scale: number
  size: number
  strength: number
  way: RingWay
  /** widest glow in a film, so the camera never follows the changing radius */
  widest?: number
}

/** The same two quads as in a fusion. No satellites, images, tethers or scene behind the lens. */
export function ringScene({age, life, palette, portalOpacity, ring, strength, way, widest = 1}: RingFrame) {
  const withPortal = portalOpacity > 0
  const design = ringChoices.find(choice => choice.id === ring)!
  const rings = Object.fromEntries(ringMoments.map(moment => [moment, design])) as MomentRings
  const portal = new PortalCore(rings)
  const {uniforms} = portal
  uniforms.core.value.set(palette.core)
  uniforms.swirl.value.set(palette.swirl)
  uniforms.rim.value.set(palette.rim)
  uniforms.energy.value = Number(withPortal)
  uniforms.lens.value = 0
  uniforms.pulseLife.value = life
  uniforms.waveRadius.value = portalRadius
  const advance = (seconds: number) => {
    const {speed, zoom} = design.travel(seconds, way)
    uniforms.clock.value = seconds
    uniforms.pulse.value = seconds
    uniforms.shockwaveSpeed.value = speed
    // A shrinking elastic ring can overshoot the center. While it’s gone it must neither shine nor mask the portal.
    const power = zoom > 0 ? strength : 0
    uniforms.pulseMoment.value = power === 0 ? 0 : 1
    uniforms.pulseStrength.value = power
    uniforms.waveZoom.value = ring === 'none' || seconds >= life ? 1 : Math.max(0, zoom)
  }
  advance(age)
  portal.setDisc(portalRadius)
  // Add light just as in the game but leave the disc’s coverage in alpha. The glow’s own alpha is 1 across its entire square, even where it adds no light.
  for (const mesh of portal.children) {
    if (!(mesh instanceof Mesh && mesh.material instanceof Material)) {
      continue
    }
    if (mesh.material.blending !== AdditiveBlending) {
      mesh.visible = withPortal
      continue
    }
    mesh.material.blending = CustomBlending
    mesh.material.blendSrc = SrcAlphaFactor
    mesh.material.blendDst = OneFactor
    mesh.material.blendSrcAlpha = ZeroFactor
    mesh.material.blendDstAlpha = OneFactor
  }
  const scene = new Scene
  scene.add(portal)
  // At a 90° field of view, standing a half-width away fits the entire glow, including the ring’s ornaments.
  const span = portalRadius * glowReach * Math.max(1, widest, uniforms.waveZoom.value)
  const camera = new PerspectiveCamera(90, 1, 0.01, span * 2)
  camera.position.z = span
  return {
    advance,
    camera,
    portal,
    scene,
  }
}

export default class RingRenderer extends DetachedRenderer {
  private readonly age: number
  private context?: OffscreenCanvasRenderingContext2D
  private readonly layers: Array<{
    advance: (age: number) => void
    portal: PortalCore
    source: PassNode
  }> = []
  private readonly pipeline: RenderPipeline

  constructor(input: RingFrame) {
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
    // Fade between the two premultiplied images after tone mapping. Dimming the HDR light instead would keep the bright rim nearly opaque and change the colors where the ring crosses it.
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
    for (const {portal, source} of this.layers) {
      source.dispose()
      portal.dispose()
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
        throw new Error('Could not create a canvas to read the ring’s pixels.')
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
    return png.split(',')[1]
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

  private layer(input: RingFrame) {
    const {advance, camera, portal, scene} = ringScene(input)
    // At 2× one bilinear lookup averages all four samples in linear light. Beyond that, prefilter the glow before tone mapping so the lookup doesn’t skip texels.
    const source = pass(scene, camera, input.scale > 2 ? {
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
    } : undefined).setResolutionScale(input.scale)
    this.layers.push({
      advance,
      portal,
      source,
    })
    const light = source.getTextureNode()
    // Match the light seen over black. In the premultiplied canvas the brightest channel is the least alpha that can carry that color. Keep the dark vortex’s coverage too.
    const rgb = renderOutput(vec4(light.rgb, 1)).rgb
    const alpha = max(light.a, max(rgb.r, max(rgb.g, rgb.b)))
    return vec4(rgb, alpha)
  }
}
