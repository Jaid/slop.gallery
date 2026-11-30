import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {color, mix, mx_noise_float, vec2} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades} from '../lib/influence.ts'

/** A color woodblock print, its ink picking up the wandering grain of the block. */
export default class WoodblockCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Woodblock: color ink rubbed onto warm paper from a carved block, with the wandering grain and little gaps in the impression showing through.'
  override readonly strength = 0.75
  override readonly title = 'Woodblock'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `the finer grain and gaps fade out at ${fades(0.008, this.scale)}, leaving the broad impression; color separations soften where they crowd a pixel`,
      },
      {
        base: 'light',
        description: 'matte ink and the shallow grain of the paper',
      },
      {
        base: 'texture',
        description: 'RGB as softly stepped ink colors, interrupted by the grain and occasional warm paper flecks',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, position}: CanvasSurface) {
    // Two scales of wandering wood grain, rather than a periodic stripe. The gaps are sparse and restrained.
    const bend = mx_noise_float(position.mul(vec2(5, 3))).mul(1.5)
    const grain = mx_noise_float(vec2(position.x.mul(75).add(bend), position.y.mul(3.5))).mul(fine(0.013))
    const fibers = mx_noise_float(position.mul(vec2(112, 96))).mul(fine(0.008))
    const impression = mx_noise_float(position.mul(vec2(13, 7))).mul(0.045).add(grain.mul(0.045)).add(fibers.mul(0.045))
    const gaps = fibers.smoothstep(0.35, 0.75).mul(fine(0.008)).mul(0.05)
    // Broad, gently stepped color separations suggest hand-printed blocks without losing the picture’s detail.
    const ink = image.sqrt().mul(5)
    const separated = ink.floor().add(ink.fract().smoothstep(0.2, 0.8)).div(5).pow(2)
    const printed = mix(image, separated, ink.fwidth().smoothstep(0.15, 0.55).oneMinus().mul(0.85))
    material.colorNode = mix(printed.mul(impression.add(0.98)), color('#e4d0a6'), gaps)
    material.normalNode = heightNormal(grain.mul(0.00007).add(fibers.mul(0.00009)))
    material.roughness = 0.92
  }
}
