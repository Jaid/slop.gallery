import type {MomentRings} from '#src/lib/gallery/fusion/portalRings.ts'
import type {portalPalette} from '#src/lib/gallery/fusion/PortalVisuals.ts'
import type {PortalRingId} from '#src/portal_rings/index.ts'
import type {PassNode} from 'three/webgpu'

import {max, pass, renderOutput, vec4} from 'three/tsl'
import {ACESFilmicToneMapping, AdditiveBlending, CustomBlending, Material, Mesh, OneFactor, PerspectiveCamera, RenderPipeline, Scene, SrcAlphaFactor, ZeroFactor} from 'three/webgpu'

import PortalCore from '#src/lib/gallery/fusion/PortalCore.ts'
import {portalRadius} from '#src/lib/gallery/fusion/portalFrame.ts'
import DetachedRenderer from '#src/lib/rendering/studio/base/DetachedRenderer.ts'
import {ringChoices} from '#src/portal_rings/index.ts'
import {glowReach} from '#src/portal_rings/lib/ringNodes.ts'
import {ringMoments} from '#src/portal_rings/moments.ts'

export type RingFrame = {
  age: number
  palette: typeof portalPalette
  radius: number
  ring: PortalRingId
}

/** The same two quads as in a fusion. No satellites, images, tethers or scene behind the lens. */
export function ringScene({age, palette, radius, ring}: RingFrame) {
  const design = ringChoices.find(choice => choice.id === ring)!
  const rings = Object.fromEntries(ringMoments.map(moment => [moment, design])) as MomentRings
  const portal = new PortalCore(rings)
  // Hold the body at the requested radius while the design runs its own animation over its lifetime.
  const {speed, zoom} = design.travel(age, {
    ...design.ownWay(design.speedFor(design.lifetime)),
    start: radius,
    end: radius,
  })
  const {uniforms} = portal
  uniforms.core.value.set(palette.core)
  uniforms.swirl.value.set(palette.swirl)
  uniforms.rim.value.set(palette.rim)
  uniforms.energy.value = 1
  uniforms.lens.value = 0
  uniforms.clock.value = age
  uniforms.pulseMoment.value = 1
  uniforms.pulse.value = age
  uniforms.pulseLife.value = design.lifetime
  uniforms.pulseStrength.value = 1
  uniforms.shockwaveSpeed.value = speed
  uniforms.waveRadius.value = portalRadius
  uniforms.waveZoom.value = ring === 'none' || age >= design.lifetime ? 1 : zoom
  portal.setDisc(portalRadius)
  // Add light just as in the game but leave the disc’s coverage in alpha. The glow’s own alpha is 1 across its entire square, even where it adds no light.
  for (const mesh of portal.children) {
    if (!(mesh instanceof Mesh && mesh.material instanceof Material) || mesh.material.blending !== AdditiveBlending) {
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
  const span = portalRadius * glowReach * Math.max(1, uniforms.waveZoom.value)
  const camera = new PerspectiveCamera(90, 1, 0.01, span * 2)
  camera.position.z = span
  return {
    camera,
    portal,
    scene,
  }
}

export default async function render(input: RingFrame & {size: number}) {
  const renderer = new RingRenderer(input)
  try {
    return await renderer.capture()
  } finally {
    await renderer.disposeAsync()
  }
}

class RingRenderer extends DetachedRenderer {
  private readonly pipeline: RenderPipeline
  private readonly portal: PortalCore
  private readonly source: PassNode

  constructor(input: RingFrame & {size: number}) {
    super({alpha: true})
    const {renderer} = this
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.setSize(input.size, input.size, false)
    const {camera, portal, scene} = ringScene(input)
    this.portal = portal
    // One bilinear sample at each output pixel averages four samples in linear light.
    this.source = pass(scene, camera).setResolutionScale(2)
    const light = this.source.getTextureNode()
    // Match the light seen over black. In the premultiplied canvas the brightest channel is the least alpha that can carry that color. Keep the dark vortex’s coverage too.
    const rgb = renderOutput(vec4(light.rgb, 1)).rgb
    const alpha = max(light.a, max(rgb.r, max(rgb.g, rgb.b)))
    this.pipeline = new RenderPipeline(renderer, vec4(rgb, alpha))
    this.pipeline.outputColorTransform = false
  }

  async capture() {
    await this.init()
    this.setTime(this.portal.uniforms.clock.value)
    this.pipeline.render()
    const png = this.renderer.domElement.toDataURL('image/png')
    await this.device.queue.onSubmittedWorkDone()
    if (this.errors.length) {
      throw new Error(this.errors.join('\n'))
    }
    return png.split(',')[1]
  }

  protected releaseResources() {
    this.pipeline.dispose()
    this.source.dispose()
    this.portal.dispose()
  }
}
