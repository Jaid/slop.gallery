import type {Vec3} from 'math'
import type {Node} from 'three/webgpu'

import {vec3 as vector3} from 'math'
import {float, fract, mix, sin, smoothstep, step, uv, varying, vec3} from 'three/tsl'

import {roll} from '#src/lib/gallery/fusion/roll.ts'
import {bell} from '#src/portal_rings/lib/ringNodes.ts'

import Inhalation from './base/Inhalation.ts'
import {yawed} from './lib/turns.ts'

const steps = 3600
const scale = 0.0405
/** how many sparks chase each other along the trajectory at once */
const sparks = 34
let path: ReturnType<typeof trajectory> | undefined
/** The trajectory of Lorenz’s weather, which never settles and never repeats, in meters about the ember. */
function trajectory() {
  const flow = ([x, y, z]: Vec3): Vec3 => [10 * (y - x), x * (28 - z) - y, x * y - 8 / 3 * z]
  const go = (point: Vec3, slope: Vec3, time: number) => vector3.scaleAndAdd(vector3.create(), point, slope, time)
  const pace = 0.0085
  const points: Array<ReadonlyArray<number>> = []
  let point: Vec3 = [0.6, 0.5, 21]
  for (let index = -900; index <= steps; index++) {
    if (index >= 0) {
      const [x, y, z] = point
      points.push([x * scale, (z - 25) * scale, y * scale * 0.72])
    }
    const a = flow(point)
    const b = flow(go(point, a, pace / 2))
    const c = flow(go(point, b, pace / 2))
    const d = flow(go(point, c, pace))
    point = point.map((value, axis) => value + pace / 6 * (a[axis] + 2 * b[axis] + 2 * c[axis] + d[axis])) as Vec3
  }
  return points
}

/** Sparks race along the wings of a strange attractor, never on the same path twice. The wings wind up into their two eyes and the swelling ember swallows both. The last few rounds stay behind as a faint trace, until the smallest flutter tears it apart. */
export default class Attractor extends Inhalation {
  constructor() {
    super('attractor', steps)
    const {aftermath, coast, material, rim, story, swell, tint} = this
    path ??= trajectory()
    const points = path
    const from = this.seeds('orbitFrom', index => [points[index][0], points[index][1], points[index][2], index / steps])
    const to = this.seeds('orbitTo', index => [points[index + 1][0], points[index + 1][1], points[index + 1][2], roll(index, 3)])
    const order = from.w
    const wing = smoothstep(-0.12, 0.12, from.x)
    // The path is one long thread, which the ember reels in from its start. The wings wind up a little before and all the way on the way in.
    const stays = step(0.82, order)
    const pull = this.fallen(order.mul(0.7).add(0.3)).mul(stays.oneMinus())
    const wind = smoothstep(0.66, 1, story).mul(0.25).mul(stays.oneMinus()).add(pull.mul(0.6)).sub(coast.mul(stays).mul(0.12))
    const spin = story.mul(1.47).add(swell.mul(0.3)).add(coast.mul(0.5)).sub(0.75)
    const place = (point: Node<'vec3'>) => {
      // Each wing tightens around its own eye before both of them fall in.
      const eye = vec3(mix(float(-1), 1, step(0, point.x)).mul(8.485 * scale), 2 * scale, mix(float(-1), 1, step(0, point.x)).mul(8.485 * scale * 0.72))
      const {x, y, z} = yawed(mix(point, eye, wind), spin.add(pull.mul(2.6)))
      // Neighbors drift apart ever faster, as they do in any chaos.
      const astray = sin(point.zxy.mul(7.3).add(vec3(1, 4, 2)).add(order.mul(90))).add(sin(point.yzx.mul(17).add(order.mul(260)))).mul(aftermath.pow(2.2)).mul(stays).mul(0.13)
      return this.at(x.add(astray.x), y.add(astray.y), z.add(astray.z)).mul(pull.oneMinus())
    }
    const head = fract(order.mul(sparks).sub(story.mul(4.2)).sub(swell.mul(1.2)))
    const comet = head.oneMinus().mul(-9).exp()
    const drawn = smoothstep(order.mul(0.25), order.mul(0.25).add(0.08), story)
    material.positionNode = this.segment(place(from.xyz), place(to.xyz), comet.mul(0.024).add(0.02).mul(drawn))
    const d = uv().y.sub(0.5).mul(2)
    const ends = smoothstep(0, 0.08, uv().x).mul(smoothstep(1, 0.92, uv().x)).mul(0.4).add(0.6)
    const dye = mix(tint.mul(2.2), vec3(3, 0.95, 0.16), wing)
    // What stays has lost its sparks to the ember.
    const trace = this.gone(to.w, 0.5).oneMinus().mul(1.2)
    const spent = swell.mul(stays)
    const heat = varying(mix(comet.mul(3.4).add(wind.mul(0.34)).add(0.17), trace, spent).mul(drawn).mul(smoothstep(1, 0.8, pull)))
    const core = rim.mul(bell(d, 0.17)).mul(varying(mix(comet.mul(2.3), trace.mul(0.7), spent)))
    material.colorNode = dye.mul(bell(d, 0.27).add(bell(d, 0.6).mul(0.22))).mul(heat).add(core).mul(ends)
  }
}
