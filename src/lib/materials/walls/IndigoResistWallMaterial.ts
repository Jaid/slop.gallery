import {color, mix, mx_noise_float, select, vec2} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {bandBy, localWallPlane, unit} from './localWallPlane.ts'

/** Indigo-dyed linen with an asanoha (hemp leaf) resist print. Fine lines show the undyed cloth; pigment diffuses a little into the weave. */
export default class IndigoResistWallMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      name: 'indigo-resist',
      roughness: 0.94,
      specularIntensity: 0.28,
      envMapIntensity: 0.55,
    })
    const {point, pixel, seed} = localWallPlane()
    const field = point.add(seed.mul(0.27)).toVar()
    const bleed = mx_noise_float(field.mul(43)).toVar()
    const y = point.y.add(bleed.mul(0.0018))
    const x = point.x.add(mx_noise_float(field.mul(21)).mul(0.0018))
    const side = 0.31
    const altitude = side * Math.sqrt(3) / 2
    // Reduce an equilateral triangle lattice to its upward triangle, then work in barycentric coordinates.
    const lattice = vec2(x.div(side).sub(y.div(2 * altitude)), y.div(altitude)).fract().toVar()
    const triangle = select(lattice.x.add(lattice.y).greaterThan(1), lattice.oneMinus(), lattice).toVar()
    const a = triangle.x.add(triangle.y).oneMinus()
    const low = a.min(triangle.x.min(triangle.y)).toVar()
    const high = a.max(triangle.x.max(triangle.y))
    const middle = low.add(high).oneMinus()
    // The nearest side is the lowest barycentric coordinate. The three spokes from the centroid to the vertices are where the two lowest coordinates agree.
    const edge = low.mul(altitude)
    const spoke = middle.sub(low).mul(side / 2)
    // Alternating threads rise over and dip under the cross thread. Slubs change both the relief and how much dye seeps in.
    const warp = point.x.mul(Math.PI / 0.0024).cos().toVar()
    const weft = point.y.mul(Math.PI / 0.0027).cos().toVar()
    const slub = mx_noise_float(field.mul(vec2(178, 55))).toVar()
    const thread = mix(warp.abs(), weft.abs(), warp.mul(weft).smoothstep(-0.48, 0.48)).pow2()
    const weave = thread.mul(slub.mul(0.36).add(1)).sub(0.5).mul(visibleDetail(pixel, 0.0032)).toVar()
    const fray = bleed.mul(0.0011).add(weave.mul(0.00058)).toVar()
    const softened = pixel.add(0.0017)
    const reserve = bandBy(edge, fray.negate().add(0.0023), softened).max(bandBy(spoke, fray.negate().add(0.0016), softened))
    const print = mix(0.09, reserve, visibleDetail(pixel, 0.04))
    const bath = unit(mx_noise_float(field.mul(vec2(0.93, 1.5)))).toVar()
    const dye = mix(color(0x1B_31_4D), color(0x4B_6D_85), bath)
    const linen = mix(color(0x91_A4_AF), color(0xBB_C4_BB), bath)
    this.colorNode = mix(dye, linen, print.mul(bath.mul(0.21).add(0.57))).mul(weave.mul(0.24).add(bleed.mul(0.1)).add(1))
    this.roughnessNode = bath.mul(0.06).add(0.91)
    this.normalNode = heightNormal(weave.mul(0.00023).add(bath.mul(0.00045)))
  }
}
