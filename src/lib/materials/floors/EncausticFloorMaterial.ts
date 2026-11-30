import type {FloorOrigin} from './cutFloor.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, vec2} from 'three/tsl'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import PlanarMirrorMaterial from '../PlanarMirrorMaterial.ts'
import {leaf} from '../sdf.ts'
import {cutFloor, floorPixel, floorPoint, strip} from './cutFloor.ts'

/** Four pressed cement tiles make one bloom: bottle-green petals on cream, ochre buds and an oxblood eye. The pigments are cast flush, not painted in relief. */
export default class EncausticFloorMaterial extends PlanarMirrorMaterial {
  constructor(origin: FloorOrigin, reflections: boolean) {
    const side = 0.24
    const p = floorPoint(origin)
    const pixel = floorPixel()
    const tile = cutFloor(p, side, side)
    const joint = strip(tile.edge, 0.0016, pixel)
    super(null, {
      color: hsl.integer(0, 0, 100),
      roughness: 0.54,
      reflection: reflections ? {
        strength: 0.018,
        grazingStrength: 0.11,
        loss: 4,
        mask: joint.oneMinus(),
      } : undefined,
    })
    this.name = 'Encaustic rosettes'
    // Each quadrant is a separate pour. Tiny slips of the stencil show where the four tiles meet.
    const quadrant = p.div(side * 2).fract().sub(0.5).abs().mul(side * 2).add(vec2(tile.roll(1), tile.roll(2)).sub(0.5).mul(0.0028))
    const ink = mx_noise_float(p.mul(170)).mul(visibleDetail(pixel, 0.009))
    const fill = (distance: Node<'float'>) => insideBy(distance.add(ink.mul(0.00055)), pixel)
    const cream = color(hsl.integer(86, 38, 80))
    const teal = color(hsl.integer(188, 53, 38))
    const ochre = color(hsl.integer(70, 76, 65))
    const red = color(hsl.integer(32, 67, 39))
    // A pointed leaf along each diagonal. The inner almond is offset toward the tip, leaving a thicker heel.
    const petal = leaf(quadrant, [0.094, 0.094], 0.121, 0.055, Math.PI / 4)
    let pigment = mix(cream, teal, fill(petal))
    pigment = mix(pigment, ochre, fill(leaf(quadrant, [0.103, 0.103], 0.07, 0.016, Math.PI / 4)))
    // The four spandrels of neighboring blooms make a second, smaller flower in the negative space.
    const corner = vec2(side).sub(quadrant)
    const spade = vec2(corner.x.min(corner.y), corner.x.max(corner.y))
    const bud = leaf(spade, [0, 0.065], 0.072, 0.028, Math.PI / 2)
    pigment = mix(pigment, teal, fill(bud))
    pigment = mix(pigment, ochre, fill(corner.length().sub(0.024)))
    const eye = quadrant.length()
    pigment = mix(pigment, ochre, fill(eye.sub(0.033)))
    pigment = mix(pigment, red, fill(eye.sub(0.024)))
    const bloom = mx_noise_float(p.mul(6).add(tile.roll(3).mul(37)))
    const chalk = mx_noise_float(p.mul(65)).mul(visibleDetail(pixel, 0.02))
    const face = pigment.mul(bloom.mul(0.12).add(chalk.mul(0.08)).add(tile.roll(4).mul(0.08)).add(0.96))
    this.colorNode = mix(face, color(hsl.integer(74, 13, 49)).mul(ink.mul(0.21).add(1)), joint)
    this.roughnessNode = mix(float(0.58).add(chalk.mul(0.09)).add(bloom.mul(0.04)), float(0.91), joint)
    this.normalNode = heightNormal(tile.edge.smoothstep(0.001, 0.004).mul(0.0009).add(chalk.mul(0.00018)))
  }
}
