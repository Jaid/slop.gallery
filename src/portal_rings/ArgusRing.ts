import type {Gaze} from './base/Eye.ts'
import type {F, V3} from './lib/patterns.ts'

import {floor, hash, mix, mod, smoothstep, vec2, vec3} from 'three/tsl'

import Eye from './base/Eye.ts'
import {framed, lit, settling, tensed, woven} from './lib/iris.ts'
import {around, noise, shifted} from './lib/patterns.ts'
import {turn} from './lib/ringNodes.ts'

/** A net spun between points strewn over the ring, `count` of them round it, one for every whole `height`: how far the nearest is, the threads halfway between two and the knots where three meet. */
const net = (angle: F, height: F, count: number, salt: number) => {
  const at = vec2(angle.div(turn).add(2).mul(count), height.add(40))
  const cell = floor(at)
  const inside = at.sub(cell)
  let nearest: V3 = vec3(8)
  for (const x of [-1, 0, 1]) {
    for (const y of [-1, 0, 1]) {
      const id = mod(cell.x.add(x), count).add(cell.y.add(y).mul(count)).add(salt)
      const off = vec2(hash(id), hash(id.add(40_009))).mul(0.84).add(0.08).add(vec2(x, y)).sub(inside)
      const far = off.dot(off)
      nearest = vec3(nearest.x.min(far), nearest.x.max(nearest.y.min(far)), nearest.y.max(nearest.z.min(far))).toVar()
    }
  }
  const {x, y, z} = nearest.sqrt()
  return {
    inner: x,
    knot: smoothstep(0.24, 0, z.sub(x)),
    thread: smoothstep(0.13, 0, y.sub(x)).pow(2),
  }
}

export default class ArgusRing extends Eye {
  protected override readonly beyond = 1.1
  readonly description = 'Galaxies strung on a web of light round dark voids, the largest structure there is. The web pulls tight along the way outward until its voids are the crypts of an iris. What looked like the universe is one of the hundred eyes of the giant Argus, and it blinks.'
  readonly id = 'argus'
  readonly title = 'Argus'

  protected paint({across, age, angle, clock, rho, rim, swirl, t}: Gaze) {
    const settled = smoothstep(settling[0], settling[1], t)
    const loose = settled.oneMinus()
    const stir = noise(around(angle, 3, across.mul(1.6).sub(clock.mul(0.3))))
    // Straight threads between knots of light, drawn out along the way outward as they settle.
    const fibers = tensed(across, t)
    const web = (count: number, long: number, salt: number) => net(angle.add(stir.mul(0.1)), fibers.mul(mix(long, long * 3.1, loose)).add(clock.mul(0.18)), count, salt)
    const [wide, close] = [web(33, 1.15, 0), web(69, 2.1, 7000)]
    const {lean, patches, threads} = woven(angle, fibers, {
      drift: clock.mul(0.2),
      loose: loose.mul(0.5),
      seed: 31,
    })
    const edge = lean.mul(0.5).add(stir.mul(0.4)).mul(loose).add(1)
    const u = across.div(edge.max(0.3))
    const inside = smoothstep(mix(1.35, 1.02, settled), mix(0.5, 0.95, settled), u)
    const strands = wide.thread.mul(0.9).add(close.thread.mul(0.5)).mul(patches.mul(1.25).add(0.18)).add(threads.mul(mix(0.25, 0.85, settled)))
    const clumps = wide.knot.mul(1.4).add(close.knot.mul(0.5)).mul(mix(1.2, 0.6, settled))
    const violet = shifted(swirl, 0.6)
    const heat = strands.mul(0.72).add(clumps.mul(0.85)).mul(framed(u, settled))
    const body = smoothstep(0.985, 1.02, rho)
    const halo = violet.mul(strands.mul(0.16).add(wide.inner.pow(2).mul(0.05)))
    return {
      cover: inside.mul(mix(0.88, 0.97, smoothstep(0.75, 0.45, across).max(settled))).mul(body).mul(smoothstep(0, 0.06, age)),
      light: lit(heat, rim, mix(swirl, violet, loose.mul(0.45))).add(halo).mul(inside).mul(body),
    }
  }
}
