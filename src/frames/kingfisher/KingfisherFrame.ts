import type {FrameSurface} from '../lib/materials/frameAttributes.ts'

import {atan, color, float, Fn, If, mix, smoothstep, vec2, vec4} from 'three/tsl'

import {visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, ornamentMember, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {footprintOf, repeatPhase} from '../lib/materials/carving.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {relief} from '../lib/ornaments.ts'

const imageDepth = -0.057
const frieze = {
  from: 0.033,
  to: 0.082,
  center: 0.0575,
  z: -0.041,
}
const badge = {
  radius: 0.034,
  kind: 1,
  base: -0.054,
  depth: 0.032,
  bevel: 0.002,
}
// Fit whole cells out to the nearer face of each plaque, leaving a narrow gilt border.
const runEnd = frieze.center - badge.radius * Math.cos(Math.PI / 8) - badge.bevel - 0.0015
const profile = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, -0.048)
  .arc(0.008, -0.048, 0.4, {steps: 14})
  .line(0.012, -0.051)
  .ogee(0.025, -0.027, {steps: 16})
  .line(0.03, -0.027)
  .line(0.03, -0.035)
  .line(frieze.from, frieze.z)
  .line(frieze.to, frieze.z)
  .line(0.085, -0.033)
  .arc(0.099, -0.033, 0.47, {steps: 16})
  .line(0.103, -0.039)
  .arc(0.119, -0.071, -0.2)
  .line(0.119, frameBack)
  .line(-0.004, frameBack)
/** Glass-filled cells on the sunken frieze and the faces of the corner plaques. The gaps between them are bare gold. */
function enamel(surface: FrameSurface) {
  return Fn(() => {
    const pixel = footprintOf(surface).toVar('enamelFootprint')
    const edge = pixel.mul(22).clamp(0.015, 0.16)
    const fine = visibleDetail(pixel, 0.004)
    const result = vec4(0).toVar('enamel')
    const ink = color('#031a24')
    const cobalt = color('#07317a')
    const azure = color('#038bac')
    const teal = color('#076655')
    const jade = color('#42bb88')
    If(surface.isOrnament.equal(0).and(surface.position.z.greaterThan(frieze.z - 0.0001)).and(surface.reach.greaterThan(frieze.from)).and(surface.reach.lessThan(frieze.to)), () => {
      const p = vec2(repeatPhase(surface, 0.067, runEnd).mul(2).sub(1), surface.reach.sub(frieze.center).div((frieze.to - frieze.from) / 2)).toVar('featherCell')
      const u = p.x.abs()
      const v = p.y.abs()
      // An eye with two curved feathers around it, picked out in slit gold wires.
      const feather = u.pow(1.55).mul(0.93).add(v.mul(0.99)).toVar('featherShape')
      const boundary = (at: number, width: number) => smoothstep(width, edge.add(width), feather.sub(at).abs())
      const pupil = u.mul(1.14).pow(2).add(v.mul(1.4).pow(2)).toVar('featherEye')
      const eyeColor = mix(ink, cobalt, pupil.mul(3).clamp(0, 1))
      const plume = mix(azure, jade, v.mul(1.1).clamp(0, 1))
      const vane = mix(teal, azure, u.oneMinus())
      const pigment = mix(mix(eyeColor, plume, feather.smoothstep(0.3, 0.37)), mix(vane, cobalt, feather.smoothstep(0.82, 0.9)), feather.smoothstep(0.56, 0.62))
      const outside = mix(cobalt, ink, v.mul(0.65).add(u.mul(0.22)))
      const glass = mix(pigment, outside, feather.smoothstep(0.82, 0.9)).mul(v.smoothstep(0.8, 1).mul(-0.35).add(1))
      const walls = boundary(0.33, 0.027).mul(boundary(0.59, 0.028)).mul(boundary(0.86, 0.031))
      const border = smoothstep(0.024, edge.add(0.024), v.oneMinus())
      // Each run ends behind a plaque. Fade thin wires to their coverage, not an aliased gold line.
      const betweenPlaques = surface.openingHalf.add(runEnd).sub(surface.along.abs()).smoothstep(0, 0.002)
      result.assign(vec4(glass, mix(float(0.87), walls, fine).mul(border).mul(betweenPlaques)))
    }).ElseIf(surface.member.equal(ornamentMember + badge.kind).and(surface.position.z.greaterThan(badge.base + badge.depth - 0.001)), () => {
      const p = surface.plane.div(badge.radius)
      const r = p.length().toVar('rosetteRadius')
      const rays = atan(p.y, p.x.add(1e-6)).mul(8).cos().mul(0.5).add(0.5)
      const petals = r.sub(rays.mul(0.22)).toVar('rosettePetals')
      const ring = r.sub(0.72).abs().smoothstep(0.018, edge.add(0.018))
      const inside = r.smoothstep(0.85, 0.8)
      const cut = petals.sub(0.41).abs().smoothstep(0.025, edge.add(0.025))
      const heart = r.sub(0.19).abs().smoothstep(0.025, edge.add(0.025))
      const flower = mix(mix(jade, teal, r), cobalt, petals.smoothstep(0.39, 0.46))
      const pigment = mix(mix(azure, flower, r.smoothstep(0.15, 0.21)), ink, r.smoothstep(0.72, 0.78))
      result.assign(vec4(pigment, mix(float(0.85), cut.mul(ring).mul(heart), fine).mul(inside)))
    })
    return result
  })()
}

export default class KingfisherFrame extends PortraitFrame {
  override readonly description = 'Stepped yellow gold rails enclose a cloisonné frieze of turquoise and cobalt feather eyes. The pattern stops at octagonal corner plaques set with eight-petaled enamel rosettes.'
  override readonly front = Math.max(profile.front, badge.base + badge.depth)
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = '#dfb660'
  override readonly title = 'Kingfisher cloisonné'

  override createGeometry(width: number, height: number) {
    const x = width / 2
    const y = height / 2
    const plaque = relief(Array.from({length: 8}, (_, index) => {
      const angle = (index + 0.5) / 8 * Math.PI * 2
      return [Math.cos(angle) * badge.radius, Math.sin(angle) * badge.radius] as const
    }), badge.depth - badge.bevel, {
      bevel: badge.bevel,
      kind: badge.kind,
    })
    return assembleFrame([
      ...sweepProfile(profile, x, y),
      [0, place(plaque, corners(x, y, frieze.center, badge.base))],
    ])
  }

  protected override createMaterials() {
    return [new GiltMaterial({
      leafColor: [0.94, 0.61, 0.24],
      burnishedReflections: true,
      crackle: false,
      grime: 0.32,
      roughness: {
        burnished: 0.13,
        matte: 0.33,
      },
      overlay: surface => {
        const glass = enamel(surface).toVar('cloisonneGlass')
        return {
          color: glass.rgb,
          height: glass.a.mul(-0.00042),
          ior: 1.75,
          mask: glass.a,
          roughness: 0.17,
        }
      },
    })]
  }
}
