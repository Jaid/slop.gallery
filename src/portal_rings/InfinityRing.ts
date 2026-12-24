import type {Field} from './base/Halo.ts'
import type {Node} from 'three/webgpu'

import {abs, atan, cos, float, mix, sin, smoothstep, step, vec2, vec3} from 'three/tsl'

import Halo from './base/Halo.ts'
import {bell, repeat} from './lib/ringNodes.ts'

/** heptagons, three round each corner, which only fit in the hyperbolic plane */
const sides = 7
const spread = Math.sqrt(Math.cos(Math.PI / 3) ** 2 - Math.sin(Math.PI / sides) ** 2)
/** the mirror across a heptagon’s edge: a circle that meets the rim at right angles */
const middle = Math.cos(Math.PI / 3) / spread
const mirror = Math.sin(Math.PI / sides) / spread
const folds = 8

export default class InfinityRing extends Halo {
  readonly description = 'Tiles of light crowd toward the rim, ever smaller, infinitely many of them. The whole plane streams through itself, pouring out of one side of the circle and into the other.'
  readonly id = 'infinity'
  readonly title = 'Infinity'

  protected draw({p, r, rim, swirl, t}: Field) {
    // The Poincaré disk ends at the rim. What lies outside is its mirror image.
    const inside = step(r, 1)
    const square = r.mul(r).max(1e-4)
    const z0 = mix(p.div(square), p, inside)
    const course = t.mul(3.4).add(0.5)
    const eye = vec2(cos(course), sin(course)).mul(smoothstep(0, 0.6, t).mul(0.74))
    // Travel through the plane without changing any tile’s size in it.
    const from = z0.sub(eye)
    const under = vec2(eye.dot(z0).oneMinus(), eye.y.mul(z0.x).sub(eye.x.mul(z0.y)))
    const shrink = under.dot(under).max(1e-5)
    let z: Node<'vec2'> = vec2(from.dot(under), from.y.mul(under.x).sub(from.x.mul(under.y))).div(shrink)
    let scale: Node<'float'> = eye.dot(eye).oneMinus().div(shrink).mul(mix(square.reciprocal(), float(1), inside))
    let flips: Node<'float'> = float(0)
    const wedge = (point: Node<'vec2'>) => {
      const around = abs(repeat(atan(point.y, point.x), sides))
      return vec2(cos(around), sin(around)).mul(point.length())
    }
    for (let i = 0; i < folds; i++) {
      z = wedge(z)
      const off = z.sub(vec2(middle, 0))
      const near = off.dot(off).max(1e-5)
      const hit = step(near, mirror ** 2)
      const grow = mix(float(1), near.reciprocal().mul(mirror ** 2), hit)
      z = mix(z, off.mul(grow).add(vec2(middle, 0)), hit)
      scale = scale.mul(grow)
      flips = flips.add(hit)
    }
    z = wedge(z)
    /** a line as wide in every tile as the tile is big, dimming rather than flickering once it is thinner than a pixel */
    const etched = (distance: Node<'float'>, width: number) => {
      const shown = scale.mul(0.0024).add(width)
      return bell(distance, shown).mul(width).div(shown)
    }
    const edge = abs(z.sub(vec2(middle, 0)).length().sub(mirror))
    const star = etched(z.length().sub(0.13), 0.011).add(etched(z.y, 0.006).mul(0.55))
    const wave = sin(flips.mul(1.5).sub(t.mul(21))).mul(0.5).add(0.5)
    const dye = mix(swirl.mul(1.5), mix(vec3(0.42, 0.1, 2.3), vec3(2.4, 0.62, 0.1), step(3.5, flips)), flips.mul(0.5).fract().mul(2))
    const tile = dye.mul(smoothstep(0, 0.2, edge).mul(0.24).add(0.05)).mul(wave.mul(1.5).add(0.4))
    const lead = rim.mul(etched(edge, 0.016).mul(1.5).add(star.mul(0.75))).mul(wave.mul(0.8).add(0.65))
    const horizon = swirl.mul(bell(r.sub(1), 0.045).mul(0.55))
    return tile.add(lead).add(horizon).mul(smoothstep(0.46, 0.7, r)).mul(smoothstep(1.62, 1.18, r))
  }
}
