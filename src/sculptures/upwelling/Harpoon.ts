import type CarvedMesh from '../lib/CarvedMesh.ts'
import type Whale from './Whale.ts'

import CarvedSegment from '../lib/CarvedSegment.ts'
import Path from '../lib/Path.ts'
import {circle, curve, samples, v} from '../lib/sections.ts'
import {track} from '../lib/track.ts'

const {abs, cos, floor, min, PI, sin} = Math

/** The iron that once struck her. Its shaft has broken off and her skin has healed around it, but she still drags the line along. */
export default class Harpoon extends CarvedSegment<CarvedMesh & {readonly mother: Whale}> {
  override apply() {
    const {carving, mother} = this.mesh
    const wound = {
      around: 16,
      at: 0.44,
    }
    const entry = mother.spot(wound.at, wound.around)
    const out = mother.outward(wound.at, wound.around, 1)
    const {tangent} = mother.path.at(wound.at)
    // It was thrown from behind.
    const axis = out.clone().multiplyScalar(0.97).addScaledVector(tangent, 0.2).normalize()
    const right = tangent.clone().cross(out).normalize()
    const up = axis.clone().cross(right)
    const at = (along: number, radius: number, turn: number) => entry.clone().addScaledVector(axis, along).addScaledVector(right, radius * cos(turn)).addScaledVector(up, radius * sin(turn))
    // the scar: a tight rolled rim with ridges that radiate from it like a star, longest toward the tail, where the iron has pulled for years
    const ridges = [1, 0.35, 0.7, 0.25, 0.85, 0.4, 0.6, 0.3, 0.8]
    mother.inlay(wound.at, wound.around, 1, 27, [[0.24, -0.004, 0], [0.18, 0.0005, 0.35], [0.125, 0.003, 0.8], [0.085, 0.008, 1], [0.064, 0.021, 0.6], [0.05, 0.029, 0.25], [0.036, 0.018, 0], [0.026, -0.02, 0], [0, -0.03, 0]], ([radius, raised, ridged], turn) => {
      const place = turn / (2 * PI) * 9
      const ridge = (0.5 + 0.5 * cos(place * 2 * PI)) ** 1.6 * ridges[Math.round(place) % 9]
      const pulled = 1 + 0.45 * ((1 + cos(turn)) / 2) ** 2 * min(1, radius / 0.12)
      return [radius * pulled * cos(turn) / mother.length, radius * sin(turn) / mother.length, (raised + 0.017 * ridged * ridge) / mother.length]
    })
    // the shank, its socket with a rolled rim, and the pole within
    const iron = [[-0.1, 0], [-0.09, 0.025], [0.24, 0.025], [0.28, 0.031], [0.33, 0.057], [0.48, 0.073], [0.488, 0.084], [0.513, 0.084], [0.521, 0.073], [0.523, 0]]
    carving.loft(fine => curve(iron, fine).map(([along, radius]) => circle(radius ? 12 * fine : 1, turn => at(along, radius, turn))), [4])
    // It broke aslant, in splinters of uneven length.
    const splinter = [0.1, 0.3, 0.42, 0.72, 0.8, 1, 0.68, 0.56, 0.2, 0.24]
    const pole = [[0.46, 0, 0], [0.47, 0.062, 0], [0.62, 0.061, 0], [0.74, 0.06, 0.1], [0.765, 0.052, 0.2], [0.73, 0.03, 0.1], [0.71, 0, 0]]
    carving.loft(fine => curve(pole, fine).map(([along, radius, torn]) => circle(radius ? 20 * fine : 1, turn => {
      const place = turn / (2 * PI) * 10
      const spike = (0.45 + 0.55 * (1 - abs(2 * (place - floor(place)) - 1))) * splinter[floor(place) % 10]
      return at(along + torn * spike, radius * (1 + 0.04 * cos(place * 2 * PI)), turn)
    })))
    // The line is knotted to the shank. She turns on her way up, so it swings out behind her in a wide bow before it whips around her tail, and its end leaps off her into the sea.
    const thick = 0.031
    // Up to where it lies on her, by their place on her body and their height above it. The barnacles beside it stay in view.
    const swing = [[0.466, 19, 0.17], [0.492, 18, 0.2], [0.522, 13, 0.29], [0.552, 12, 0.34], [0.58, 19, 0.31], [0.605, 35, 0.23], [0.628, 57, 0.14], [0.647, 79, 0.06]]
    const coil = track([[0, 0.66, 96], [0.25, 0.7, 180], [0.63, 0.735, 290], [1, 0.765, 355]])
    const leap = [[-0.19, 0.82, -0.66], [-0.4, 0.83, -0.78], [-0.55, 0.66, -0.94], [-0.54, 0.43, -1.09], [-0.42, 0.24, -1.17], [-0.28, 0.04, -1.2]]
    const points = [
      at(0.21, 0.035, -PI / 2),
      ...swing.map(([along, around, height]) => mother.spot(along, around, height)),
      ...samples(24, i => {
        const [along, around] = coil(i / 23)
        return mother.spot(along, around, thick * 0.85)
      }),
      ...leap.map(([x, y, z]) => v(x, y, z)),
    ]
    const line = new Path(points, points.map(() => right))
    const steps = Math.round(line.length / 0.044)
    carving.loft(finer => {
      const guide = right.clone()
      return samples(steps * finer + 1, i => {
        const {point, tangent: forward} = line.at(i / (steps * finer))
        if (i === 0 || i === steps * finer) {
          return [point]
        }
        // It isn’t twisted by the way it takes, only by its lay.
        guide.addScaledVector(forward, -guide.dot(forward)).normalize()
        const other = forward.clone().cross(guide)
        const lay = i / finer * PI / 3
        return circle(6 * finer, turn => {
          const radius = thick * (0.84 + 0.18 * abs(cos(turn * 1.5)) ** 0.8 * 1.6 - 0.12)
          return point.clone().addScaledVector(guide, radius * cos(turn + lay)).addScaledVector(other, radius * sin(turn + lay))
        })
      })
    }, samples(17, i => Math.round((i + 1) * steps / 18)), false, 120)
    // two turns of it around the shank
    carving.loft(finer => samples(20 * finer + 1, i => {
      const t = i / (20 * finer)
      const turn = t * 4 * PI
      const center = at(0.175 + 0.08 * t, 0.041, turn)
      return circle(t === 0 || t === 1 ? 1 : 6 * finer, around => center.clone().addScaledVector(axis, 0.023 * sin(around)).add(at(0, 0.023 * cos(around), turn).sub(entry)))
    }))
  }
}
