import type {OrnamentPoint} from '../lib/ornaments.ts'

import hsl from 'okhsl'
import {float} from 'three/tsl'
import {CatmullRomCurve3, TubeGeometry, Vector3} from 'three/webgpu'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, ornament, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {band, carvingByPiece, legible} from '../lib/materials/carving.ts'
import FrameWoodMaterial, {walnut} from '../lib/materials/FrameWoodMaterial.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {sheet} from '../lib/ornaments.ts'

const imageDepth = -0.055
const wood = 1
const profile = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, -0.045)
  .arc(0.004, -0.045, 0.45)
  .ogee(0.026, -0.032, {reverse: true})
  .arc(0.043, -0.032, 0.3)
  .arc(0.049, -0.038, -0.2)
  .arc(0.056, -0.038, 0.45)
  .line(0.058, -0.048)
  .line(0.058, frameBack, {material: wood})
  .line(-0.004, frameBack)
/** A bilobed blade. Its folds spread from the petiole, then the edge rolls back; the split between the lobes is a cut in the silhouette, not a mark on the gold. */
function blade(length: number, detail: number, back: boolean) {
  const columns = 24 * detail
  const rows = 4 * detail
  return sheet(columns, rows, (column, row): OrnamentPoint => {
    const s = column / columns * 2 - 1
    const t = row / rows
    const angle = s * 1.12
    const fold = Math.cos(s * 6 * Math.PI)
    const rim = 1 - 0.27 * Math.exp(-Math.abs(s) * 13) - 0.14 * s ** 4 + 0.022 * fold + 0.04 * s
    const r = length * rim * t
    const x = r * Math.sin(angle) + s * 0.0012 * (1 - t)
    const y = r * Math.cos(angle)
    const z = length * (0.21 * Math.sin(t * Math.PI * 0.92) + t * (0.044 * fold + 0.05 * s))
    const belly = 0.0024 * Math.sin(Math.PI * t) * (1 - s ** 6)
    return [x, y, z + (back ? -belly : belly)]
  }, {
    back,
    kind: 1,
  })
}
/** A round petiole, tapered into the rail at one end and into the blade or the fork at the other, with an underside where it stands free. */
function stem(controls: Array<OrnamentPoint>, radius: number, detail: number) {
  const path = new CatmullRomCurve3(controls.map(([x, y, z]) => new Vector3(x, y, z)))
  const segments = (controls.length - 1) * 3 * detail
  const sides = 6 * detail
  const part = new TubeGeometry(path, segments, radius, sides)
  const position = part.getAttribute('position')
  const normal = part.getAttribute('normal')
  const point = new Vector3
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const width = radius * Math.min(t * 2.8, 1, (1 - t) * 8)
    const center = path.getPointAt(t)
    for (let j = 0; j <= sides; j++) {
      const vertex = i * (sides + 1) + j
      point.fromBufferAttribute(normal, vertex).multiplyScalar(width).add(center)
      position.setXYZ(vertex, point.x, point.y, point.z)
    }
  }
  return ornament(part)
}

export default class GinkgoFrame extends PortraitFrame {
  override readonly description = 'Three ginkgo leaves unfold at each miter of a slender water-gilt rail. The stems sweep out along the wood and turn back on themselves; each leaf ends in two crimped fans, chased with veins that divide toward the rim.'
  override readonly front = -0.003
  override readonly imageDepth = imageDepth
  override readonly reach = 0.135
  override readonly tint = hsl.integer(85, 74, 68)
  override readonly title = 'Ginkgo spray'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const detail = frameDetail(budget)
    // Imported miniatures can be much smaller than a slot. Shorten the sprays about the shoulder where the stems join, leaving a gap between neighboring tips.
    const joint = 0.034
    const fit = Math.min(1, (Math.min(width, height) / 2 + joint) / (0.214 + joint))
    const at = corners(width / 2, height / 2, joint * (1 - fit), 0, {scale: [fit, fit, 1]})
    const origin = [0, 0, 0] as const
    // Draw one arm along the top rail, then reflect it through the miter for the side rail.
    const pair = [{position: origin}, {
      position: origin,
      angle: Math.PI / 2,
      scale: [1, -1, 1] as const,
    }]
    const limb = stem([[-0.21, 0.034, -0.028], [-0.15, 0.042, -0.031], [-0.081, 0.03, -0.028], [-0.018, 0.032, -0.027], [0.034, 0.034, -0.027]], 0.0042, detail)
    const fork = stem([[-0.005, 0.033, -0.029], [-0.027, 0.033, -0.026], [-0.049, 0.038, -0.026], [-0.064, 0.048, -0.028], [-0.071, 0.063, -0.025]], 0.0022, detail)
    const stalk = stem([[0.029, 0.029, -0.029], [0.04, 0.04, -0.024], [0.055, 0.055, -0.025]], 0.0038, detail)
    const leaves = [false, true].flatMap(back => {
      const wing = blade(0.063, detail, back).rotateZ(0.42).translate(-0.07, 0.061, -0.026)
      const tip = blade(0.079, detail, back).rotateZ(-Math.PI / 4).translate(0.053, 0.053, -0.026)
      return [place(wing, pair), tip]
    })
    return assembleFrame([
      ...sweepProfile(profile, width / 2, height / 2),
      ...[place(limb, pair), place(fork, pair), stalk, ...leaves].map(part => [0, place(part, at)] as const),
    ])
  }

  protected override createMaterials() {
    return [new GiltMaterial({
      burnishedReflections: true,
      crackle: false,
      grime: 0.4,
      roughness: {
        burnished: 0.21,
        matte: 0.38,
      },
      relief: {
        depth: 0.0005,
        height: surface => carvingByPiece(surface, {
          members: footprint => {
            // Two incised stems part and meet again along the quiet stretch between the applied sprays.
            const field = band(surface, 0.009, 0.036)
            const u = surface.along.div(surface.openingHalf.add(0.034)).mul(Math.PI)
            const bend = u.cos().mul(0.18).add(0.57)
            const split = u.mul(2).cos().oneMinus().mul(0.12)
            const chase = field.t.sub(bend).abs().sub(split).abs().smoothstep(0.013, 0.055).oneMinus()
            return float(0.00025).sub(legible(surface, chase, 0.002, footprint).sub(0.5).mul(field.inside).mul(0.00042))
          },
          others: () => float(0.00025),
          ornaments: [[1, footprint => {
            // A vein forks as the blade widens. Keeping the chase off the narrow stalk avoids a pinwheel of subpixel ridges there.
            const phase = surface.along.mul(24 * Math.PI * 2)
            const spread = surface.across.smoothstep(0.36, 0.93).mul(1.8)
            const veins = phase.add(spread).cos().max(phase.sub(spread).cos()).smoothstep(0.64, 1)
            return legible(surface, veins, 0.0028, footprint).sub(0.5).mul(surface.across.smoothstep(0.16, 0.48)).mul(0.00022).add(0.00025)
          }]],
        }),
      },
    }), new FrameWoodMaterial({timber: walnut})]
  }
}
