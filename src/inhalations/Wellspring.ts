import type {PortalFrame} from '#src/lib/gallery/fusion/portalFrame.ts'
import type {Node} from 'three/webgpu'

import {cos, float, fract, mix, positionGeometry, sin, smoothstep, step, uniform, uv, varying, vec2, vec3} from 'three/tsl'

import {bell, turn} from '#src/portal_rings/lib/ringNodes.ts'

import Inhalation, {roll} from './base/Inhalation.ts'

const springs = 8
/** spray drops around each jet */
const beads = 310
/** quads of one continuous ribbon of water per jet */
const slices = 128
/** per spring: its ripple on the floor, its spray, then its ribbon */
const count = 1 + beads + slices
const radial = (angle: Node<'float'>) => vec2(cos(angle), sin(angle))

/** Eight springs rise from ripples on the actual floor. Each twisting ribbon of water and its spray follow the same path into the ember. */
export default class Wellspring extends Inhalation {
  /** how far the floor lies below the portal’s middle */
  private readonly depth = uniform(1.8)

  constructor() {
    super('wellspring', springs * count)
    const {age, depth, material, normal, rim, tangent} = this
    const jet = this.seeds('well', index => {
      const i = Math.floor(index / count)
      return [(i + 0.21) * turn / springs, 0.79 + roll(i, 0) * 0.92, roll(i, 1) * 0.113, roll(i, 2)]
    })
    const bead = this.seeds('droplet', i => [i % count, roll(i, 11), roll(i, 12), roll(i, 13)])
    const pool = step(0.5, bead.x).oneMinus()
    const sheet = step(beads + 0.5, bead.x)
    const slice = bead.x.sub(beads + 0.5).sub(positionGeometry.y).div(slices)
    const since = age.sub(jet.z)
    const drape = mix(bead.x.div(beads), slice, sheet).mul(float(0.596).sub(jet.z))
    const rise = since.sub(drape).div(0.39).clamp(0, 1)
    const flow = rise.pow(1.18)
    const swirl = jet.x.add(flow.mul(1.72)).add(sin(rise.mul(7).sub(age.mul(5)).add(jet.x)).mul(rise).mul(0.29))
    const froth = bead.y.pow(4)
    const spray = radial(bead.z.mul(turn)).mul(froth.mul(0.28).add(0.033)).mul(sin(rise.mul(Math.PI)).mul(0.72).add(0.4))
    const curve = radial(swirl).mul(jet.y.mul(flow.pow2().oneMinus()))
    // A circle on the floor, squeezed toward the wall and moved out into the room.
    const footprint = (p: Node<'vec2'>) => tangent.mul(p.x).add(normal.mul(p.y.mul(0.59).add(0.17)))
    const source = footprint(radial(jet.x).mul(jet.y)).add(vec3(0, depth.negate(), 0))
    const height = flow.oneMinus().mul(depth.negate())
    const nozzle = footprint(curve.add(spray.mul(sheet.oneMinus()))).sub(normal.mul(flow.mul(0.17))).add(vec3(0, height, 0))
    const size = bead.w.pow(4).mul(0.108).add(0.055).mul(flow.mul(0.57).oneMinus())
    const quad = positionGeometry.xy.mul(vec2(1, froth.mul(0.66).add(1))).mul(size)
    const drop = nozzle.add(this.right.mul(quad.x).add(this.upward.mul(quad.y)))
    const water = source.add(tangent.mul(positionGeometry.x.mul(1.25))).add(normal.mul(positionGeometry.y.mul(1.25))).add(vec3(0, 0.016, 0))
    const ribbon = nozzle.add(this.right.mul(positionGeometry.x.mul(flow.mul(0.52).oneMinus()).mul(0.158)))
    material.positionNode = mix(mix(drop, ribbon, sheet), water, pool)
    const r = uv().sub(0.5).length().mul(2)
    const flash = bell(r, 0.134).mul(2.4).add(bell(r, 0.32).mul(0.48))
    const mist = bell(r, 0.55).mul(0.27)
    const ripple = fract(r.mul(3.65).sub(since.mul(3.3))).sub(0.5)
    const poolLight = bell(ripple, 0.062).add(bell(ripple, 0.24).mul(0.13)).mul(smoothstep(1, 0.43, r)).add(bell(r, 0.29))
    const shine = cos(jet.w.mul(18).add(rise.mul(16)).sub(age.mul(22))).mul(0.32).add(0.66)
    const intake = smoothstep(0, 0.1, rise).mul(smoothstep(1, 0.91, rise)).mul(shine).mul(froth.mul(0.93).add(0.32))
    const rings = smoothstep(-0.02, 0.12, since).mul(smoothstep(0.73, 0.49, age))
    const bright = this.ink(100, 58, 0.83)
    const drops = rim.mul(flash).add(bright.mul(mist)).mul(varying(intake))
    // Caustic veins wander across the ribbon as its crests race up toward the ember.
    const along = varying(rise)
    const crest = sin(along.mul(27).sub(age.mul(35)).add(jet.x))
    const v = uv().x.sub(0.5).mul(2).add(crest.mul(0.086))
    const veins = bell(v.sub(0.23), 0.07).add(bell(v.add(0.3).add(crest.mul(0.13)), 0.12).mul(0.47))
    const film = bright.mul(bell(v, 0.47).mul(0.66)).add(rim.mul(veins.mul(1.8)))
    const jetLight = smoothstep(0, 0.086, along).mul(smoothstep(1, 0.946, along)).mul(varying(shine))
    material.colorNode = mix(mix(drops, film.mul(jetLight), sheet), bright.mul(poolLight).mul(rings), pool)
  }

  override place(frame: PortalFrame) {
    super.place(frame)
    this.depth.value = frame.center[1] - frame.floor
  }
}
