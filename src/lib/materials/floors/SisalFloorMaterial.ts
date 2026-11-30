import type {FloorOrigin} from './cutFloor.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {floorPixel, floorPoint, strip} from './cutFloor.ts'

/** Warp-end coordinate, folded back on itself every 24 ends. */
const fold = (u: Node<'float'>) => u.div(48).fract().sub(0.5).abs().mul(48)

/** A wall-to-wall flatweave in indigo, flax and madder. Up close the broken twill resolves into individual warp ends passing over two picks and under two. No varnish or mirror. */
export default class SisalFloorMaterial extends MeshStandardNodeMaterial {
  constructor(center: FloorOrigin, size: readonly [number, number]) {
    super({
      name: 'Indigo sisal twill',
      envMapIntensity: 0.1,
      roughness: 0.94,
    })
    const p = floorPoint(center)
    const pixel = floorPixel()
    const spacing = 0.006
    const yarn = p.div(spacing)
    const cell = yarn.floor()
    // Reverse the twill every 24 warp ends. The broad V bands follow that reversal, with the dyed weft stepped by whole picks, never printed across a thread.
    const course = fold(cell.x).sub(cell.y)
    const continuous = fold(yarn.x).sub(yarn.y)
    const fine = visibleDetail(pixel, spacing * 2)
    const stripe = mix(continuous, course, fine).div(44).add(0.5).fract().sub(0.5).abs().mul(44 * spacing)
    const indigo = color(hsl.integer(250, 47, 30))
    const flax = color(hsl.integer(82, 40, 68))
    const madder = color(hsl.integer(37, 58, 45))
    const dyed = insideBy(stripe.sub(0.039), pixel)
    const pin = strip(stripe.sub(0.056), 0.0035, pixel)
    let weft = mix(mix(flax, indigo, dyed), madder, pin)
    // A dark bound selvage with two narrow pick lines follows the actual room perimeter rather than repeating with the weave.
    const edges = vec2(size[0] / 2, size[1] / 2).sub(p.abs())
    const edge = edges.x.min(edges.y)
    const border = insideBy(edge.sub(0.31), pixel)
    const rules = strip(edge.sub(0.235), 0.008, pixel).max(strip(edge.sub(0.267), 0.004, pixel))
    weft = mix(weft, mix(indigo.mul(0.72), flax, rules), border)
    const warp = mix(color(hsl.integer(72, 40, 57)), indigo, border.mul(0.7))
    const over = course.add(0.5).div(4).fract().lessThan(0.5).select(float(1), float(0))
    const crown = yarn.fract().sub(0.5).mul(Math.PI).cos()
    const yarnTop = mix(crown.y, crown.x, over)
    // Three fine plies wind obliquely along the crown of each yarn, swapping direction with the upper thread.
    const twistUV = over.greaterThan(0.5).select(yarn, yarn.yx)
    const twist = twistUV.x.mul(3).add(twistUV.y.mul(1.3)).mul(2 * Math.PI).sin().mul(visibleDetail(pixel, spacing / 3))
    const lot = mx_noise_float(p.mul(vec2(0.7, 12)))
    const strand = mix(weft, warp, mix(float(0.36), over.mul(0.72), fine))
    this.colorNode = strand.mul(yarnTop.sub(0.64).mul(0.42).mul(fine).add(twist.mul(0.075)).add(lot.mul(0.13)).add(1))
    this.roughnessNode = float(0.94).sub(yarnTop.mul(fine).mul(0.1))
    this.normalNode = heightNormal(yarnTop.mul(fine).mul(0.0013).add(twist.mul(0.00016)))
  }
}
