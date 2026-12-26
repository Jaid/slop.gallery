import type {PortalRingId, RingWay} from '#src/portal_rings/index.ts'
import type {PortalShot} from './portalScene.ts'

import {PerspectiveCamera, Scene} from 'three/webgpu'

import {portalRadius} from '#src/lib/gallery/fusion/portalFrame.ts'
import {ringChoices} from '#src/portal_rings/index.ts'
import {glowReach} from '#src/portal_rings/lib/ringNodes.ts'

import {barePortal} from './portalScene.ts'

export type RingFrame = PortalShot & {
  ring: PortalRingId
  way: RingWay
  /** widest glow in a film, so the camera never follows the changing radius */
  widest?: number
}

/** The same two quads as in a fusion, and the ring’s grains. No satellites, images, tethers or scene behind the lens. */
export function ringScene({age, life, palette, portalOpacity, ring, strength, way, widest = 1}: RingFrame) {
  const design = ringChoices.find(choice => choice.id === ring)!
  const portal = barePortal(palette, design, portalOpacity > 0)
  const {uniforms} = portal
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
    portal.showGrains()
  }
  advance(age)
  const scene = new Scene
  scene.add(portal)
  // At a 90° field of view, standing a half-width away fits the entire glow, including the ring’s ornaments.
  const span = portalRadius * glowReach * Math.max(1, widest, uniforms.waveZoom.value)
  const camera = new PerspectiveCamera(90, 1, 0.01, span * 2)
  camera.position.z = span
  return {
    advance,
    camera,
    dispose: () => portal.dispose(),
    portal,
    scene,
  }
}
