import type {RingInputs} from './base/PortalRing.ts'
import type {Node} from 'three/webgpu'

import {atan, float, floor, fract, hash, max, mix, mod, smoothstep, sqrt, step, vec2, vec3} from 'three/tsl'

import PortalRing from './base/PortalRing.ts'
import {bell, circle, turn} from './lib/ringNodes.ts'

/** how many fingers its crown splashes up into, each in a column of its own */
const fingers = 22
/** which way the light comes from on the screen, from the upper left, and how far it looks for the slope of the liquid */
const lit = [-0.6, 0.8] as const
const looking = 0.012

/** A milk-drop crown splashes out of the rim: a glossy wall of liquid whose rim breaks into fingers, each throwing off a drop that flies on. */
export default class CrownRing extends PortalRing {
  readonly description = 'A crown splashes out of the rim like a drop falling into milk, seen from above: a glossy wall of liquid in the portal’s colors, lit from the upper left, whose rim breaks into fingers, each pinching off a bead that flies on and shrinks while the finger falls back, until the crown sinks back into the rim.'
  readonly id = 'crown'
  readonly lifetime = 1.2
  /** for its fingers’ tips */
  override readonly pace = 0.9
  override readonly reach = 1.1
  readonly title = 'Crown'

  glow(inputs: RingInputs) {
    const {age, angle, rho, rim, strength, swirl} = inputs
    // The next shockwave taking over, the crown sinks back toward the rim.
    const ending = this.ending(inputs)
    const out = this.travelled(inputs).mul(float(1).sub(ending.mul(0.5)))
    const wall = out.mul(0.42).add(1)
    /** how much liquid lies at a point on the screen, in radii from the portal’s middle: about 1 in the middle of its wall, fingers and beads, falling off to nothing round them */
    const heightAt = (point: Node<'vec2'>) => {
      const distance = point.length()
      const turned = atan(point.y, point.x)
      let height: Node<'float'> = bell(distance.sub(wall), out.mul(0.05).add(0.035))
      const spot = fract(turned.div(turn)).mul(fingers)
      const nearer = step(0.5, fract(spot)).mul(2).sub(1)
      for (const side of [0, 1]) {
        const column = floor(spot).add(nearer.mul(side))
        const seed = hash(mod(column.add(fingers), fingers).add(89))
        const roll = (trait: number) => fract(seed.mul(trait * 97.31).add(trait * 0.618))
        const off = spot.sub(column.add(0.5).add(roll(1).sub(0.5).mul(0.35))).mul(distance.mul(turn / fingers))
        const length = out.mul(roll(2).mul(0.28).add(0.3))
        // Each finger pinches off its bead at a moment of its own and falls back, while the bead flies on, shrinking.
        const pinch = roll(3).mul(0.2).add(0.38)
        const flown = age.sub(pinch).max(0)
        const finger = length.mul(float(1).sub(smoothstep(pinch, pinch.add(0.25), age).mul(0.7)))
        const along = distance.sub(wall)
        const thick = float(0.036).sub(along.div(length.max(0.02)).clamp(0, 1).mul(0.016))
        const rib = bell(sqrt(off.mul(off).add(along.sub(along.clamp(0, finger)).pow2())), thick)
        const beadAt = wall.add(length).add(flown.mul(roll(4).mul(0.6).add(0.9)))
        const beadSize = float(0.045).mul(float(1).sub(flown.mul(0.8)).max(0.1))
        const bead = bell(vec2(off, distance.sub(beadAt)).length(), beadSize).mul(1.1)
        height = max(height, max(rib, bead))
      }
      return height
    }
    const point = circle(angle, rho)
    const height = heightAt(point)
    // the slope down toward the light: lit where the liquid falls away toward it
    const toward = height.sub(heightAt(point.add(vec2(...lit).mul(looking))))
    const body = smoothstep(0.15, 0.6, height)
    const edge = bell(height.sub(0.3), 0.12)
    const shine = smoothstep(0.01, 0.12, toward)
    const liquid = mix(swirl, rim, 0.35)
    const light = liquid.mul(body.mul(0.9)).add(rim.mul(edge.mul(1.3))).add(vec3(1).mul(shine.mul(body).mul(3)))
    return light.mul(smoothstep(1, 1.04, rho)).mul(smoothstep(0, 0.04, age)).mul(this.left(inputs, 0.75)).mul(this.remains(ending)).mul(strength.div(2))
  }
}
