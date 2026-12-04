import type {RestingSurface} from '../lib/ornaments.ts'

import hsl from 'okhsl'
import {select, smoothstep} from 'three/tsl'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {acanthus, band, beadAndReel, legible, repeatPhase, ribbon} from '../lib/materials/carving.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {sheet} from '../lib/ornaments.ts'

const imageDepth = -0.062
/** an astragal at the sight edge, a tall ogee rising to a ribboned torus, and a deep cove falling away to the wall */
const profile = FrameProfile.from([-0.005, imageDepth])
  .line(-0.005, -0.052)
  .arc(0.009, -0.052, 0.5, {steps: 16})
  .line(0.012, -0.055)
  .line(0.016, -0.055)
  .ogee(0.07, -0.012, {steps: 16})
  .line(0.074, -0.012)
  .arc(0.1, -0.012, 0.5, {steps: 16})
  .arc(0.14, -0.07, -0.25, {steps: 10})
  .line(0.14, frameBack)
  .line(-0.005, frameBack)
/**
 * The scallop shells over the miters: how far out their hinges sit, how far they reach from them toward the outside corner, how much of a turn they fan over, how many ribs radiate to their lobed rims, how far they swell over the moulding and their ribs over them, and how many pieces they are made of across every rib and out to their rims within the frame’s own budget.
 */
const shell = {
  reach: 0.08,
  radius: 0.046,
  spread: Math.PI * 0.72,
  ribs: 7,
  height: 0.0055,
  rib: 0.0016,
  across: 8,
  rings: 10,
} as const
/** the moulding under a point near the top right corner, as seen from the hinge of its shell: the members meet in the miter */
const atCorner: RestingSurface = (x, y) => profile.heightAt(shell.reach + Math.max(x, y))
/** The moulding with its hollows narrower than about a centimeter filled in, for the shell to lie over the step between the ogee and the torus instead of sinking into it. */
const envelope: RestingSurface = (x, y) => Math.max(...[-0.01, -0.005, 0, 0.005, 0.01].map(offset => atCorner(x + offset * Math.SQRT1_2, y + offset * Math.SQRT1_2)))
/**
 * A scallop shell fanning out over the miter of the top right corner from its hinge toward the outside, `detail` times as finely made as within the frame’s own budget: a domed fan swelling from its hinge, its ribs radiating to a rim that bulges into a lobe at every one and dips in a notch between them, its sides and its rim sinking into the moulding. Its own `uv` are the share across the fan and out from the hinge.
 */
function scallop(detail: number) {
  const columns = shell.ribs * shell.across * detail
  const rings = shell.rings * detail
  return sheet(columns, rings + 1, (column, row) => {
    const t = column / columns
    // 1 along the middle of a rib, 0 in the groove between two.
    const rib = Math.abs(Math.sin(t * shell.ribs * Math.PI)) ** 0.6
    const share = Math.min(1, row / rings)
    const angle = Math.PI / 4 + (t - 0.5) * shell.spread
    const rim = shell.radius * (0.93 + 0.07 * rib) * (1 - 0.14 * Math.abs(t * 2 - 1) ** 4)
    const [x, y] = [Math.cos(angle) * rim * share, Math.sin(angle) * rim * share]
    if (row === 0 || row === rings + 1 || column === 0 || column === columns) {
      return [x, y, atCorner(x, y) - 0.002]
    }
    // Swelling from the hinge to its crown a third of the way out, thinning toward its rim and its sides, where it lies down on the moulding, which it follows more closely toward them.
    const dome = Math.sin(Math.PI / 2 * Math.min(1, share / 0.35)) ** 0.7 * (1 - 0.7 * Math.max(0, share - 0.35) / 0.65)
    const sides = Math.sin(Math.PI * t) ** 0.5
    const under = atCorner(x, y) + (envelope(x, y) - atCorner(x, y)) * (1 - share ** 3) * sides
    return [x, y, under + (shell.height * dome + shell.rib * rib * share ** 0.6) * sides]
  }, {
    kind: 1,
    pole: true,
    // The grooves between the ribs count as hollow, the ribs as ridges.
    cavity: column => 0.4 - Math.abs(Math.sin(column / columns * shell.ribs * Math.PI)) * 0.8,
  })
}

/** The Lobby’s: a carved Louis XIV frame in burnished water gilding, a scallop shell on every miter. */
export default class LouisFrame extends PortraitFrame {
  override readonly description = 'A carved Louis XIV frame in burnished water gilding: bead and reel at the sight edge, a tall ogee of acanthus leaves, a ribboned torus and a deep cove to the wall, a ribbed scallop shell spreading over every miter.'
  override readonly front = profile.front + shell.height + shell.rib
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(79, 66, 67)
  override readonly title = 'Louis XIV shell'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    return assembleFrame([
      ...sweepProfile(profile, halfWidth, halfHeight),
      [0, place(scallop(frameDetail(budget)), corners(halfWidth, halfHeight, shell.reach, 0))],
    ])
  }

  protected override createMaterials() {
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      grime: 0.6,
      relief: {
        depth: 0.008,
        height: surface => {
          const sight = band(surface, -0.005, 0.009)
          const ogee = band(surface, 0.016, 0.07)
          const torus = band(surface, 0.074, 0.1)
          const members = legible(surface, beadAndReel(repeatPhase(surface, 0.02, 0), sight.t), 0.006).mul(sight.inside).mul(0.004)
            .add(legible(surface, acanthus(repeatPhase(surface, 0.06, 0.04), ogee.t), 0.012).mul(ogee.inside).mul(0.0045))
            .add(legible(surface, ribbon(repeatPhase(surface, 0.032, 0.087), torus.t), 0.008).mul(torus.inside).mul(0.005))
          // The ribs are carved into the shell itself; fine striae run along them, three to every rib.
          const striae = surface.along.mul(shell.ribs * 3 * Math.PI).sin().abs().pow(0.5).mul(smoothstep(0.2, 0.5, surface.across))
          return select(surface.isOrnament.greaterThan(0.5), legible(surface, striae, 0.003).mul(0.001), members)
        },
      },
    })]
  }
}
