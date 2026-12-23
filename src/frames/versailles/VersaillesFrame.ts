import type {Placement} from '../lib/frameGeometry.ts'
import type {FrameSurface} from '../lib/materials/frameAttributes.ts'
import type {OrnamentPoint, PlanePoint, RestingSurface} from '../lib/ornaments.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {float, vec2} from 'three/tsl'
import {SphereGeometry} from 'three/webgpu'

import {circle, curveDistance, leaf, unite} from '#src/lib/materials/sdf.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, middles, ornament, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import leanNormals from '../lib/leanNormals.ts'
import {band, beadAndReel, carvingByPiece, gadroons, legible, repeatPhase} from '../lib/materials/carving.ts'
import {fittedPeriod} from '../lib/materials/frameAttributes.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {curled, dome, pipe, smoothPath, tube, turned} from '../lib/ornaments.ts'
import {frond, frondCarving, miterMirrors, miters, scallop, scallopCarving, spanning} from '../lib/shells.ts'

type Float = Node<'float'>

const imageDepth = -0.066
const panel = {
  from: 0.022,
  to: 0.088,
}
const rail = {
  from: 0.091,
  to: 0.114,
}
const middle = (panel.from + panel.to) / 2
/** A broad, nearly flat panel for the low relief, between a bead and reel and a gadrooned rail. */
const profile = FrameProfile.from([-0.005, imageDepth])
  .line(-0.005, -0.056)
  .arc(0.008, -0.056, 0.5, {steps: 8})
  .line(0.011, -0.06)
  .arc(0.02, -0.05, -0.22, {steps: 5})
  .line(panel.from, -0.049)
  .arc(panel.to, -0.034, 0.08, {steps: 10})
  .line(rail.from, -0.038)
  .arc(rail.to, -0.034, 0.47, {steps: 10})
  .line(0.117, -0.04)
  .arc(0.134, -0.07, -0.2, {steps: 7})
  .line(0.14, -0.07)
  .line(0.14, frameBack)
  .line(-0.005, frameBack)
const ribs = 9
const palmette = 7
const lobes = 5
const atCorner: RestingSurface = (x, y) => profile.heightAt(Math.max(x, y))
const overCorner = spanning(atCorner, 0.008)
const overMiddle = spanning((_, y) => profile.heightAt(y), 0.008)
/** One of the two letters of the cipher, in the round hand of the king’s engravers. The other is its mirror image. */
const letter: ReadonlyArray<PlanePoint> = [[0.0155, 0.012], [0.0185, 0.019], [0.012, 0.0245], [0.005, 0.02], [0.0015, 0.008], [-0.0015, -0.007], [-0.0075, -0.0185], [-0.017, -0.0215], [-0.0205, -0.0165], [-0.014, -0.0135], [-0.003, -0.0185], [0.011, -0.0235]]
/** the cushion the cipher is laid over */
const oval: RestingSurface = (u, v) => -0.042 + 0.014 * Math.sqrt(Math.max(0, 1 - (u / 0.0385) ** 2 - (v / 0.0355) ** 2))
/** Every seat twice, the second time mirrored left to right. */
const pairs = (seats: ReadonlyArray<Placement>) => seats.flatMap((seat): Array<Placement> => [seat, {
  ...seat,
  scale: [-1, 1, 1],
}])
/** The crown over the cipher: a jeweled circlet, five bowed arches over a cap and a ball on top. */
function crown(detail: number) {
  const upright = (outline: Array<readonly [number, number]>, sides: number) => turned(outline, sides * detail, {kind: 6}).rotateX(-Math.PI / 2)
  const circlet = upright([[0.027, 0], [0.0315, 0.001], [0.0315, 0.0035], [0.0295, 0.005], [0.0295, 0.0085], [0.032, 0.01], [0.031, 0.0125], [0.026, 0.0125]], 14)
  const cap = ornament(new SphereGeometry(0.026, 12 * detail, 6 * detail), {kind: 7}).scale(1, 0.94, 1).translate(0, 0.0135, 0)
  const parts = [circlet, cap]
  const arch = smoothPath([[0.029, 0.01], [0.0345, 0.021], [0.0305, 0.032], [0.017, 0.0385], [0.002, 0.0372]], detail)
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.72
    parts.push(pipe(arch.map(([radius, height]): OrnamentPoint => [radius * Math.sin(a), height, radius * Math.cos(a)]), 0.0031, 5 * detail, {kind: 6}))
    parts.push(dome(0.0036, 0.0036, {
      kind: 6,
      rings: detail + 1,
      segments: 7 * detail,
    }).rotateY(a).translate(0.0305 * Math.sin(a), 0.0065, 0.0305 * Math.cos(a)))
  }
  parts.push(ornament(new SphereGeometry(0.0055, 7 * detail, 5 * detail), {kind: 6}).translate(0, 0.0425, 0))
  return parts
}
/** A diamond hatching with a dot struck into every lozenge, which leaves the ground dull behind the burnished scrolls. */
function hatching(x: Float, y: Float) {
  const a = x.add(y).div(0.0062).fract().sub(0.5)
  const b = x.sub(y).div(0.0062).fract().sub(0.5)
  const cut = a.abs().min(b.abs()).smoothstep(0.02, 0.13)
  // The cuts lie at the middle of either phase, the dots halfway between them.
  const dot = vec2(a.abs().sub(0.5), b.abs().sub(0.5)).length().smoothstep(0.1, 0.17)
  return cut.mul(dot.mul(0.4).add(0.6))
}
/** Half a period of the running scroll, which turns over at every step: the stem arching over a volute, leaves sprouting from its back. */
function scrolls(surface: FrameSurface) {
  const {along, openingHalf, reach} = surface
  // Out from the middle to both sides.
  const period = fittedPeriod(openingHalf, 0.088, 0)
  const step = along.abs().div(period)
  const side = step.floor().mod(2).mul(-2).add(1)
  const w = step.fract()
  const p = vec2(w.sub(0.5).mul(0.088), reach.sub(middle).mul(side))
  const stem = curveDistance(p.y, w.mul(Math.PI).sin().mul(0.0152), w.mul(Math.PI).cos().mul(0.0152 * Math.PI / 0.088)).sub(0.0025)
  // The volute leaves the stem on the far side and closes on its eye.
  const volute = circle(p, [0.0045, -0.0062], 0.0118).abs().sub(0.0021).max(p.x.mul(0.86).add(p.y).add(0.0125).negate())
  const eye = circle(p, [0.0025, -0.0055], 0.0046)
  return unite(
    stem,
    volute,
    eye,
    leaf(p, [-0.0185, 0.0205], 0.0118, 0.0044, 2.2),
    leaf(p, [0.0005, 0.0245], 0.0092, 0.0041, 1.45),
    leaf(p, [0.0205, 0.0205], 0.0126, 0.0045, 0.72),
    leaf(p, [-0.024, -0.0135], 0.0136, 0.0045, -2.1),
    leaf(p, [0.0265, -0.0165], 0.0132, 0.0045, -0.85),
    leaf(p, [-0.0105, -0.0245], 0.0086, 0.0037, -1.9),
  )
}
function lowRelief(surface: FrameSurface, footprint: Float, depth: number) {
  const sight = band(surface, -0.005, 0.008)
  const field = band(surface, panel.from, panel.to)
  const border = band(surface, rail.from, rail.to)
  const bead = legible(surface, beadAndReel(repeatPhase(surface, 0.0185, 0), sight.t), 0.005, footprint).mul(sight.inside).mul(depth)
  const raised = scrolls(surface).negate()
  const mask = raised.smoothstep(-0.0004, 0.0009)
  const carved = raised.smoothstep(0, 0.0026).mul(0.35).add(0.65)
  // The hatching blurs into a dull ground long before the scrolls on it do.
  const ground = legible(surface, hatching(surface.along, surface.reach), 0.004, footprint).mul(0.28)
  const edge = field.t.sub(0.5).abs().smoothstep(0.462, 0.474)
  const low = ground.mul(mask.oneMinus()).add(carved.mul(mask)).max(edge.mul(0.7))
  const gadroon = gadroons(repeatPhase(surface, 0.0148, 0.103), border.t)
  return bead
    .add(legible(surface, low, 0.013, footprint).mul(field.inside).mul(0.0027))
    .add(legible(surface, gadroon, 0.01, footprint).mul(border.inside).mul(depth))
}
export default class VersaillesFrame extends PortraitFrame {
  override readonly description = 'A frame for a state portrait, carved at the corners and the centers. Two mirrored Ls interlace under a crown at the top, palmettes hold the other three sides and great scallops the miters. Between them, scrolls run in low relief over a hatched ground inside a gadrooned rail.'
  override readonly front = 0.0242
  override readonly imageDepth = imageDepth
  override readonly reach = 0.148
  override readonly tint = hsl.integer(78, 67, 65)
  override readonly title = 'Versailles'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    const detail = frameDetail(budget, 4)
    const shell = scallop({
      height: 0.032,
      radius: 0.097,
      ribs,
      spread: 1.1,
    }, detail, {
      foot: 0.031,
      kind: 1,
    })
    const spray = frond([[0.034, 0.062], [-0.004, 0.066], [-0.045, 0.056], [-0.092, 0.052]], {
      height: 0.0095,
      lobes,
      width: 0.0215,
    }, overCorner, {
      detail,
      kind: 3,
    })
    const [top, ...others] = middles(x, y, 0, 0)
    const fan = scallop({
      height: 0.022,
      radius: 0.071,
      ribs: palmette,
      spread: 1.02,
    }, detail, {kind: 2}).translate(0, 0.054, -0.026)
    const wing = frond([[0.012, 0.047], [0.036, 0.041], [0.061, 0.049], [0.083, 0.063]], {
      height: 0.0085,
      lobes,
      width: 0.0145,
    }, overMiddle, {
      detail,
      kind: 3,
    })
    // The cartouche: a cushion for the cipher, two leaves to hold it and the crown standing on the rail.
    const cushion = dome(1, 1, {
      kind: 5,
      rings: 5 * detail,
      segments: 24 * detail,
    }).scale(0.0385, 0.0355, 0.014).translate(0, middle - 0.001, -0.042)
    const written = curled(smoothPath(letter, 2 * detail), 0.0052, 0.62, 4 * detail, 0.5)
    const cipher = leanNormals(tube(written, t => 0.0029 * (0.62 + 0.38 * Math.sin(Math.PI * t)), oval, {
      flatten: 1.15,
      kind: 4,
      sides: 3 * detail,
    })).translate(0, middle - 0.001, 0)
    const holder = frond([[0.014, 0.019], [0.041, 0.025], [0.0565, 0.05], [0.045, 0.083]], {
      height: 0.0085,
      lobes,
      width: 0.0125,
    }, overMiddle, {
      detail,
      kind: 3,
    })
    return assembleFrame([
      ...sweepProfile(profile, x, y),
      [0, place(shell, miters(x, y, 0.0485, -0.011))],
      [0, place(spray, miterMirrors(x, y))],
      [0, place(fan, others)],
      [0, place(wing, pairs(others))],
      [0, place(cushion, [top])],
      [0, place(cipher, pairs([top]))],
      [0, place(holder, pairs([top]))],
      ...crown(detail).map(part => [0, place(part, [{
        position: [0, y + 0.0985, -0.018],
        scale: [1.02, 1.02, 0.62],
      }])] as const),
    ])
  }

  protected override createMaterials() {
    const depth = 0.0034
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      grime: 0.66,
      roughness: {
        burnished: 0.14,
        matte: 0.33,
      },
      relief: {
        antialiased: true,
        depth,
        height: surface => carvingByPiece(surface, {
          members: footprint => lowRelief(surface, footprint, depth),
          ornaments: [
            [1, footprint => legible(surface, scallopCarving(surface, ribs), 0.006, footprint).mul(0.0024)],
            [2, footprint => legible(surface, scallopCarving(surface, palmette), 0.005, footprint).mul(0.0022)],
            [3, footprint => legible(surface, frondCarving(surface, lobes), 0.005, footprint).mul(0.0024)],
            [5, footprint => legible(surface, hatching(surface.position.x, surface.position.y), 0.003, footprint).mul(0.0009)],
          ],
          others: () => float(depth * 0.62),
        }),
      },
    })]
  }
}
