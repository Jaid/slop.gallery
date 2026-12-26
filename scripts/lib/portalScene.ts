import type {MomentRings} from '#src/lib/gallery/fusion/portalRings.ts'
import type {portalPalette} from '#src/lib/gallery/fusion/PortalVisuals.ts'
import type {FusionTiming} from '#src/lib/gallery/fusion/timing.ts'
import type {PortalRing} from '#src/portal_rings/index.ts'
import type {Material, Object3D, Scene} from 'three/webgpu'

import {lerp} from 'math'
import {AdditiveBlending, CustomBlending, Mesh, MeshBasicNodeMaterial, OneFactor, OneMinusSrcAlphaFactor, SrcAlphaFactor, ZeroFactor} from 'three/webgpu'

import {portalEnvelope} from '#src/lib/gallery/fusion/envelope.ts'
import feel from '#src/lib/gallery/fusion/feel.ts'
import PortalCore from '#src/lib/gallery/fusion/PortalCore.ts'
import {portalFrame, portalRadius} from '#src/lib/gallery/fusion/portalFrame.ts'
import {noneRing} from '#src/portal_rings/index.ts'
import {ringMoments} from '#src/portal_rings/moments.ts'

export type PortalShot = {
  age: number
  life: number
  palette: typeof portalPalette
  portalOpacity: number
  scale: number
  size: number
  strength: number
}

/** A wall facing the camera, with enough room for the floor, wall and ceiling uniforms but no surfaces to draw. */
export const wall = portalFrame({
  position: [0, 1.8, 0],
  rotation: 0,
}, {
  floor: 0,
  ceiling: 3.6,
  room: 6,
  sides: [4, 4],
})

/** Add the same light as in the game but leave coverage to the disc. A glow or a particle can have full alpha across its entire quad even where it adds no light. */
export function addLight(material: Material) {
  material.blending = CustomBlending
  material.blendSrc = SrcAlphaFactor
  material.blendDst = OneFactor
  material.blendSrcAlpha = ZeroFactor
  material.blendDstAlpha = OneFactor
}

/** Cover the background as far as the light says it covers what is behind it, like a ring of matter. One that only adds light covers nothing. */
export function addMatter(material: Material) {
  material.blendSrcAlpha = OneFactor
  material.blendDstAlpha = OneMinusSrcAlphaFactor
}

/** Only compile the requested ring. With no room behind the portal, the lens would just paint a black circle. */
export function barePortal(palette: PortalShot['palette'], design: PortalRing = noneRing, withDisc = true) {
  const rings = Object.fromEntries(ringMoments.map(moment => [moment, design])) as MomentRings
  const portal = new PortalCore(rings)
  const {uniforms} = portal
  uniforms.core.value.set(palette.core)
  uniforms.swirl.value.set(palette.swirl)
  uniforms.rim.value.set(palette.rim)
  uniforms.lens.value = 0
  uniforms.energy.value = Number(withDisc)
  portal.setDisc(portalRadius)
  prepareLights(portal, withDisc)
  return portal
}

/** A trail can have both a strip and thousands of instanced marks. Neither should obscure the background. The portal’s glow and the grains of its rings tell how much they cover themselves. */
export function prepareLights(group: Object3D, withDisc = true) {
  for (const mesh of group.children) {
    if (!(mesh instanceof Mesh && mesh.material instanceof MeshBasicNodeMaterial)) {
      continue
    }
    if (mesh.material.blending === AdditiveBlending) {
      addLight(mesh.material)
    } else if (mesh.material.blending === CustomBlending) {
      addMatter(mesh.material)
    } else {
      mesh.visible = withDisc
    }
  }
}

/** The bare portal on a seekable stretch of the real fusion clock, independent of how long the film plays. */
export function portalInterval(scene: Scene, input: PortalShot, timing: FusionTiming, {start, end}: {
  end: number
  start: number
}) {
  const portal = input.portalOpacity > 0 ? barePortal(input.palette) : undefined
  const envelopeAt = (elapsed: number) => portalEnvelope(elapsed, undefined, undefined, timing, 0)
  // PortalShow integrates the vortex’s spin from the start of the fusion. Sample it once at 60 Hz so seeking and changing the export frame rate preserve its phase.
  const phases = [0]
  if (portal) {
    scene.add(portal)
    for (let index = 1; index <= Math.ceil(end * 60); index++) {
      phases.push(phases[index - 1] + envelopeAt(index / 60).spin / 60)
    }
  }
  const advance = (seconds: number) => {
    const elapsed = lerp(start, end, seconds / input.life)
    const envelope = envelopeAt(elapsed)
    const radius = wall.radius * feel.size * envelope.size
    if (portal) {
      portal.setDisc(radius)
      const {uniforms} = portal
      uniforms.clock.value = elapsed
      uniforms.energy.value = envelope.energy
      uniforms.flare.value = envelope.flare ?? 0
      uniforms.flash.value = envelope.flash
      const index = Math.floor(elapsed * 60)
      uniforms.phase.value = phases[index] + envelope.spin * (elapsed - index / 60) + (envelope.whipped ?? 0)
    }
    return {
      elapsed,
      radius,
      charge: envelope.charge,
    }
  }
  return {
    advance,
    portal,
  }
}
