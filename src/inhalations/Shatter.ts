import {cos, mix, sin, smoothstep, step, uv, varying, vec3} from 'three/tsl'
import {IcosahedronGeometry} from 'three/webgpu'

import {roll} from '#src/lib/gallery/fusion/roll.ts'
import {bell} from '#src/portal_rings/lib/ringNodes.ts'

import Inhalation from './base/Inhalation.ts'

/** A glass sphere shatters into hundreds of triangular facets. The pieces tumble apart, catch the light and fall into the swelling ember. The splinters flung out the farthest stay behind, dark but for the edges, and glint one last time as they turn. */
export default class Shatter extends Inhalation {
  constructor() {
    // Each face supplies the three corners of one shard. The fourth vertex of its quad folds onto the third.
    const shell = new IcosahedronGeometry(1, 3)
    const vertices = shell.getAttribute('position')
    super('shatter', vertices.count / 3)
    const corner = (name: string, n: number) => this.seeds(name, i => {
      const k = i * 3 + n
      return [vertices.getX(k), vertices.getY(k), vertices.getZ(k), roll(i, n)]
    })
    const a = corner('facetA', 0)
    const b = corner('facetB', 1)
    const c = corner('facetC', 2)
    shell.dispose()
    const {aftermath, age, coast, material, rim, story, swell, tint} = this
    const base = a.xyz.add(b.xyz).add(c.xyz).div(3)
    const stays = step(0.84, b.w)
    const phase = a.w.mul(0.22)
    const split = smoothstep(phase.add(0.32), phase.add(0.84), story)
    const pull = this.fallen(a.w).mul(stays.oneMinus())
    const vanished = this.gone(c.w, 0.35).mul(stays)
    const size = smoothstep(0, 0.36, story).mul(pull.oneMinus())
    const radius = b.w.mul(0.72).add(0.06).mul(split).add(0.76).add(coast.mul(stays).mul(0.22))
    const yaw = age.mul(1.8).add(pull.mul(3)).add(c.w.sub(0.5).mul(split))
    const tumble = c.w.sub(0.5).mul(11).mul(split.add(pull).add(coast.mul(stays).mul(0.7)))
    const u = uv().x
    const v = uv().y
    const plane = mix(mix(a.xyz, b.xyz, u), c.xyz, v).sub(base)
    const tilted = vec3(plane.x, plane.y.mul(cos(tumble)).sub(plane.z.mul(sin(tumble))), plane.y.mul(sin(tumble)).add(plane.z.mul(cos(tumble))))
    const position = base.mul(radius).add(tilted.mul(vanished.mul(-0.5).add(0.746))).mul(size).sub(vec3(0, aftermath.pow2().mul(stays).mul(0.24), 0))
    material.positionNode = this.at(position.x.mul(cos(yaw)).add(position.z.mul(sin(yaw))), position.y, position.z.mul(cos(yaw)).sub(position.x.mul(sin(yaw))))
    const near = base.z.mul(cos(yaw)).sub(base.x.mul(sin(yaw)))
    const edge = u.min(u.oneMinus()).mul(v.oneMinus()).min(v)
    const light = cos(tumble.add(yaw).add(base.y.mul(2.1))).max(0).pow(23)
    const dulled = swell.mul(stays).mul(-0.7).add(1)
    const glass = mix(vec3(0.2, 0.04, 1.06), tint, b.w).mul(varying(dulled.mul(0.29))).add(rim.mul(varying(light.mul(stays.mul(1.2).add(1.5)))))
    const crack = bell(edge, 0.033).mul(1.67).add(bell(edge, 0.11).mul(0.21))
    material.colorNode = glass.add(rim.mul(crack.mul(varying(dulled)))).mul(varying(near.mul(0.4).add(0.63).mul(smoothstep(0.97, 0.58, pull)).mul(vanished.oneMinus())))
  }
}
