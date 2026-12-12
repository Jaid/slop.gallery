import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {abs, dot, exp, float, floor, fract, hash, max, mix, smoothstep, step, vec2, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle, coasted, turn} from './lib/ringNodes.ts'

/** how many points of light burst out round the ring in each of its layers, and how many layers there are */
const columns = 10
const layers = 2
/** how far the lens’s six blades turn its hexagon from upright on the screen, in radians */
const blades = 0.2
const root3 = Math.sqrt(3)
/** How far out from its middle a point is in a disc of light through the lens, as a share of its size: 1 on its edge, round with the corners of the lens’s six-bladed aperture, `offset` from its middle upright on the screen. */
const aperture = (offset: Node<'vec2'>) => {
  const folded = abs(vec2(offset.x.mul(Math.cos(blades)).add(offset.y.mul(Math.sin(blades))), offset.y.mul(Math.cos(blades)).sub(offset.x.mul(Math.sin(blades)))))
  const hexagon = max(dot(folded, vec2(0.5, root3 / 2)), folded.x).div(root3 / 2)
  return mix(offset.length(), hexagon, 0.4)
}
/** A disc of light through a real lens, `across` its size from its middle: brighter toward its edge, as a ring of light, and gone past it. */
const disc = (across: Node<'float'>) => smoothstep(1, 0.82, across).mul(smoothstep(0.55, 0.95, across).mul(0.3).add(0.7))

/** Points of light burst out of the rim and drift out of focus as they go, swelling into soft discs of bokeh shaped by a lens’s six blades, brighter at their edges and fringed with color, squeezed into cat’s eyes the further out they drift. */
export default class BokehRing extends PortalRing {
  readonly description = 'Points of light burst out of the rim and drift out of focus as they go, swelling into soft overlapping discs of bokeh in the rim’s and the swirl’s colors, hexagons rounded by a lens’s six blades, brighter at their edges and fringed red and blue, squeezed into cat’s eyes the further out they drift, until they pull back into focus and go out.'
  readonly id = 'bokeh'
  readonly lifetime = 1.3
  /** an average disc’s, each drifting out as fast and as far as its own */
  override readonly pace = 0.65
  override readonly reach = 0.75
  readonly title = 'Bokeh'

  glow(inputs: RingInputs) {
    const {age, angle, rho, rim, speed, strength, swirl} = inputs
    // The next shockwave taking over, they pull back into focus as points and go out.
    const ending = this.ending(inputs)
    const point = circle(angle, rho)
    const round = fract(angle.div(turn)).mul(columns)
    // Each disc keeps to its column round the ring and never grows past its neighbors’, so only its own and the nearer neighbor’s can shine here.
    const nearer = step(0.5, fract(round)).mul(2).sub(1)
    let light: Node<'vec3'> = vec3(0)
    for (const side of [0, 1]) {
      const column = floor(round).add(nearer.mul(side))
      const id = floor(fract(column.add(columns).div(columns)).mul(columns).add(0.5))
      for (let layer = 0; layer < layers; layer++) {
        // One roll of its own, which every trait of it spreads differently.
        const seed = hash(id.add(layer * columns))
        const roll = (salt: number) => fract(seed.mul(salt * 97.31).add(salt * 0.618))
        // It bursts out of the rim as a point of light and drifts out as fast and as far as its own.
        const out = coasted(age, speed.mul(roll(1).mul(0.5).add(0.4)), roll(2).mul(0.55).add(0.3 + layer * 0.3)).add(1)
        const middle = circle(column.add(roll(3).mul(0.6).add(0.2)).div(columns).mul(turn), out)
        const offset = point.sub(middle)
        // It blurs into a disc as it drifts out of focus.
        const blur = float(1).sub(exp(age.mul(roll(4).mul(-2).sub(2.5)))).mul(float(1).sub(ending.mul(0.92)))
        const size = blur.mul(roll(5).mul(0.2).add(0.18)).add(0.008)
        // The further out it drifts, the more the lens’s barrel cuts it into a cat’s eye, from its outer side.
        const cut = offset.add(middle.div(out).mul(size.mul(out.sub(1).mul(0.45)))).length().div(size)
        const across = max(aperture(offset).div(size), cut)
        // Red spreads a little wider than blue.
        const fringed = vec3(disc(across.mul(0.975)), disc(across), disc(across.mul(1.025)))
        // As bright as a point of light, its light spread over its disc, and white-hot while it is still in focus.
        const shine = float(1).div(size.mul(4).add(1))
        const color = mix(mix(rim, swirl, step(0.5, roll(6))), vec3(1), roll(7).mul(0.2))
        const sharp = float(1).sub(blur)
        const focused = bell(offset.length(), 0.012).mul(sharp.mul(sharp).mul(sharp).mul(sharp)).mul(3.5)
        light = light.add(color.mul(fringed).mul(shine.mul(1.35))).add(mix(color, vec3(1), 0.6).mul(focused))
      }
    }
    return light.mul(smoothstep(0, 0.03, age)).mul(this.left(inputs, 0.6)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
