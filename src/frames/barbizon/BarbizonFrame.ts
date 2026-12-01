import type {FrameSurface} from '../lib/materials/frameAttributes.ts'
import type {PlanePoint, RestingSurface} from '../lib/ornaments.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {clamp, color, float, max, mix, mx_noise_float, select, smoothstep, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, middles, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {band, beadAndReel, carvingByPiece, legible, repeatPhase} from '../lib/materials/carving.ts'
import {frameSurface as readSurface} from '../lib/materials/frameAttributes.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {curled, sheet, smoothPath, tube} from '../lib/ornaments.ts'

type Float = Node<'float'>

const imageDepth = -0.074
const gilt = 0
const linen = 1
/** a gilt fillet at the sight edge, a linen liner, a beaded gilt slip, a deep cove rising to a torus of leaves and berries, and a cove falling to the wall */
const profile = FrameProfile.from([-0.005, imageDepth], gilt)
  .line(-0.005, -0.068)
  .arc(0.004, -0.068, 0.45)
  .line(0.006, -0.07, {material: linen})
  .line(0.032, -0.065)
  .line(0.034, -0.06, {material: gilt})
  .arc(0.042, -0.06, 0.5)
  .arc(0.1, -0.016, -0.22, {steps: 10})
  .arc(0.124, -0.016, 0.5, {steps: 10})
  .arc(0.148, -0.078, -0.2, {steps: 8})
  .line(0.148, frameBack)
  .line(-0.005, frameBack)
const torus = {
  from: 0.1,
  to: 0.124,
}
/** Laurel leaves overlapping along a torus, slanting the same way, with a cluster of berries between every pair. */
function leafAndBerry(surface: FrameSurface, t: Float) {
  const phase = repeatPhase(surface, 0.028, (torus.from + torus.to) / 2)
  const slant = phase.add(t.mul(0.35)).fract()
  const x = slant.sub(0.45).mul(2.2)
  const y = t.mul(2).sub(1)
  const leaf = clamp(float(1).sub(x.mul(x).add(y.mul(y).mul(0.55))), 0, 1).sqrt().mul(smoothstep(0.98, 0.7, y.abs()))
  const midrib = smoothstep(0.08, 0, x.abs()).mul(0.25).mul(select(leaf.greaterThan(0.01), float(1), float(0)))
  const berry = (dx: number, dy: number) => clamp(float(1).sub(vec2(phase.sub(0.88 + dx).mul(9), t.sub(0.5 + dy).mul(9)).length()), 0, 1).sqrt()
  return max(leaf.add(midrib), max(berry(0, 0.16), max(berry(0.05, -0.08), berry(-0.04, -0.14))))
}
/** the moulding under a point near the top right corner, as seen from the front, in meters past the opening’s corner: the members meet in the miter */
const atCorner: RestingSurface = (x, y) => profile.heightAt(Math.max(x, y))
/** the moulding under a point near the middle of the top member */
const atMiddle: RestingSurface = (_, y) => profile.heightAt(y)
/** where the sides of an ornament end: sunk 2 mm into the moulding */
const footOf = (rest: RestingSurface): RestingSurface => (x, y) => rest(x, y) - 0.002
/** The moulding with its hollows narrower than about `width` meters filled in, for an ornament to lie over them instead of sinking into every one. */
const envelope = (rest: RestingSurface, width: number): RestingSurface => (x, y) => Math.max(...[-0.5, -0.25, 0, 0.25, 0.5].map(share => rest(x + share * width * Math.SQRT1_2, y + share * width * Math.SQRT1_2)))
/** where the scrolls run, in the top of the cove under the torus */
const scrollLine = 0.084
/** the ornaments’ kinds, which their carvings go by */
const kinds = {
  shell: 1,
  scroll: 2,
} as const
const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
type Fan = {
  height: number
  /** where it springs from */
  hinge: PlanePoint
  lobes: number
  radius: number
  /** half its spread, in radians */
  spread: number
  /** which way it fans, in radians */
  toward: number
}
/** A shell fanning out from its hinge, ribbed out to a scalloped rim that rolls over, hugging the moulding with only its finest hollows filled in, every edge of it sunk into the moulding: `columns` pieces round it and `rings` out to its rim. */
function shell({hinge, toward, spread, radius, height, lobes}: Fan, rest: RestingSurface, columns: number, rings: number) {
  const under = envelope(rest, 0.006)
  const foot = footOf(rest)
  const shareRound = (column: number) => Math.min(1, Math.max(0, (column - 1) / columns))
  // Rounded lobes with rounded furrows between them, as gouged, no sharp creases.
  const lobeAt = (column: number) => Math.cos(shareRound(column) * lobes * Math.PI) ** 2
  // A column more at either side and a row more at the hinge, which sink into the moulding like the rim.
  return sheet(columns + 2, rings + 2, (column, row) => {
    const t = shareRound(column)
    const angle = toward + (t * 2 - 1) * spread
    const lobe = lobeAt(column)
    const share = Math.min(1, Math.max(0, (row - 1) / rings))
    // Its rim scalloped into broad, rounded lobes, notched between them.
    const scallop = Math.sqrt(Math.abs(Math.cos(t * lobes * Math.PI)))
    const reach = radius * (0.1 + 0.9 * share) * (0.9 + 0.1 * scallop) * (1 - 0.3 * Math.abs(t * 2 - 1) ** 3)
    const [x, y] = [hinge[0] + Math.cos(angle) * reach, hinge[1] + Math.sin(angle) * reach]
    if (row === 0 || row === rings + 2 || column === 0 || column === columns + 2) {
      return [x, y, foot(x, y)]
    }
    // Low where it springs, swelling over every lobe toward its middle and rolled over at its rim.
    const swell = Math.sin(Math.PI * Math.min(1, share * 1.15) ** 0.7) * (0.45 + 0.55 * lobe) + 0.25 * Math.sin(Math.PI * smooth(0.65, 1, share))
    return [x, y, under(x, y) + height * (0.2 + 0.8 * swell)]
  }, {
    kind: kinds.shell,
    // The furrows between the lobes count as hollow, their crests as ridges.
    cavity: (column, row) => (row === 0 || row === rings + 2 || column === 0 || column === columns + 2 ? 0.6 : 0.15 - lobeAt(column) * 0.5),
  })
}
/** A C-scroll running along the top of the cove, a ribbon swelling where it springs and tapering into the volute it curls into, `detail` times as finely round as within {@link frameTriangleBudget}. */
function scroll(path: ReadonlyArray<PlanePoint>, width: number, rest: RestingSurface, detail: number) {
  // Rounded off at both ends, which close it, and thinning into the volute.
  const cap = 0.05
  const end = (t: number) => Math.sqrt(1 - (1 - Math.min(1, t / cap)) ** 2)
  return tube(path, t => width * end(t) * end(1 - t) * (1 - 0.55 * t), rest, {
    sides: 4 * detail,
    flatten: 0.75,
    kind: kinds.scroll,
  })
}
/**
 * The cartouche over the top right corner, mirrored about the miter: a ribbed shell springing from the torus and fanning in over the cove toward the work, and a C-scroll springing from it along the top of the cove of either member, curling in a volute, `detail` times as fine as within {@link frameTriangleBudget}.
 */
function cornerCartouche(detail: number) {
  const top = curled(smoothPath([[0.086, scrollLine + 0.001], [0.06, scrollLine + 0.002], [0.03, scrollLine], [0.004, scrollLine - 0.004]], 5 * detail), 0.013, 1.05, 20 * detail)
  const side = top.map(([x, y]) => [y, x] as const)
  return [
    shell({
      hinge: [torus.from - 0.008, torus.from - 0.008],
      toward: -Math.PI * 3 / 4,
      spread: 0.72,
      radius: 0.062,
      height: 0.01,
      lobes: 4,
    }, atCorner, 22 * detail, 3 * detail),
    scroll(top, 0.0105, atCorner, detail),
    scroll(side, 0.0105, atCorner, detail),
  ]
}
/** The cartouche in the middle of the top member: a ribbed shell springing from the torus and fanning in over the cove, and two C-scrolls back to back in the top of the cove either side of it, each curling away into a volute, `detail` times as fine as within {@link frameTriangleBudget}. */
function middleCartouche(detail: number) {
  const right = curled(smoothPath([[0.004, scrollLine - 0.002], [0.034, scrollLine + 0.002], [0.062, scrollLine + 0.001]], 5 * detail), 0.0115, -1.05, 16 * detail)
  return [
    shell({
      hinge: [0, torus.from - 0.008],
      toward: -Math.PI / 2,
      spread: 0.8,
      radius: 0.05,
      height: 0.009,
      lobes: 4,
    }, atMiddle, 20 * detail, 3 * detail),
    scroll(right, 0.0095, atMiddle, detail),
    scroll(right.map(([x, y]) => [-x, y] as const), 0.0095, atMiddle, detail),
  ]
}

/** The Lobby’s: a heavy Barbizon frame, a deep gilt cove rising to a torus of leaves and berries round a linen liner, cartouches of a shell between C-scrolls carved over its corners and the middles of its members. */
export default class BarbizonFrame extends PortraitFrame {
  override readonly description = 'The frame the Salon’s jury expected: a heavy Barbizon moulding in water gilding, a deep cove rising to a torus of laurel leaves and berries, and over every corner and the middle of every member a cartouche breaking the line, a ribbed shell springing from the torus and fanning in over the cove between two C-scrolls curling into volutes, round a liner of unbleached linen and a beaded slip.'
  // The ornaments lie in the cove, below the torus’ crest.
  override readonly front = profile.front
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(76, 64, 64)
  override readonly title = 'Barbizon cartouche'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    return assembleFrame([
      ...sweepProfile(profile, halfWidth, halfHeight),
      ...cornerCartouche(detail).map(part => [gilt, place(part, corners(halfWidth, halfHeight, 0, 0))] as const),
      ...middleCartouche(detail).map(part => [gilt, place(part, middles(halfWidth, halfHeight, 0, 0))] as const),
    ])
  }

  protected override createMaterials() {
    return [
      new GiltMaterial({
        grime: 0.65,
        roughness: {
          burnished: 0.22,
          matte: 0.34,
        },
        relief: {
          depth: 0.006,
          height: surface => carvingByPiece(surface, {
            members: footprint => {
              const slip = band(surface, 0.034, 0.042)
              const leaves = band(surface, torus.from, torus.to)
              // Filter for the narrow reels and leaf ribs, which disappear into a pixel before the whole motif does.
              return legible(surface, beadAndReel(repeatPhase(surface, 0.014, 0.038), slip.t), 0.002, footprint).mul(slip.inside).mul(0.002)
                .add(legible(surface, leafAndBerry(surface, leaves.t), 0.003, footprint).mul(leaves.inside).mul(0.004))
            },
            ornaments: [
              // A scroll is grooved down its crown between two fillets.
              [kinds.scroll, footprint => {
                const across = surface.across.sub(0.5).abs()
                const groove = float(0.6).sub(smoothstep(0.12, 0, across).mul(0.5)).add(smoothstep(0.06, 0, across.sub(0.22).abs()).mul(0.3))
                return legible(surface, groove, 0.004, footprint).mul(0.002)
              }],
            ],
          }),
        },
      }),
      new LinenMaterial,
    ]
  }
}

/** Unbleached linen, its weave fine and slubby, for the liner round the work. */
class LinenMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.92,
      sheen: 0.4,
      sheenRoughness: 0.6,
    })
    const surface = readSurface()
    const p = surface.position
    const footprint = max(p.x.fwidth(), p.y.fwidth()).max(p.z.fwidth())
    const warp = surface.along.mul(1400).sin().mul(0.5).add(0.5)
    const weft = surface.across.mul(1400).sin().mul(0.5).add(0.5)
    const weave = max(warp, weft).mul(visibleDetail(footprint, 0.0012))
    const slub = mx_noise_float(vec3(surface.along.mul(60), surface.across.mul(400), surface.member)).mul(0.5).add(0.5)
    this.colorNode = mix(color(hsl.integer(83, 27, 69.5)), color(hsl.integer(85, 30, 82)), slub.mul(0.6).add(weave.mul(0.15))).mul(surface.cavity.smoothstep(0, 0.8).mul(-0.3).add(1))
    this.sheenNode = color(hsl.integer(88, 40, 88)).mul(0.3)
    this.normalNode = heightNormal(weave.mul(0.00004).add(slub.mul(0.00003)))
  }
}
