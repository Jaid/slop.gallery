import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_vec3, mx_noise_float, select, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {insideBy, visibleDetail} from '../filters.ts'
import {wallPlane} from './wallPlane.ts'

/** Height of a piece in meters at distance `d` from the middle of its joint. */
const profile = (d: Node<'float'>) => d.smoothstep(0.002, 0.013).mul(0.0027).add(d.smoothstep(0.003, 0.057).mul(0.0024))

/** Hand-cut zellige: eight-pointed lagoon stars, pale celadon crosses and small honey lozenges, bedded in sand-colored grout. */
export default class ZelligeMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'Lagoon zellige',
      roughness: 0.32,
    })
    const {p, pixel, normal} = wallPlane()
    const pitch = 0.32
    // A continuous wobble in the cut moves both sides of each joint together.
    const wobble = vec2(mx_noise_float(p.mul(14)), mx_noise_float(p.mul(18).add(5)))
    const grid = p.add(wobble.mul(0.0037)).div(pitch)
    const local = grid.fract().sub(0.5).mul(pitch)
    const q = local.abs()
    // Union of two equal squares, one turned 45°. Neighboring stars touch tip to tip; the space between four of them is one cross.
    const square = q.x.max(q.y)
    const diagonal = q.x.add(q.y).mul(Math.SQRT1_2)
    const star = square.min(diagonal).sub(pitch * Math.SQRT1_2 / 2)
    const lozenge = diagonal.sub(0.027)
    const edge = star.abs().min(lozenge.abs())
    const onStar = star.lessThan(0)
    const piece = select(onStar, grid.floor(), grid.add(0.5).floor().add(137))
    const fired = mx_cell_noise_vec3(piece)
    const ripples = mx_noise_float(p.mul(11.5))
    const tone = fired.x.mul(0.82).add(ripples.mul(0.14)).add(0.09).clamp(0, 1)
    const green = mix(color(hsl.integer(203, 74, 39)), color(hsl.integer(173, 56, 61)), tone)
    const ivory = mix(color(hsl.integer(146, 23, 68)), color(hsl.integer(97, 24, 81)), tone)
    const honey = mix(color(hsl.integer(54, 73, 47)), color(hsl.integer(80, 76, 73)), fired.z)
    const glaze = mix(mix(ivory, green, insideBy(star, pixel)), honey, insideBy(lozenge, pixel))
    // The molten glaze pools near the shoulder. Small nicks in the arris and pinholes let the fired clay show through.
    const pool = edge.smoothstep(0.0025, 0.013).oneMinus()
    const grit = mx_noise_float(p.mul(92)).mul(visibleDetail(pixel, 0.012))
    const bare = grit.smoothstep(0.27, 0.52).mul(pool).max(grit.smoothstep(0.52, 0.64).mul(fired.y))
    const tile = mix(glaze.mul(pool.mul(-0.17).add(1)), color(hsl.integer(64, 36, 58)), bare)
    // A 4 mm joint, filtered as a band so it doesn't widen in the distance.
    const joint = insideBy(edge.sub(0.002), pixel).sub(insideBy(edge.add(0.002), pixel))
    this.colorNode = mix(tile, color(hsl.integer(77, 21, 62)).mul(grit.mul(0.24).add(1)), joint)
    this.roughnessNode = mix(fired.y.mul(0.08).add(0.28).add(ripples.mul(0.05)).sub(pool.mul(0.045)).add(bare.mul(0.26)), float(0.93), joint)
    // Differentiate the pillowed profile across the joint, not between neighboring screen pixels: narrow oblique shoulders still catch a smooth glint.
    const axis = select(q.x.greaterThan(q.y), vec2(1, 0), vec2(0, 1))
    const diagonalAxis = vec2(Math.SQRT1_2)
    const starAxis = select(square.lessThan(diagonal), axis, diagonalAxis)
    const outward = select(star.abs().lessThan(lozenge.abs()), starAxis.mul(star.sign()), diagonalAxis.mul(lozenge.sign())).mul(local.sign())
    const step = pixel.mul(0.55).max(0.0005)
    const slope = profile(edge.add(step)).sub(profile(edge.sub(step).abs())).div(step.mul(2))
    const shoulder = edge.smoothstep(0.002, 0.013)
    const tilt = fired.yz.sub(0.5).mul(0.045).mul(shoulder)
    this.normalNode = normal(outward.mul(slope).add(tilt), ripples.mul(0.0016).mul(shoulder).sub(bare.mul(0.00055)).add(grit.mul(0.00022).mul(joint)))
  }
}
