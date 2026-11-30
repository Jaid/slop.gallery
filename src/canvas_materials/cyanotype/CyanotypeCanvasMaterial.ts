import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mx_noise_float, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades} from '../lib/influence.ts'

const granule = 0.0025
const fiberWidth = 0.00085

/** An iron-salt contact print on paper. More developed pigment absorbs red first, then green, leaving Prussian blue. */
export default class CyanotypeCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Wet cyanotype: Prussian blue developed on fibrous paper, mottled by the wash, with bare ivory paper in the brightest highlights.'
  override readonly strength = 0.95
  override readonly title = 'Wet cyanotype'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `salt granules and paper fibers disappear into the wash; the granules fade at ${fades(granule, this.scale)}`,
      },
      {
        base: 'light',
        description: 'matte, uncoated paper with fine raised fibers',
      },
      {
        base: 'texture',
        description: 'luminance sets the dye density, from deep Prussian blue in the shadows to exposed paper in the highlights',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, luminance, position}: CanvasSurface) {
    const wash = mx_noise_float(position.mul(vec2(21, 36))).mul(0.15).add(mx_noise_float(position.mul(125)).mul(0.095))
    const salts = mx_noise_float(position.div(granule)).mul(fine(granule)).toVar('cyanotypeSalts')
    // The fibers shed dye where they stand proud. Two slants break up long parallel streaks.
    const fibersA = mx_noise_float(vec2(position.x.add(position.y.mul(0.29)).div(fiberWidth), position.y.mul(320)))
    const fibersB = mx_noise_float(vec2(position.y.sub(position.x.mul(0.41)).div(fiberWidth), position.x.mul(290)).add(7))
    const fibers = fibersA.max(fibersB.mul(0.8)).smoothstep(0.12, 0.65).mul(fine(fiberWidth)).toVar('cyanotypeFibers')
    const density = luminance.clamp().sqrt().oneMinus().pow(1.83)
      .mul(wash.add(salts.mul(0.16)).add(1)).mul(fibers.mul(-0.24).add(1))
    // Beer–Lambert absorption with a much longer extinction length for blue than red or green.
    const paper = vec3(0.94, 0.925, 0.85).mul(fibers.mul(0.065).add(salts.mul(0.065)).add(0.95))
    material.colorNode = paper.mul(vec3(-10.6, -4.55, -2.05).mul(density).exp2())
    material.normalNode = heightNormal(fibers.mul(0.000085).add(salts.mul(0.000095)).mul(this.scale))
    material.roughness = 0.94
    material.specularIntensity = 0.36
  }
}
