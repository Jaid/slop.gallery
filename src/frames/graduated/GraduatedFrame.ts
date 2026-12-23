import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, inside, insideBy, line, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, ornamentMember, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {footprintOf} from '../lib/materials/carving.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import FramePaintMaterial from '../lib/materials/FramePaintMaterial.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {burnishedReflectionOutputs} from '../lib/materials/GiltMaterial.ts'
import {alphabet, figureOf, lettering} from '../lib/materials/lettering.ts'
import {relief, turned} from '../lib/ornaments.ts'
import {cornerMirrors} from '../lib/shells.ts'

const enamel = 0
const brass = 1
const imageDepth = -0.058
const face = -0.039
/** the rule between two rounded bars of enamel: its edges, how far the shortest lines run and where the figures stand */
const rule = {
  from: 0.0065,
  to: 0.0475,
  numbers: 0.0348,
}
/** half the height of a figure, in meters */
const cap = 0.0102
const profile = FrameProfile.from([-0.004, imageDepth], enamel)
  .line(-0.004, -0.0465)
  .arc(0.0045, -0.044, 0.38, {steps: 6})
  .line(0.0052, -0.0455)
  .line(rule.from, face, {material: brass})
  .line(rule.to, face)
  .line(0.0488, -0.0455)
  .line(0.0495, -0.0425, {material: enamel})
  .arc(0.0655, -0.0425, 0.42, {steps: 10})
  .line(0.067, -0.047)
  .line(0.074, -0.05)
  .arc(0.079, -0.057, 0.3, {steps: 4})
  .line(0.079, frameBack)
  .line(-0.004, frameBack)

/** An instrument maker’s rule. Nothing on it moves. */
export default class GraduatedFrame extends PortraitFrame {
  override readonly description = 'A rule from an instrument maker. The brass is divided on an engine in lines a tenth of a millimeter wide, and the figures are properly engraved. Both scales start in the upper left corner, and every number stands upright wherever you read it. Bottle green enamel, square brass corners, four screws, nothing that moves.'
  override readonly front = face + 0.0055
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'heavy'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(84, 62, 70)
  override readonly title = 'Engine-divided rule'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    const detail = frameDetail(budget, 3)
    const corners = cornerMirrors(x, y)
    // A square of brass covers each miter, the scales end against it.
    const plate = relief([[0.0062, 0.0062], [0.0476, 0.0062], [0.0476, 0.0476], [0.0062, 0.0476]], 0.0014, {
      bevel: 0.0007,
      bevelSegments: 1,
      kind: 1,
    }).translate(0, 0, face - 0.0004)
    const screw = turned([[0.0078, -0.002], [0.0078, 0.0016], [0.007, 0.0026], [0.0045, 0.0034], [0, 0.0037]], 18 * detail, {kind: 2})
    return assembleFrame([
      ...sweepProfile(profile, x, y),
      [brass, place(plate, corners)],
      [brass, place(screw, corners.map(({position: [px, py]}, i) => ({
        position: [px + Math.sign(px) * 0.0272, py + Math.sign(py) * 0.0272, face + 0.0014] as const,
        angle: 0.4 + i * 0.9,
      })))],
    ])
  }

  protected override createMaterials() {
    return [new FramePaintMaterial({
      color: hsl.integer(168, 74, 17),
      clearcoat: 0.75,
      grime: 0.3,
      roughness: 0.3,
    }), new Graduations]
  }
}
/** Brass with lines cut into it and filled with black wax. */
class Graduations extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 1.1,
    })
    const surface = frameSurface()
    const {member, openingHalf, plane, position: p, reach} = surface
    const pixel = footprintOf(surface).toVar('rulePixel')
    const kind = member.sub(ornamentMember)
    const isRule = member.lessThan(ornamentMember - 0.5)
    const isScrew = kind.greaterThan(1.5)
    const vertical = member.round().mod(2).greaterThan(0.5)
    // Both scales run from the upper left corner of the picture, to the right and down.
    const distance = vertical.select(openingHalf.sub(p.y), p.x.add(openingHalf)).toVar('ruleDistance')
    const within = distance.greaterThan(-0.0003).and(distance.lessThan(openingHalf.mul(2).add(0.0003)))
    const tick = (step: number, half: number, end: number) => {
      const m = distance.div(step)
      return line(m.sub(m.round()).mul(step), half).mul(inside(reach.sub(end)))
    }
    const fine = tick(0.001, 0.00014, 0.0142).mul(visibleDetail(pixel, 0.0011))
    const cut = fine.max(tick(0.005, 0.0002, 0.0172)).max(tick(0.01, 0.0003, 0.0205)).max(tick(0.05, 0.00044, 0.0245))
    // A number for every fifth centimeter, upright on all four sides.
    const five = distance.div(0.05).round().toVar('ruleFive')
    const value = five.mul(5)
    const hundreds = value.greaterThanEqual(100)
    const tens = value.greaterThanEqual(10)
    const digits = hundreds.select(float(3), tens.select(float(2), float(1)))
    // Set to one side of its line where the scale runs down, over it where the scale runs across.
    const at = vertical.select(vec2(p.x.abs().sub(p.x.abs().sub(reach)).sub(rule.numbers).mul(p.x.sign()), five.mul(0.05).sub(distance)), vec2(distance.sub(five.mul(0.05)), reach.sub(rule.numbers).mul(p.y.sign())))
    const q = at.div(cap).toVar('ruleAt')
    const pitch = 0.72
    const slot = q.x.div(pitch).add(digits.mul(0.5)).toVar('ruleSlot')
    const column = slot.floor()
    const power = digits.sub(1).sub(column)
    const digit = figureOf(value, power.max(0))
    const figures = alphabet('0123456789', {
      contrast: 0.45,
      weight: 0.082,
      serifs: false,
    })
    const inkPixel = pixel.div(cap)
    const glyph = figures.distance(digit.add(0.01).floor(), vec2(slot.fract().sub(0.5).mul(pitch), q.y), inkPixel)
    const set = column.greaterThan(-0.5).and(column.lessThan(digits.sub(0.5))).and(five.greaterThan(-0.5)).and(value.lessThan(openingHalf.mul(200).sub(1.2)))
    const number = set.select(insideBy(glyph, inkPixel), float(0)).mul(visibleDetail(pixel, 0.004))
    // Signed in the lower right half of the foot.
    const maker = lettering('SLOP GALLERY · MM', {
      contrast: 0.6,
      weight: 0.06,
      tracking: 0.2,
    })
    const signature = 0.0031
    const signed = member.sub(2).abs().lessThan(0.5)
    const spot = vec2(p.x.sub(openingHalf.mul(0.5)).add(0.0125), reach.negate().add(0.0312)).div(signature)
    const name = signed.select(insideBy(maker.distance(spot, pixel.div(signature)), pixel.div(signature)), float(0)).mul(visibleDetail(pixel, 0.0016))
    const lines = within.select(cut, float(0)).max(number).max(name).mul(isRule.select(float(1), float(0)))
    // A border line beside the bevels, and one in from the edge of the corner plates.
    const frame = isRule.select(line(reach.sub(0.0076), 0.00012).max(line(reach.sub(0.0464), 0.00012)), isScrew.select(float(0), line(plane.sub(0.0269).abs().x.max(plane.sub(0.0269).abs().y).sub(0.0186), 0.00014)))
    const slotted = isScrew.select(inside(plane.y.abs().sub(0.00085)), float(0))
    const ink = lines.max(frame.mul(0.8)).toVar('ruleInk')
    // Drawn brass, brushed along each piece; the screws are turned.
    const lengthwise = isRule.select(vertical.select(p.y, p.x), plane.x)
    const cross = isRule.select(reach, plane.y)
    const brushed = isScrew.select(mx_noise_float(vec3(plane.length().mul(2600), 1, 2)), mx_noise_float(vec3(lengthwise.mul(14), cross.mul(2100), member))).mul(visibleDetail(pixel, 0.0014))
    const cloud = mx_noise_float(p.mul(17)).mul(0.5).add(0.5)
    const metal = mix(color(hsl.integer(80, 66, 70)), color(hsl.integer(88, 70, 89)), cloud.mul(0.55).add(brushed.mul(0.22)).add(0.25).clamp())
    this.colorNode = mix(metal, color(0x14_10_0A), ink.max(slotted))
    this.metalnessNode = float(0.72).mul(ink.max(slotted).oneMinus())
    this.roughnessNode = mix(brushed.mul(0.05).add(0.36), float(0.62), ink)
    this.normalNode = heightNormal(brushed.mul(0.00001).sub(ink.mul(0.00012)).sub(slotted.mul(0.0014)))
    this.mrtNode = burnishedReflectionOutputs()
  }
}
