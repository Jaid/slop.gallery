import hsl from 'okhsl'
import {float, smoothstep, vec3} from 'three/tsl'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, middles, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {band, beadAndReel, legible, repeatPhase} from '../lib/materials/carving.ts'
import FramePaintMaterial from '../lib/materials/FramePaintMaterial.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {fitRepeats, triangles} from '../lib/ornaments.ts'
import {basePateraTriangles, baseSwagTriangles, patera, swag} from './appliques.ts'

const imageDepth = -0.054
const gilt = 0
const white = 1
const jasper = 2
/** the Wedgwood blue frieze, and where its swags hang */
const frieze = {
  from: 0.034,
  to: 0.084,
  z: -0.044,
}
/** a gilt bead at the sight edge, white dentils, a gilt cyma stepping down to a flat frieze of jasper blue, a white bead and a white cove to the wall */
const profile = FrameProfile.from([-0.005, imageDepth], gilt)
  .line(-0.005, -0.044)
  .arc(0.006, -0.044, 0.5)
  .line(0.008, -0.04, {material: white})
  .line(0.026, -0.038)
  .ogee(0.034, frieze.z, {
    reverse: true,
    steps: 8,
    material: gilt,
  })
  .line(frieze.to, frieze.z, {material: jasper})
  .line(0.086, -0.04, {material: white})
  .arc(0.096, -0.04, 0.5)
  .arc(0.108, -0.066, -0.22, {steps: 6})
  .line(0.108, frameBack)
  .line(-0.005, frameBack)
const middle = (frieze.from + frieze.to) / 2

/** The Banquet’s: a neoclassical Adam frame, white mouldings and dentils round a frieze of Wedgwood blue hung with white husk swags, a fluted patera on every corner and middle. */
export default class AdamFrame extends PortraitFrame {
  override readonly description = 'A neoclassical frame in the manner of Robert Adam: white dentils and a gilt cyma round a frieze of Wedgwood jasper blue hung with swags of white husks, a white fluted patera on every corner and in the middle of every member, between gilt and white beads.'
  override readonly front = profile.front
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(247, 22, 71)
  override readonly title = 'Adam jasperware'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    const moulding = sweepProfile(profile, halfWidth, halfHeight)
    const rosette = patera(detail)
    const centers = middles(halfWidth, halfHeight, middle, frieze.z, {scale: [1.25, 0.85, 1]})
    const ends = corners(halfWidth, halfHeight, middle, frieze.z)
    // Leave clearance around the paterae and fit whole garlands into the intervals between them.
    const inset = 0.031
    const interval = (half: number) => half + middle - 0.024 - inset
    const fixed = moulding.values().reduce((sum, part) => sum + triangles(part), 0) + (centers.length + ends.length) * basePateraTriangles
    const [across, vertical] = fitRepeats(interval(halfWidth), interval(halfHeight), 0.17, Math.floor((frameTriangleBudget - fixed) / (4 * baseSwagTriangles)))
    const garlands = centers.flatMap(({angle = 0, position: [x, y, z]}, member) => {
      const half = member % 2 === 0 ? halfWidth : halfHeight
      const n = member % 2 === 0 ? across : vertical
      const length = interval(half) / n
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
      return [-1, 1].flatMap(sign => Array.from({length: n}, (_, index) => {
        const offset = (inset + (index + 0.5) * length) * sign
        return {
          position: [x + dx * offset + dy * middle, y + dy * offset - dx * middle, z] as const,
          angle,
          scale: [length * 0.994, 1, 1] as const,
        }
      }))
    })
    return assembleFrame([
      ...moulding,
      [white, place(rosette, [...ends, ...centers])],
      [white, place(swag(detail), garlands)],
    ])
  }

  protected override createMaterials() {
    return [
      new GiltMaterial({
        relief: {
          depth: 0.002,
          height: surface => {
            const sight = band(surface, -0.005, 0.006)
            return legible(surface, beadAndReel(repeatPhase(surface, 0.014, 0), sight.t), 0.005).mul(sight.inside).mul(0.002)
          },
        },
      }),
      new FramePaintMaterial({
        color: hsl.integer(89, 29, 92),
        roughness: 0.55,
        grime: 0.35,
        layers: surface => {
          // Dentils: little blocks with dark gaps between them.
          const dentils = band(surface, 0.01, 0.026)
          const phase = repeatPhase(surface, 0.011, 0.018)
          const block = smoothstep(0.08, 0.14, phase).mul(smoothstep(0.72, 0.66, phase)).mul(smoothstep(0, 0.12, dentils.t)).mul(smoothstep(1, 0.85, dentils.t))
          const height = legible(surface, block, 0.006).mul(dentils.inside).mul(surface.isOrnament.oneMinus()).mul(0.002)
          return [{
            mask: float(0),
            color: vec3(1),
            height,
          }]
        },
      }),
      new FramePaintMaterial({
        color: hsl.integer(243, 35, 60),
        roughness: 0.75,
        grime: 0.2,
      }),
    ]
  }
}
