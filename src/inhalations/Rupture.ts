import {cos, mix, sin, smoothstep, uv, varying, vec3} from 'three/tsl'
import {IcosahedronGeometry} from 'three/webgpu'

import {bell} from '#src/portal_rings/lib/ringNodes.ts'

import Inhalation, {roll} from './base/Inhalation.ts'

/** A glass sphere splits into hundreds of triangular facets. The pieces tumble apart, catch the light and fall back into the core. */
export default class Rupture extends Inhalation {
  constructor() {
    // Each face supplies the three corners of one shard. The fourth vertex of its quad folds onto the third.
    const shell = new IcosahedronGeometry(1, 3)
    const vertices = shell.getAttribute('position')
    super('rupture', vertices.count / 3)
    const corner = (name: string, n: number) => this.seeds(name, i => {
      const k = i * 3 + n
      return [vertices.getX(k), vertices.getY(k), vertices.getZ(k), roll(i, n)]
    })
    const a = corner('facetA', 0)
    const b = corner('facetB', 1)
    const c = corner('facetC', 2)
    shell.dispose()
    const {age, material, rim, tint} = this
    const base = a.xyz.add(b.xyz).add(c.xyz).div(3)
    const phase = a.w.mul(0.13)
    const split = smoothstep(phase.add(0.18), phase.add(0.54), age)
    const pull = smoothstep(phase.add(0.52), phase.add(0.86), age)
    const size = smoothstep(0, 0.18, age).mul(pull.oneMinus())
    const radius = b.w.mul(0.72).add(0.06).mul(split).add(0.76)
    const yaw = age.mul(1.58).add(pull.pow2().mul(3)).add(c.w.sub(0.5).mul(split))
    const tumble = c.w.sub(0.5).mul(11).mul(split.add(pull))
    const u = uv().x
    const v = uv().y
    const plane = mix(mix(a.xyz, b.xyz, u), c.xyz, v).sub(base)
    const tilted = vec3(plane.x, plane.y.mul(cos(tumble)).sub(plane.z.mul(sin(tumble))), plane.y.mul(sin(tumble)).add(plane.z.mul(cos(tumble))))
    const position = base.mul(radius).add(tilted.mul(0.746)).mul(size)
    material.positionNode = this.at(position.x.mul(cos(yaw)).add(position.z.mul(sin(yaw))), position.y, position.z.mul(cos(yaw)).sub(position.x.mul(sin(yaw))))
    const near = base.z.mul(cos(yaw)).sub(base.x.mul(sin(yaw)))
    const edge = u.min(u.oneMinus()).mul(v.oneMinus()).min(v)
    const light = cos(tumble.add(yaw).add(base.y.mul(2.1))).max(0).pow(23)
    const glass = mix(vec3(0.2, 0.04, 1.06), tint, b.w).mul(0.29).add(rim.mul(varying(light.mul(1.5))))
    const crack = bell(edge, 0.033).mul(1.67).add(bell(edge, 0.11).mul(0.21))
    material.colorNode = glass.add(rim.mul(crack)).mul(varying(near.mul(0.4).add(0.63).mul(smoothstep(0.97, 0.58, pull))))
  }
}
