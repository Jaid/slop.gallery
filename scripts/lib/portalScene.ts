import type {MomentRings} from '#src/lib/gallery/fusion/portalRings.ts'
import type {portalPalette} from '#src/lib/gallery/fusion/PortalVisuals.ts'
import type {PortalRing} from '#src/portal_rings/index.ts'
import type {Material} from 'three/webgpu'

import {AdditiveBlending, CustomBlending, Mesh, MeshBasicNodeMaterial, OneFactor, SrcAlphaFactor, ZeroFactor} from 'three/webgpu'

import PortalCore from '#src/lib/gallery/fusion/PortalCore.ts'
import {portalRadius} from '#src/lib/gallery/fusion/portalFrame.ts'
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

/** Add the same light as in the game but leave coverage to the disc. A glow or a particle can have full alpha across its entire quad even where it adds no light. */
export function addLight(material: Material) {
  material.blending = CustomBlending
  material.blendSrc = SrcAlphaFactor
  material.blendDst = OneFactor
  material.blendSrcAlpha = ZeroFactor
  material.blendDstAlpha = OneFactor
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
  for (const mesh of portal.children) {
    if (!(mesh instanceof Mesh && mesh.material instanceof MeshBasicNodeMaterial)) {
      continue
    }
    if (mesh.material.blending === AdditiveBlending) {
      addLight(mesh.material)
    } else {
      mesh.visible = withDisc
    }
  }
  return portal
}
