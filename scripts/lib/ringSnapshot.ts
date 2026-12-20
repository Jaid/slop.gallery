import type {MomentRings} from '#src/lib/gallery/fusion/portalRings.ts'
import type {portalPalette} from '#src/lib/gallery/fusion/PortalVisuals.ts'
import type {PortalRingId} from '#src/portal_rings/index.ts'
import type {PassNode} from 'three/webgpu'

import {max, mix, pass, renderOutput, vec4} from 'three/tsl'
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
  portalOpacity: number
  radius: number
  ring: PortalRingId
  strength: number
}

/** The same two quads as in a fusion. No satellites, images, tethers or scene behind the lens. */
export function ringScene({age, palette, portalOpacity, radius, ring, strength}: RingFrame) {
  const withPortal = portalOpacity > 0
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
  uniforms.energy.value = Number(withPortal)
  uniforms.lens.value = 0
  uniforms.clock.value = age
  // An unlit ring must not mask the portal either, even as Iris blinks shut.
  uniforms.pulseMoment.value = strength === 0 ? 0 : 1
  uniforms.pulse.value = age
  uniforms.pulseLife.value = design.lifetime
  uniforms.pulseStrength.value = strength
  uniforms.shockwaveSpeed.value = speed
  uniforms.waveRadius.value = portalRadius
  uniforms.waveZoom.value = ring === 'none' || age >= design.lifetime ? 1 : zoom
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
  private readonly age: number
  private readonly layers: Array<{
    portal: PortalCore
    source: PassNode
  }> = []
  private readonly pipeline: RenderPipeline

  constructor(input: RingFrame & {size: number}) {
    super({alpha: true})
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

  async capture() {
    await this.init()
    this.setTime(this.age)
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
    for (const {portal, source} of this.layers) {
      source.dispose()
      portal.dispose()
    }
  }

  private layer(input: RingFrame) {
    const {camera, portal, scene} = ringScene(input)
    // One bilinear sample at each output pixel averages four samples in linear light.
    const source = pass(scene, camera).setResolutionScale(2)
    this.layers.push({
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
