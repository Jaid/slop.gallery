import type {FacetVertex} from '../lib/FacetedOrnament.ts'
import type {Placement} from '../lib/frameGeometry.ts'
import type {BufferGeometry} from 'three/webgpu'

import {clamp} from 'math'
import hsl from 'okhsl'
import {cedar} from 'wood-materials/timbers.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {antler} from '../lib/antlers.ts'
import {creased} from '../lib/bodies.ts'
import FacetedOrnament from '../lib/FacetedOrnament.ts'
import {assembleFrame, middles, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import AntlerMaterial from '../lib/materials/AntlerMaterial.ts'
import BarkMaterial from '../lib/materials/BarkMaterial.ts'
import FrameWoodMaterial from '../lib/materials/FrameWoodMaterial.ts'
import {pipe, relief} from '../lib/ornaments.ts'
import scatter from '../lib/scatter.ts'

const sawn = 0
const bark = 1
const horn = 2
const imageDepth = -0.062
/** the sawn lining the logs are scribed against */
const profile = FrameProfile.from([-0.005, imageDepth])
  .line(-0.005, -0.05)
  .line(0.001, -0.044)
  .line(0.018, -0.044)
  .line(0.018, -0.06)
  .line(0.06, -0.062)
  .line(0.06, frameBack)
  .line(-0.005, frameBack)
/** a log’s middle, how thick it is and how far it runs past the notch */
const log = {
  out: 0.051,
  z: -0.057,
  radius: 0.0365,
  over: 0.142,
}
/** A peeled and knotted log along x: bark all round, an axe-cut end that slopes back all round its rim, and the rings of the end itself. */
function trunk(length: number, around: number, pieces: number, seed: number) {
  const {radius} = log
  const skin = new FacetedOrnament
  const ends = new FacetedOrnament
  const bump = (u: number, a: number) => 1 + 0.045 * Math.sin(a * 2 + u * 3.1 + seed) + 0.03 * Math.sin(a * 5 - u * 7 + seed * 2) + 0.028 * Math.sin(u * 11 + seed * 3)
  // Rows crowd at the ends, where the axe has rounded them off.
  const rows = [0, 0.011, ...Array.from({length: pieces - 1}, (_, i) => 0.011 + (length - 0.022) * (i + 1) / pieces), length - 0.011, length]
  const at = (row: number, side: number): FacetVertex => {
    const u = rows[row] - length / 2
    const a = side / around * Math.PI * 2
    const r = radius * bump(u, side % around / around * Math.PI * 2) * (row === 0 || row === rows.length - 1 ? 0.8 : 1)
    // Its back is hewn flat to lie against the wall.
    return [u, -Math.sin(a) * r, Math.max(-0.0372, Math.cos(a) * r), side / around, u + seed * 3, 0]
  }
  for (let row = 0; row < rows.length - 1; row++) {
    const cut = row === 0 || row === rows.length - 2
    for (let side = 0; side < around; side++) {
      // The chopped rim shows wood, not bark.
      if (cut) {
        const wood = ([px, py, pz]: FacetVertex): FacetVertex => [px, py, pz, py, pz, 0]
        ends.quad(wood(at(row, side)), wood(at(row, side + 1)), wood(at(row + 1, side + 1)), wood(at(row + 1, side)))
      } else {
        skin.quad(at(row, side), at(row, side + 1), at(row + 1, side + 1), at(row + 1, side))
      }
    }
  }
  for (const row of [0, rows.length - 1]) {
    const middle: FacetVertex = [at(row, 0)[0], 0, 0, 0, 0, 0]
    for (let side = 0; side < around; side++) {
      const [a, b] = [at(row, side), at(row, side + 1)].map(([px, py, pz]): FacetVertex => [px, py, pz, py, pz, 0])
      if (row) {
        ends.triangle(middle, a, b)
      } else {
        ends.triangle(middle, b, a)
      }
    }
  }
  return [creased(skin.geometry({kind: 1}), 0.9), creased(ends.geometry({kind: 2}), 0.6)]
}
/** the crest: two antlers springing from a turned shield in the middle of the top, lying along the log and reaching over it */
const crest = {
  thickness: 0.0128,
  beam: [[0.0065, 0.0485, -0.0125], [0.05, 0.044, 0.0055], [0.1, 0.0375, 0.0165], [0.155, 0.041, 0.0195], [0.205, 0.06, 0.0165], [0.242, 0.092, 0.0085], [0.258, 0.128, -0.0015]],
  tines: [
    {
      at: 0.13,
      via: [0.052, 0.077, 0.018],
      tip: [0.078, 0.1175, 0.0205],
      root: 0.72,
    },
    {
      at: 0.38,
      via: [0.114, 0.074, 0.029],
      tip: [0.127, 0.129, 0.0245],
      root: 0.78,
    },
    {
      at: 0.6,
      via: [0.166, 0.078, 0.028],
      tip: [0.176, 0.139, 0.0185],
      root: 0.76,
    },
    {
      at: 0.79,
      via: [0.214, 0.093, 0.0215],
      tip: [0.2165, 0.143, 0.0125],
      root: 0.8,
    },
  ],
} as const

/** A log cabin of a frame with the trophy where it belongs, over the top. */
export default class StagFrame extends PortraitFrame {
  override readonly description = 'Built from whole logs, notched over each other at the corners like a cabin and chopped off with an axe, so you can count the rings. A full pair of antlers with five points a side springs from a wooden shield over the picture, brown and pearled at the burr and rubbed white at every tip.'
  override readonly front = 0.0355
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = 0.1495
  override readonly tint = hsl.integer(63, 21, 38)
  override readonly title = 'Stag lodge'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    const detail = frameDetail(budget)
    const parts: Array<[number, BufferGeometry]> = [...sweepProfile(profile, x, y)]
    for (const [member, seat] of middles(x, y, log.out, log.z).entries()) {
      const upright = member % 2 === 1
      const length = (upright ? height : width) + 2 * (log.over - 0.008 * scatter(member, 3))
      const [skin, ends] = trunk(length, 14 * detail, clamp(Math.round(length / 0.11), 6, 28) * detail, member * 1.7 + 0.6)
      // The uprights are notched to lie over the level logs.
      const spot: Placement = {
        ...seat,
        position: [seat.position[0], seat.position[1], log.z + (upright ? 0.0185 : 0)],
      }
      parts.push([bark, place(skin, [spot])], [bark, place(ends, [spot])])
    }
    // A picture too narrow for the full spread gets a smaller pair.
    const span = Math.min(1, (x + 0.11) / 0.262)
    const pair = [-1, 1].map((side): Placement => ({
      position: [0, y, 0],
      scale: [side * span, 1, 1],
    }))
    for (const part of antler(crest, {
      sides: 7 * detail,
      steps: 16 * detail,
    })) {
      parts.push([horn, place(part, pair)])
    }
    const shield = relief([[-0.029, 0.029], [-0.0315, 0.01], [-0.026, -0.013], [-0.0135, -0.03], [0, -0.0385], [0.0135, -0.03], [0.026, -0.013], [0.0315, 0.01], [0.029, 0.029], [0.0145, 0.033], [0, 0.0305], [-0.0145, 0.033]], 0.0075, {
      bevel: 0.0032,
      bevelSegments: 2 * detail,
    }).translate(0, y + 0.048, -0.0245)
    parts.push([sawn, shield])
    // The hide of a drum was cut up for this: rawhide over the root of the beams.
    const thong = pipe([[0, 0.0675, -0.0245], [0.0012, 0.0645, -0.001], [0.0006, 0.0565, 0.0125], [0, 0.0465, 0.0165], [-0.0006, 0.0365, 0.0125], [-0.0012, 0.0285, -0.001], [0, 0.0255, -0.0245]], 0.0026, 5 * detail, {kind: 3})
    parts.push([horn, place(thong, [0.0235, 0.0295].flatMap(u => [-1, 1].map(side => ({position: [side * u * span, y, 0] as const}))))])
    return assembleFrame(parts)
  }

  protected override createMaterials() {
    return [new FrameWoodMaterial({
      timber: {
        ...cedar,
        color: cedar.color.stained(hsl.integer(66, 34, 74)),
      },
      roughness: 0.55,
      grime: 0.5,
    }), new BarkMaterial({
      bark: hsl.integer(50, 30, 41),
      gray: hsl.integer(66, 13, 60),
      lichen: 0.45,
    }), new AntlerMaterial]
  }
}
