import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mix, mx_noise_float, vec2, vec3} from 'three/tsl'

import {line} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

const grainPitch = 0.006
const tau = 2 * Math.PI

export default class MarquetryCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Compass marquetry: eight bookmatched leaves of figured maple meet at the heart of the image. Color stains the grain under a rubbed shellac polish.'
  override readonly strength = 0.76
  override readonly title = 'Compass marquetry'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'the growth rings fade by their local spacing, fine pores fade first, ebony stringing recedes to subpixel coverage',
      },
      {
        base: 'light',
        description: 'each slice reflects along its own grain; the eight directions meet along lines of ebony under a shellac polish',
      },
      {
        base: 'texture',
        description: 'RGB as transparent wood dye, the honey-colored maple showing most through the highlights',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, luminance, position}: CanvasSurface) {
    // Fold the plane into one octant: adjoining cuts are opened like a book, so their figure meets exactly along all eight joints.
    const p = position.abs()
    const horizontal = p.x.greaterThan(p.y)
    const leaf = vec2(p.x.max(p.y), p.x.min(p.y))
    const along = vec2(0.96, 0.28)
    const across = vec2(-0.28, 0.96)
    const u = leaf.dot(along)
    const v = leaf.dot(across)
    const wander = mx_noise_float(vec2(u.mul(4.2), v.mul(11)))
    const growth = v.add(wander.mul(0.027)).div(grainPitch)
    const resolved = growth.fwidth().smoothstep(0.14, 0.55).oneMinus()
    const ring = growth.mul(tau).cos().mul(0.5).add(0.5).pow(3).sub(0.3125).mul(resolved)
    const curl = u.mul(48).add(wander.mul(3)).sin().mul(fine(0.045))
    const pores = mx_noise_float(vec2(u.mul(160), v.mul(790))).mul(fine(0.0013))
    const tight = horizontal.select(1, -1).mul(position.x.mul(position.y).sign())
    const figure = ring.mul(-0.53).add(curl.mul(0.16)).add(pores.mul(0.15)).add(tight.mul(0.14)).add(1)
    const dyed = image.mul(vec3(0.92, 0.68, 0.36))
    const maple = vec3(0.89, 0.53, 0.23).mul(luminance.pow(0.84)).add(0.008)
    const joint = line(leaf.y.min(leaf.x.sub(leaf.y).mul(Math.SQRT1_2)), 0.0008)
    material.colorNode = mix(mix(dyed, maple, 0.55).mul(figure), vec3(0.035, 0.014, 0.006), joint)
    // Reverse the local grain transform to comb the reflection in the direction of these fibers. Alternating tight and loose sides of the veneer take the polish differently.
    const tangent = horizontal.select(along, along.yx).mul(position.sign())
    material.anisotropyNode = tangent.mul(0.68)
    material.roughnessNode = tight.mul(0.06).add(curl.mul(0.09)).add(0.4)
    material.specularIntensity = 0.52
    material.clearcoat = 0.2
    material.clearcoatRoughness = 0.26
  }
}
