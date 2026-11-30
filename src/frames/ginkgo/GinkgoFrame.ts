import type {RestingSurface} from '../lib/ornaments.ts'

import hsl from 'okhsl'
import {float} from 'three/tsl'
import {MathUtils} from 'three/webgpu'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {withOpening} from '../lib/frameBack.ts'
import {assembleFrame, corners, middles, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {carvingByPiece, legible} from '../lib/materials/carving.ts'
import frameBackingMaterial from '../lib/materials/FrameBackingMaterial.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {sheet, smoothPath, tube} from '../lib/ornaments.ts'

const imageDepth = -0.06
const back = 1
const profile = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, -0.05)
  .arc(0.008, -0.05, 0.44, {steps: 6})
  .line(0.011, -0.053)
  .ogee(0.021, -0.041, {steps: 4})
  .arc(0.106, -0.045, -0.13, {steps: 10})
  .arc(0.111, -0.041, -0.18, {steps: 4})
  .arc(0.128, -0.041, 0.5, {steps: 8})
  .arc(0.142, -0.072, -0.25, {steps: 5})
  .line(0.142, frameBack)
  .line(-0.004, frameBack, {material: back})
const bladeKind = 1
const root = 0.032
const vineRise = 0.013
const onRail: RestingSurface = (_, y) => profile.heightAt(y)
const onMiter: RestingSurface = (x, y) => profile.heightAt(Math.max(x, y))

type Leaf = {
  depth: number
  /** clockwise from +y */
  heading: number
  length: number
  root: readonly [number, number]
  spread: number
}

/** Cupped relief with two scalloped lobes. The return along the perimeter sinks into the moulding. */
function blade({depth, heading, length, root: [ax, ay], spread}: Leaf, rest: RestingSurface, rays: number, rings: number) {
  return sheet(rays + 2, rings + 1, (column, row) => {
    const across = MathUtils.clamp((column - 1) / rays * 2 - 1, -1, 1)
    // Keep a narrow last row of the leaf itself to round the raised lip before its edge turns down.
    const out = row >= rings ? 1 : row / (rings - 1) * 0.88
    const angle = heading + across * spread + out ** 2 * Math.sin(across * Math.PI) * 0.11
    const notch = 0.25 * Math.exp(-((across / 0.18) ** 2))
    const scallops = Math.cos(across * Math.PI * 6) * 0.036
    const rim = 1 - notch + scallops - 0.11 * across ** 4 + 0.035 * across
    const radius = 0.002 + length * out * rim
    const x = ax + Math.sin(angle) * radius
    const y = ay + Math.cos(angle) * radius
    const sunk = column === 0 || column === rays + 2 || row === rings + 1
    const cup = 0.55 + 0.32 * Math.sin(Math.PI * out) * (1 - across ** 2) + 0.12 * across ** 2 * out ** 2
    const pleats = 0.084 * Math.cos(across * Math.PI * 3) * out
    const rimSlope = 1 - 0.58 * MathUtils.smoothstep(out, 0.86, 1)
    const lift = 0.0009 + depth * Math.sin(out * Math.PI * 0.68) * (cup + pleats) * rimSlope
    return [x, y, rest(x, y) + (sunk ? -0.0015 : lift)]
  }, {
    kind: bladeKind,
    cavity: (column, row) => (column === 0 || column === rays + 2 || row === rings + 1 ? 0.62 : -0.75),
  })
}
/** Clear length of the vine’s arches, with room for a spray at either end. */
const vineSpan = (halfLength: number) => Math.max(0.02, 2 * (halfLength - 0.071))
/** A single raised stem spans the whole rail, with alternating leaves growing from the crest of each arch. Both ends join under the corner sprays. */
function rail(halfLength: number, span: number, pitch: number, detail: number) {
  const count = span < pitch * 1.5 ? 1 : Math.max(2, Math.round(span / (2 * pitch)) * 2)
  const step = span / count
  const widthScale = Math.min(step / 0.17, 1.2)
  const samples = count * 6 * detail
  const path = [
    [-halfLength - root, root] as const,
    ...Array.from({length: samples + 1}, (_, index) => [span * (index / samples - 0.5), root + vineRise * Math.sin(index / samples * count * Math.PI) ** 2] as const),
    [halfLength + root, root] as const,
  ]
  const stem = tube(path, () => 0.0031, onRail, {sides: 3 * detail})
  const leafRoot = [0.019, root + vineRise + 0.005] as const
  const stalk = tube(smoothPath([[0, root + vineRise], [0.01, root + vineRise + 0.0015], leafRoot], 1 + detail), t => 0.0031 - 0.0008 * t, onRail, {sides: 2 * detail})
  const leaf = blade({
    root: leafRoot,
    heading: 0.33,
    length: 0.055,
    depth: 0.013,
    spread: 1.23,
  }, onRail, 12 * detail, 3 * detail)
  const spots = Array.from({length: count}, (_, i) => ({
    position: [-span / 2 + (i + 0.5) * step, 0, 0] as const,
    scale: [(i % 2 === 0 ? 1 : -1) * widthScale, 1, 1] as const,
  }))
  return [stem, place(stalk, spots), place(leaf, spots)]
}
/** A larger leaf over the miter and two small fans picking up the ends of its adjoining stems. */
function spray(detail: number) {
  const crown = blade({
    root: [root, root],
    heading: Math.PI / 4,
    depth: 0.018,
    length: 0.074,
    spread: 1.12,
  }, onMiter, 16 * detail, 5 * detail)
  const heading = -Math.PI * 0.4
  const bud = (angle: number) => blade({
    root: [root, root],
    heading: angle,
    depth: 0.009,
    length: 0.041,
    spread: 0.77,
  }, onMiter, 8 * detail, 3 * detail)
  return [crown, bud(heading), bud(Math.PI / 2 - heading)]
}

/** A water-gilt Art Nouveau frieze with a continuous, chased ginkgo vine. */
export default class GinkgoFrame extends PortraitFrame {
  override readonly description = 'An Art Nouveau moulding in warm water gilding. Cupped ginkgo leaves with scalloped tips and chased veins grow on a raised stem that winds through the cove. Three leaves fan out over each miter.'
  override readonly front = profile.front
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(78, 76, 77)
  override readonly title = 'Ginkgo gilt'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const detail = frameDetail(budget)
    const halfWidth = width / 2
    const halfHeight = height / 2
    const horizontal = vineSpan(halfWidth)
    const vertical = vineSpan(halfHeight)
    // Use the same number of arches in every graphics mode, capped at 28 leaves across the four rails.
    const pitch = Math.max(0.161, (horizontal + vertical) / 12)
    const members = middles(halfWidth, halfHeight, 0, 0)
    const miters = corners(halfWidth, halfHeight, 0, 0)
    return assembleFrame([
      ...withOpening(sweepProfile(profile, halfWidth, halfHeight), back, halfWidth, halfHeight),
      ...rail(halfWidth, horizontal, pitch, detail).map(part => [0, place(part, [members[0], members[2]])] as const),
      ...rail(halfHeight, vertical, pitch, detail).map(part => [0, place(part, [members[1], members[3]])] as const),
      ...spray(detail).map(part => [0, place(part, miters)] as const),
    ])
  }

  protected override createMaterials() {
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      color: this.tint,
      grime: 0.37,
      metalness: 0.95,
      roughness: {
        burnished: 0.24,
        matte: 0.35,
      },
      relief: {
        depth: 0.001,
        height: surface => carvingByPiece(surface, {
          members: () => float(0),
          ornaments: [[bladeKind, footprint => {
            const t = surface.across
            const phase = surface.along.mul(Math.PI * 18).add(t.mul(4).sin().mul(0.45))
            const main = phase.cos().mul(0.5).add(0.5).pow(5)
            const forked = phase.mul(2).cos().mul(0.5).add(0.5).pow(5).mul(t.smoothstep(0.4, 0.85)).mul(0.35)
            const taper = t.smoothstep(0.08, 0.34).mul(t.smoothstep(0.85, 0.995).oneMinus())
            return legible(surface, main.max(forked), 0.004, footprint).mul(taper).mul(0.00063)
          }]],
        }).add(0.0005),
      },
    }), frameBackingMaterial()]
  }
}
