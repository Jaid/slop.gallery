import type {RestingSurface} from '../lib/ornaments.ts'

import hsl from 'okhsl'
import {mx_noise_float} from 'three/tsl'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {band, carvingByPiece, legible, repeatPhase} from '../lib/materials/carving.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {frond, frondCarving, miterMirrors, miters, scallop, scallopCarving, spanning} from '../lib/shells.ts'

const imageDepth = -0.056
const hollow = {
  from: 0.011,
  to: 0.044,
}
const crest = 0.055
/** A string of beads, a wide sanded hollow and one burnished round. The back falls away in a plain ogee. */
const profile = FrameProfile.from([-0.005, imageDepth])
  .line(-0.005, -0.047)
  .arc(0.006, -0.047, 0.5, {steps: 10})
  .line(0.008, -0.051)
  .line(hollow.from, -0.051)
  .arc(hollow.to, -0.028, -0.17, {steps: 14})
  .line(0.046, -0.026)
  .arc(0.064, -0.027, 0.44, {steps: 14})
  .line(0.066, -0.031)
  .ogee(0.086, -0.067, {
    reverse: true,
    steps: 14,
  })
  .line(0.088, -0.067)
  .line(0.088, frameBack)
  .line(-0.005, frameBack)
const ribs = 9
const lobes = 5
const atCorner: RestingSurface = (x, y) => profile.heightAt(Math.max(x, y))
const across = spanning(atCorner, 0.007)

/** The quiet one: a single shell on each miter and nothing else to look at but the gold. */
export default class MarlyFrame extends PortraitFrame {
  override readonly description = 'A Louis XIV frame with everything taken off but the shells. A slim gilt moulding, sanded matte in its hollow and burnished bright on its one round, with a string of beads next to the picture. A small scallop between two leaves covers each miter.'
  override readonly front = 0.007
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(80, 65, 69)
  override readonly title = 'Marly'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    const detail = frameDetail(budget, 4)
    // Room for twice the mesh of the grander frames, as there is so little else on this one.
    const leaf = frond([[0.031, 0.051], [0.002, crest + 0.0015], [-0.028, crest], [-0.064, crest]], {
      height: 0.0072,
      lobes,
      width: 0.0135,
    }, across, {
      detail,
      kind: 2,
      sides: 4,
      steps: 5,
    })
    const shell = scallop({
      height: 0.0225,
      radius: 0.063,
      ribs,
      spread: 1.1,
    }, detail, {
      kind: 1,
      perRib: 6,
      rings: 9,
    })
    return assembleFrame([
      ...sweepProfile(profile, x, y),
      [0, place(shell, miters(x, y, 0.0245, -0.018))],
      [0, place(leaf, miterMirrors(x, y))],
    ])
  }

  protected override createMaterials() {
    const depth = 0.003
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      grime: 0.5,
      roughness: {
        burnished: 0.11,
        matte: 0.34,
      },
      relief: {
        antialiased: true,
        depth,
        height: surface => carvingByPiece(surface, {
          members: footprint => {
            const sight = band(surface, -0.005, 0.006)
            const sanded = band(surface, hollow.from, hollow.to)
            const phase = repeatPhase(surface, 0.0116, 0.0005).sub(0.5).mul(2.1)
            const bead = phase.mul(phase).add(sight.t.mul(2).sub(1).pow(2)).oneMinus().max(0).sqrt()
            const grain = mx_noise_float(surface.position.mul(1500)).mul(0.5).add(0.5)
            return legible(surface, bead, 0.004, footprint).mul(sight.inside).mul(0.003)
              .add(legible(surface, grain, 0.0014, footprint).mul(sanded.inside).mul(0.00023))
              .add(sanded.inside.oneMinus().mul(sight.inside.oneMinus()).mul(0.0018))
          },
          ornaments: [[1, footprint => legible(surface, scallopCarving(surface, ribs, 8), 0.004, footprint).mul(0.0017)]],
          others: footprint => legible(surface, frondCarving(surface, lobes), 0.004, footprint).mul(0.0021),
        }),
      },
    })]
  }
}
