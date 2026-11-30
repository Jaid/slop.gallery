import type {FrameSurface} from '../lib/materials/frameAttributes.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, Fn, If, mix, mx_noise_float, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {withOpening} from '../lib/frameBack.ts'
import {assembleFrame, corners, ornamentMember, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {footprintOf} from '../lib/materials/carving.ts'
import {fittedPeriod, frameSurface} from '../lib/materials/frameAttributes.ts'
import frameBackingMaterial from '../lib/materials/FrameBackingMaterial.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {turned} from '../lib/ornaments.ts'

type Float = Node<'float'>
const imageDepth = -0.06
const enamel = 1
const back = 2
const gold = hsl.integer(83, 75, 83)
const frieze = {
  from: 0.046,
  to: 0.102,
  z: -0.044,
}
const center = (frieze.from + frieze.to) / 2
const endCap = 0.031
const bezelFront = -0.033
const profile = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, -0.05)
  .arc(0.007, -0.05, 0.42, {steps: 6})
  .line(0.01, -0.051)
  .arc(0.032, -0.033, -0.23, {steps: 8})
  .arc(0.041, -0.033, 0.5, {steps: 7})
  .line(frieze.from, frieze.z)
  .line(frieze.to, frieze.z, {material: enamel})
  .line(0.105, -0.035, {material: 0})
  .arc(0.12, -0.035, 0.43, {steps: 8})
  .arc(0.141, -0.071, -0.23, {steps: 7})
  .line(0.141, frameBack)
  .line(-0.004, frameBack, {material: back})
/** A round seal in a raised gold bezel. Its skirt seats into both adjoining rails. */
function bezel(detail: number) {
  return turned([[0.0275, -0.046], [0.0275, -0.04], [0.0265, -0.035], [0.0248, bezelFront], [0.023, -0.0345], [0.0215, -0.0385], [0, -0.037]], 32 * detail)
}
/** The wires meet at a crossover just before the gold end cap. All the blue on the rail stops short of its raised corner seal. */
function braid(surface: FrameSurface, footprint: Float) {
  const period = fittedPeriod(surface.openingHalf, 0.166, center - endCap, true)
  // Project each cross-section across the miter to the centerline before measuring along the rail.
  const half = surface.openingHalf.add(center)
  const along = surface.along.mul(half).div(surface.halfLength)
  const q = along.div(period).add(0.25).toVar('enamelPhase')
  const y = surface.reach.sub(center)
  const wave = q.mul(Math.PI * 2)
  const arch = wave.cos().mul(0.0195)
  const slope = wave.sin().mul(0.0195 * Math.PI * 2).div(period)
  const lens = y.abs().sub(arch.abs()).div(slope.mul(slope).add(1).sqrt())
  const glass = insideBy(lens, footprint).mul(wave.cos().smoothstep(-0.3, 0.3).mul(0.62).add(0.38))
  const dx = q.mul(2).sub(q.mul(2).round()).abs().mul(period).mul(0.5)
  const lozenge = dx.mul(0.64).add(y.abs()).sub(0.0044)
  // The collar curves into the inlay at the crossing and leaves the blue shoulders uncut for a little longer.
  const collar = half.sub(along.abs()).sub(endCap).add(y.mul(y).mul(8))
  const wire = lens.abs().sub(0.00145).min(lozenge).min(collar)
  return vec2(wire, glass)
}
/** A four-petaled knot in the corner seal, with a round eye and a fine gold line inside the raised bezel. */
function seal(surface: FrameSurface, footprint: Float) {
  const p = surface.plane
  const r2 = p.dot(p)
  const radius = r2.sqrt()
  // |sin(2θ)| without an angle or a singularity at the center.
  const lobe = p.x.mul(p.y).abs().mul(2).div(r2.max(1e-8))
  const petal = radius.sub(lobe.pow(2).mul(0.007).add(0.0097))
  const veins = p.x.add(p.y).abs().min(p.x.sub(p.y).abs()).mul(Math.SQRT1_2).sub(0.00072).max(petal.add(0.00075)).max(float(0.0065).sub(radius))
  const rim = float(0.0216).sub(radius).min(radius.sub(0.0194).abs().sub(0.00065))
  const heart = radius.sub(0.0055).abs().sub(0.0009)
  const wire = petal.abs().sub(0.00105).min(veins).min(heart).min(rim)
  return vec2(wire, insideBy(petal, footprint))
}
/** A jewel-like gold moulding set with two shades of enamel and four raised bezel seals. */
export default class CloisonneFrame extends PortraitFrame {
  override readonly description = 'Burnished gold mouldings enclose a ribbon of cobalt and peacock enamel. Two gold wires cross around the enamel cells, and a four-petaled seal in a raised bezel caps every miter.'
  override readonly front = Math.max(profile.front, bezelFront)
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = gold
  override readonly title = 'Cloisonné gold'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    return assembleFrame([
      ...withOpening(sweepProfile(profile, halfWidth, halfHeight), back, halfWidth, halfHeight),
      [enamel, place(bezel(frameDetail(budget)), corners(halfWidth, halfHeight, center, 0))],
    ])
  }

  protected override createMaterials() {
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      color: gold,
      environmentIntensity: 1.12,
      grime: 0.19,
      metalness: 0.97,
      roughness: {
        burnished: 0.21,
        matte: 0.31,
      },
    }), new CloisonneMaterial, frameBackingMaterial()]
  }
}

/** The blue and green glass and the narrow ribbons of gold between its cells share one material. */
class CloisonneMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.86,
      specularIntensity: 0.66,
    })
    const surface = frameSurface()
    const footprint = footprintOf(surface).toVar('enamelFootprint')
    const pattern = Fn(() => {
      const result = vec2(0).toVar('cloisons')
      If(surface.member.lessThan(ornamentMember), () => {
        result.assign(braid(surface, footprint))
      }).Else(() => {
        result.assign(seal(surface, footprint))
      })
      return result
    })().toVar('enamelPattern')
    const distance = pattern.x
    const metal = insideBy(distance, footprint)
    const pool = distance.smoothstep(0, 0.003)
    const mottling = mx_noise_float(surface.position.mul(135)).mul(0.5).add(0.5).toVar('glassMottle')
    const glass = mix(vec3(0.009, 0.047, 0.19), vec3(0.012, 0.24, 0.195), pattern.y).mul(pool.mul(0.36).add(0.64)).mul(mottling.mul(0.17).add(0.92))
    this.colorNode = mix(glass, color(gold), metal)
    this.metalnessNode = metal
    this.roughnessNode = mix(mottling.mul(0.06).add(0.22), float(0.3), metal)
    const rim = distance.smoothstep(-0.001, 0.0025).oneMinus().mul(0.0006)
    this.normalNode = heightNormal(rim.add(mottling.mul(visibleDetail(footprint, 0.007)).mul(0.00012).mul(metal.oneMinus())))
  }
}
