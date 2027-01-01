import {atan, color, float, hash, mix, select, texture, vec2, vec3} from 'three/tsl'
import {ClampToEdgeWrapping} from 'three/webgpu'

import {defaultBaseboardHeight} from '#src/lib/gallery/architectureDimensions.ts'
import lobbyVault from '#src/lib/gallery/lobbyVault.ts'
import {daylight} from '#src/lib/rendering/daylight.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {insideBy, visibleDetail} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import grain from './grain.ts'
import {height, width} from './iris.ts'
import layout, {cornice, course, roseFrame} from './layout.ts'
import LobbyFinish from './LobbyFinish.ts'

/** An indoor water garden in opalescent glass. Each light has iris roots in the pool and a hanging drop from the skylight. */
export default class IrisMaterial extends LobbyFinish {
  constructor() {
    super('Iris', 0.41)
    const {p, pixel, width: span, wheel, edge, normal, lunette} = layout()
    const {cloud, flow, grit, slope} = grain(p)
    const cartoon = pixelField('iris', {
      width,
      height,
      wrapT: ClampToEdgeWrapping,
      blank: [22, 70, 98, 0],
      color: true,
      anisotropy: graphicsProfile.surfaceAnisotropy,
    })
    // Reset the spacing in the empty glass at picture height, so both ranks finish on whole blooms.
    const {phase, distance} = course(1.34, 0.068, 0.068)
    const down = float(cornice).sub(p.y).div(cornice - defaultBaseboardHeight)
    // Keep the roots behind the skirting and leave clear blue between the highest buds and the pendants for a frame and placard.
    const head = down.mul(1.6).min(0.5)
    const foot = down.sub(1).mul(1.96).add(0.91).max(0.5)
    const panel = vec2(phase.add(0.5), select(down.lessThan(0.5), head, foot))
    // In the lunette let one pendant hang outward from each spoke of the rose. Wrap the angular derivative across the cut of atan2.
    const radius = wheel.length().sub(roseFrame)
    const angle = atan(wheel.y, wheel.x).mul(lobbyVault.rose.spokes / (2 * Math.PI))
    const fan = vec2(angle.add(0.5), radius.mul(0.405).min(0.5))
    const drift = vec2(flow, cloud).mul(0.0014)
    const uv = select(lunette, fan, panel).add(drift)
    const dx = uv.dFdx()
    const dy = uv.dFdy()
    const stamp = texture(cartoon, uv).grad(vec2(dx.x.sub(dx.x.round()), dx.y), vec2(dy.x.sub(dy.x.round()), dy.y))
    const active = select(lunette, float(1), insideBy(distance.negate(), span.x).mul(float(p.y.lessThan(5.25))))
    const rebate = edge.sub(0.068)
    const face = insideBy(rebate.negate(), rebate.fwidth()).mul(active)
    const lead = stamp.a.mul(face)
    const stop = bandBy(distance, 0.012, span.x).mul(panel.y.sub(0.5).abs().smoothstep(0, 0.08)).mul(float(p.y.lessThan(5.25)))
    const rim = bandBy(rebate, 0.014, rebate.fwidth()).max(stop)
    const wire = rim.max(lead)
    // More selenium in some of the warm panes turns them coral. In the blue, long streaks where the glass was pulled.
    const batch = hash(phase.round().add(981)).sub(0.5)
    const petal = batch.mul(stamp.r.sub(stamp.b).smoothstep(0.03, 0.43)).mul(float(down.greaterThan(0.5)))
    const enamel = stamp.rgb.mul(vec3(0.25, 0.98, 1.37).mul(petal).add(1))
    const depth = mix(color(0x16_46_62), enamel, face)
    const thread = p.x.mul(22).add(cloud.mul(2.74)).add(flow.mul(1.25)).add(p.y.mul(1.52).sin()).cos()
    const wash = cloud.mul(0.63).add(flow.mul(0.32)).add(grit.mul(0.14)).add(thread.mul(0.034))
    const glass = depth.mul(wash.add(1)).mul(edge.smoothstep(0, 0.182).mul(0.46).add(0.54))
    const sun = daylight.dot(vec3(0.33, 0.5, 0.17)).smoothstep(0, 1.65)
    this.colorNode = mix(glass, color(0xFF_C5_64).mul(flow.mul(0.5).add(1)), wire)
    this.metalnessNode = wire.mul(0.64)
    this.emissiveNode = glass.mul(sun.mul(0.24).add(0.081)).mul(wire.oneMinus())
    this.roughnessNode = mix(float(0.29).add(flow.mul(0.12)).sub(depth.g.mul(0.106)), float(0.36), wire).add(grit.mul(0.09)).clamp(0.19, 0.57)
    const relief = lead.mul(0.0018).add(rim.mul(0.005)).mul(visibleDetail(pixel, 0.028))
    this.normalNode = normal(slope.mul(0.065).add(vec2(thread.mul(0.024), cloud.mul(0.056))), relief)
  }
}
