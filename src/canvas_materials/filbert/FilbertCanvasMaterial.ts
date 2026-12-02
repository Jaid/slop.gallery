import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mix, mx_noise_float, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import brushLoads from '../lib/brushLoads.ts'
import pigmentPatch from '../lib/pigmentPatch.ts'

/** Spacing of the brush dabs. The jitter plus the farthest a dab can reach is less than one spacing, so only the four surrounding seeds can paint here. */
const spacing = 0.036

export default class FilbertCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Broken color laid in with a filbert brush. Each rounded dab carries its own pickup of pigment; the bristles fan apart as the brush runs dry.'
  override readonly strength = 0.69
  override readonly title = 'Filbert study'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'individual bristle tracks fade into the broader dabs, then the underpainting',
      },
      {
        base: 'light',
        description: 'the thin brush marks catch a satin highlight over dry gesso',
      },
      {
        base: 'texture',
        description: 'each dab follows a color boundary and picks up its own patch of pigment; the original color shows through between the hairs',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    const {fine, position, image} = surface
    const hairDetail = fine(0.0028)
    const dabDetail = fine(0.022)
    const tooth = mx_noise_float(position.mul(225)).mul(fine(0.0044))
    // A little pale ground breaks through where there is only one thin coat.
    let paint = mix(image, pigmentPatch(surface, 0.007).rgb, 0.64).mul(0.93).add(vec3(0.009, 0.007, 0.0045).mul(tooth.mul(0.6).add(0.75)))
    let relief = tooth.mul(0.00018)
    for (const {point: p, seed, pigment, tone} of brushLoads(surface, spacing, this.scale)) {
      const length = seed.x.mul(0.23).add(0.53)
      const spread = p.x.clamp(-0.7, 0.7).mul(0.13).add(seed.y.mul(0.15)).add(0.18)
      const across = p.y.div(spread)
      const bowl = p.x.div(length).pow2().add(across.mul(across))
      const bundle = across.mul(seed.y.mul(4).add(5)).mul(Math.PI).add(seed.z.mul(9))
      const tracks = bundle.cos().mul(0.7).add(bundle.mul(1.59).add(seed.x.mul(8)).cos().mul(0.3)).mul(hairDetail)
      const dry = p.x.smoothstep(-0.27, 0.61)
      const contact = bowl.add(tracks.mul(dry).mul(0.14)).smoothstep(0.64, 1).oneMinus().mul(tracks.mul(0.4).sub(0.4).mul(dry).add(1)).mul(dabDetail)
      const contrast = tone.sub(surface.luminance.sqrt()).abs()
      const mask = contact.mul(contrast.smoothstep(0.09, 0.34).oneMinus())
      // A warm and a cool pickup on the same brush, still separate in the hairs. Keep their value close to the paint they came from.
      const split = tracks.mul(0.5).add(across.mul(0.65)).add(seed.z.sub(0.5)).clamp(-1, 1)
      const broken = pigment.mul(vec3(1).add(vec3(0.27, -0.035, -0.3).mul(split)))
      paint = mix(paint, broken.mul(tracks.mul(0.19).add(seed.z.mul(0.25)).add(0.86)), mask)
      relief = mix(relief, tracks.mul(0.00037).add(0.00077), mask)
    }
    material.colorNode = paint
    material.normalNode = heightNormal(relief)
    material.roughnessNode = relief.smoothstep(0, 0.001).mul(-0.23).add(0.77)
  }
}
