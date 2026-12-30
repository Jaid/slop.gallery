import type {Node} from 'three/webgpu'

import {float, mix, uv, vec3} from 'three/tsl'

import {divisions} from '#src/lib/gallery/vesper/arcade.ts'
import VaultGlassMaterial from '#src/lib/materials/VaultGlassMaterial.ts'

/** The Lobby vault’s cast glass behind a colored filter: clear, but for a border of amber and mint, whose amber the outer run of each fan picks up at the springing. Fast draws the same decoration in its translucent surface tint. */
export default function fanlights(heavy: boolean) {
  const {x, y} = uv()
  const amber = vec3(1, 0.67, 0.26)
  const mint = vec3(0.32, 0.88, 0.78)
  const clear = vec3(1)
  const rim = x.sub(divisions / 2).abs().greaterThan(divisions / 2 - 1)
  const band = mix(amber, mint, y.floor().mod(3).equal(1).select(1, 0))
  const fan = y.lessThan(21).select(amber, y.greaterThan(22).select(mint, clear))
  const tint = y.greaterThan(19).select(fan, rim.select(band, clear))
  const glass = new VaultGlassMaterial({heavy})
  if (heavy) {
    // Heavy includes the view beyond the glass in the refracted color. Stop the volumetric air here too, rather than adding shafts all the way to the sky over the top of the glasswork.
    glass.depthWrite = true
    glass.emissiveNode = (glass.emissiveNode as Node<'vec3'>).mul(tint)
  } else {
    glass.colorNode = tint
    glass.opacityNode = float(0.2).add(tint.x.min(tint.y).min(tint.z).oneMinus().mul(0.48))
  }
  return glass
}
