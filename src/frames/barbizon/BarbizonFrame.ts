import type {FrameSurface} from '../lib/materials/frameAttributes.ts'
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
import {cartouche, scroll} from './cartouche.ts'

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
/** The Salon’s: a heavy Barbizon frame, a deep gilt cove rising to a torus of leaves and berries round a linen liner, C-scroll cartouches on its corners and medallions in its middles. */
export default class BarbizonFrame extends PortraitFrame {
  override readonly description = 'The frame the Salon’s jury expected: a heavy Barbizon moulding in water gilding, a deep cove rising to a torus of laurel leaves and berries, scalloped shells flanked by C-scrolls over the corners and smaller scrolled medallions in the middles, round a liner of unbleached linen and a beaded slip.'
  override readonly front = profile.front + 0.012
  override readonly imageDepth = imageDepth
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(76, 64, 64)
  override readonly title = 'Barbizon cartouche'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    const panels = [true, false].flatMap(corner => {
      const reach = corner ? 0.074 : 0.077
      const spots = corner ? corners(halfWidth, halfHeight, reach, 0).map(spot => ({
        ...spot,
        angle: spot.angle! - Math.PI / 4,
      })) : middles(halfWidth, halfHeight, reach, 0)
      // On the miter the other member takes over exactly at x = 0 in the shell’s coordinates.
      const offset = (x: number, y: number) => reach + (corner ? (Math.abs(x) + y) * Math.SQRT1_2 : y)
      const rest = (x: number, y: number) => profile.heightAt(offset(x, y))
      // Leave wood for the carving on the steep rise to the laurel torus. A smooth ramp bridges the tight change of slope; the flanks still land on the actual cove.
      const seat = (x: number, y: number) => {
        const t = Math.min(1, Math.max(0, (offset(x, y) - 0.071) / 0.038))
        return 0.0026 + Math.max(rest(x, y), -0.06 + 0.056 * t * t * (3 - 2 * t))
      }
      return [
        [gilt, place(cartouche(corner, rest, seat, detail), spots)] as const,
        [gilt, place(scroll(corner, rest, seat, detail), spots.flatMap(spot => [spot, {
          ...spot,
          scale: [-1, 1, 1] as const,
        }]))] as const,
      ]
    })
    return assembleFrame([...sweepProfile(profile, halfWidth, halfHeight), ...panels])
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
            // Neutral relief: the cartouches’ own geometry and cavity now carry their gilding.
            others: () => float(0.003),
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
