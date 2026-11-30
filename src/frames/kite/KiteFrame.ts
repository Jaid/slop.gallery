import hsl from 'okhsl'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import PortraitFrame, {frameBack} from '../base/PortraitFrame.ts'
import {withOpening} from '../lib/frameBack.ts'
import {assembleFrame, cavityAttribute, middles, ornament, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import frameBackingMaterial from '../lib/materials/FrameBackingMaterial.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'

const imageDepth = -0.055
const back = 1
/** The sweep leaves this strip to the folded faces. */
const folded = 2
const facet = {
  from: 0.014,
  to: 0.079,
  innerZ: -0.045,
  outerZ: -0.033,
  pitch: 0.101,
  lift: 0.0145,
}
const profile = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, -0.045)
  .arc(0.005, -0.045, 0.46, {steps: 6})
  .line(0.008, -0.049)
  .line(facet.from, facet.innerZ)
  .line(facet.to, facet.outerZ, {material: folded})
  .line(0.083, -0.035, {material: 0})
  .line(0.087, -0.031)
  .arc(0.098, -0.031, 0.5, {steps: 8})
  .line(0.1, -0.037)
  .line(0.107, -0.052)
  .arc(0.115, -0.071, -0.27, {steps: 5})
  .line(0.115, frameBack)
  .line(-0.004, frameBack, {material: back})

type Point = readonly [number, number, number]

/**
 * A faceted ribbon. Each tile is a raised kite surrounded by matte facets. A half tile at either end sets its ridge on the miter, where the adjoining rail continues the fold.
 */
function foldedRail(halfLength: number) {
  const positions: Array<number> = []
  const cavities: Array<number> = []
  // Leave a whole kite in the middle. The two halves of each rail are mirror-cut.
  const mid = (facet.from + facet.to) / 2
  const pairs = Math.min(35, Math.max(0, Math.round((halfLength + mid) / facet.pitch - 1)))
  const count = 2 * pairs + 1
  const partial = (along: number, across: number, rise = 0): Point => {
    const reach = facet.from + (facet.to - facet.from) * across
    const z = facet.innerZ + (facet.outerZ - facet.innerZ) * across + rise
    return [(along * 2 / (count + 1) - 1) * (halfLength + reach), reach, z]
  }
  const triangle = (a: Point, b: Point, c: Point, hollow: number) => {
    positions.push(...a, ...b, ...c)
    cavities.push(hollow, hollow, hollow)
  }
  const flank = (u: number) => partial(u, 0.47, 0.0028)
  const crest = (u: number) => partial(u, 0.53, facet.lift)
  for (let i = 0; i < count; i++) {
    const u = i + 0.5
    const [a, b, c, d] = [partial(u, 0), partial(u + 1, 0), partial(u + 1, 1), partial(u, 1)]
    const [heel, right, tip, left] = [partial(u + 0.5, 0), flank(u + 1), partial(u + 0.5, 1), flank(u)]
    const stagger = Math.sign(pairs - i) * (Math.abs(i - pairs) % 2 === 0 ? -0.125 : 0.125)
    const ridge = crest(u + 0.5 + stagger)
    triangle(a, heel, left, 0.2)
    triangle(b, right, heel, 0.2)
    triangle(c, tip, right, 0.29)
    triangle(d, left, tip, 0.29)
    triangle(heel, right, ridge, -0.74)
    triangle(right, tip, ridge, -0.38)
    triangle(tip, left, ridge, -0.38)
    triangle(left, heel, ridge, -0.74)
  }
  const end = count + 1
  // Facing the miter, two facets share its raised ridge and two run into the flat fillets.
  const [nearHeel, nearTip, nearFlank] = [partial(0, 0), partial(0, 1), flank(0.5)]
  triangle(partial(0.5, 0), nearFlank, nearHeel, 0.2)
  triangle(partial(0.5, 1), nearTip, nearFlank, 0.29)
  triangle(nearHeel, nearFlank, crest(0), -0.74)
  triangle(nearFlank, nearTip, crest(0), -0.38)
  const [farHeel, farTip, farFlank] = [partial(end, 0), partial(end, 1), flank(end - 0.5)]
  triangle(partial(end - 0.5, 0), farHeel, farFlank, 0.2)
  triangle(partial(end - 0.5, 1), farFlank, farTip, 0.29)
  triangle(farHeel, crest(end), farFlank, -0.74)
  triangle(farFlank, crest(end), farTip, -0.38)
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute(cavityAttribute, new Float32BufferAttribute(cavities, 1))
  return ornament(geometry)
}

/** Champagne-gold planes cut like a row of folded kites. No applied ornaments break the continuous strip. */
export default class KiteFrame extends PortraitFrame {
  override readonly description = 'A folded ribbon of champagne gold between narrow, polished beads. Shallow matte facets meet burnished kite-shaped folds, with a full diamond closing each miter.'
  override readonly front = Math.max(profile.front, facet.innerZ + (facet.outerZ - facet.innerZ) * 0.53 + facet.lift)
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(81, 75, 79)
  override readonly title = 'Kite-cut gold'

  override createGeometry(width: number, height: number) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const members = middles(halfWidth, halfHeight, 0, 0)
    const moulding = withOpening(sweepProfile(profile, halfWidth, halfHeight), back, halfWidth, halfHeight)
    // Replace the whole band, rather than overlaying the faceted mesh on a flat face.
    moulding.get(folded)!.dispose()
    moulding.delete(folded)
    return assembleFrame([
      ...moulding,
      [0, place(foldedRail(halfWidth), [members[0], members[2]])],
      [0, place(foldedRail(halfHeight), [members[1], members[3]])],
    ])
  }

  protected override createMaterials() {
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      color: this.tint,
      environmentIntensity: 1.33,
      grime: 0.06,
      metalness: 0.92,
      roughness: {
        burnished: 0.28,
        matte: 0.39,
      },
    }), frameBackingMaterial()]
  }
}
