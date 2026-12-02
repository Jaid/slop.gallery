import {attribute, float, mix, positionGeometry, select, smoothstep, uv, vec2, vec3} from 'three/tsl'
import {Color, PlaneGeometry} from 'three/webgpu'

import foldedStar from '#src/lib/materials/foldedStar.ts'
import {coverage} from '#src/orbs/lib/fill.ts'

import {partyPoint, screenAxes} from '../lib/billboards.ts'
import EffectSprites, {instanceAttribute} from '../lib/EffectSprites.ts'
import {clearance, fading, flight, garland, release, ripple} from './garland.ts'

/** Folded foil stars fly out, make a Christmas tree and lift off its branches again. One instanced draw, including the double-sized star on top. */
export default class StarGarland extends EffectSprites {
  constructor() {
    const geometry = new PlaneGeometry
    instanceAttribute(geometry, 'starSeat', garland.map(({seat}) => seat))
    instanceAttribute(geometry, 'starArc', garland.map(({control}) => control))
    instanceAttribute(geometry, 'starLoose', garland.map(({loose}) => loose))
    instanceAttribute(geometry, 'starTiming', garland.map(({delay, radius, roll}) => [delay, radius, roll]))
    instanceAttribute(geometry, 'starTint', garland.map(({tint}) => {
      const color = new Color(tint)
      return color.toArray()
    }))
    super('party-star-tree', geometry, garland.length)
    const {clock, floor, normal, tangent} = this.uniforms
    const seat = attribute<'vec3'>('starSeat', 'vec3')
    const timing = attribute<'vec3'>('starTiming', 'vec3')
    const [delay, radius, roll] = [timing.x, timing.y, timing.z]
    const arrived = smoothstep(delay, delay.add(flight), clock)
    const lifting = smoothstep(release, release + fading, clock.sub(delay.mul(ripple)))
    const arc = attribute<'vec3'>('starArc', 'vec3')
    const loose = attribute<'vec3'>('starLoose', 'vec3')
    const path = arc.mul(arrived.mul(arrived.oneMinus()).mul(2)).add(seat.mul(arrived.pow2())).add(loose.sub(seat).mul(lifting))
    const lift = floor.add(clearance).max(0).mul(arrived)
    const center = partyPoint(tangent, normal, path.x, path.y.add(lift), path.z)
    const size = radius.mul(arrived).mul(lifting.oneMinus())
    const tumble = clock.mul(2.2).add(roll)
    const tilt = tumble.cos()
    const {right, up} = screenAxes(roll.add(arrived.oneMinus().mul(3)).add(tumble.sin().mul(0.13)).add(lifting.mul(1.7)))
    // The points sweep edge-on in flight and open their broad faces on the tree.
    const aspect = mix(tilt.abs().mul(0.86).add(0.14), tilt.mul(0.12).add(0.87), arrived.mul(lifting.oneMinus()))
    this.material.positionNode = center.add(right.mul(positionGeometry.x.mul(2.3).mul(aspect).mul(size))).add(up.mul(positionGeometry.y.mul(2.3).mul(size)))
    const point = uv().sub(0.5).mul(2.3)
    const star = foldedStar(point, 5, 0.43)
    const body = coverage(star.edge)
    const facet = star.facet.dot(vec2(tumble.cos(), 0.64)).mul(0.47).add(0.72)
    const flash = facet.smoothstep(0.97, 1.14)
    const tint = attribute<'vec3'>('starTint', 'vec3')
    this.material.colorNode = tint.mul(facet.add(flash.mul(1.5))).add(vec3(1, 0.87, 0.64).mul(flash.mul(0.29)))
    // Fade the halo inside the quad even at an acute tip, where distance to the edge’s line grows slowly.
    const halo = smoothstep(-0.09, 0, star.edge).mul(point.length().smoothstep(1, 1.14).oneMinus()).mul(0.19)
    this.material.opacityNode = body.max(halo).mul(select(clock.greaterThanEqual(delay), lifting.oneMinus(), float(0)))
  }
}
