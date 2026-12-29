import type {PlanePoint} from '../lib/ornaments.ts'

import hsl from 'okhsl'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'
import {hinoki} from 'wood-materials/timbers.ts'

import {insetPolygon} from '#src/lib/geometry.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, middles, ornament, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import FrameWoodMaterial from '../lib/materials/FrameWoodMaterial.ts'
import {fitRepeats, triangles} from '../lib/ornaments.ts'

const imageDepth = -0.058
const wood = 0
const ground = 1
/** The slats sit below the rails, in front of a dark backing visible between them. */
const lattice = {
  from: 0.014,
  to: 0.078,
  face: -0.044,
  bed: -0.053,
  halfSlat: 0.0016,
}
const middle = (lattice.from + lattice.to) / 2
const profile = FrameProfile.from([-0.005, imageDepth], wood)
  .line(-0.005, -0.042)
  .line(lattice.from, -0.042)
  .line(lattice.from, lattice.bed)
  .line(lattice.to, lattice.bed, {material: ground})
  .line(lattice.to, -0.042, {material: wood})
  .line(0.092, -0.042)
  .line(0.092, frameBack)
  .line(-0.005, frameBack)
/**
 * A mitered panel of triangular kumiko. Three spokes from each triangle’s corners meet in the middle.
 * Tessellate the wood *around* the holes rather than crossing individual solid sticks. The joins then share edges and don’t z-fight.
 */
function panel(halfLength: number, cells: number, eased: boolean) {
  const positions: Array<number> = []
  const coordinates: Array<number> = []
  const at = (column: number, out: boolean): PlanePoint => {
    const r = out ? lattice.to : lattice.from
    return [(column / cells * 2 - 1) * (halfLength + r), r - middle]
  }
  const hole = (outer: readonly [PlanePoint, PlanePoint, PlanePoint]) => {
    const rim = insetPolygon(outer, lattice.halfSlat)
    const wall = eased ? insetPolygon(outer, lattice.halfSlat + 0.00055) : rim
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3
      const [x, y] = outer[i]
      const dx = outer[j][0] - x
      const dy = outer[j][1] - y
      const length = Math.hypot(dx, dy)
      // Each slat takes its grain along its own edge, including the edges along its hole.
      const vertex = ([px, py]: PlanePoint, z: number) => {
        positions.push(px, py, z)
        coordinates.push(((px - x) * dx + (py - y) * dy) / length + x, ((py - y) * dx - (px - x) * dy) / length + z)
      }
      const quad = (a: PlanePoint, b: PlanePoint, c: PlanePoint, d: PlanePoint, z0: number, z1: number) => {
        vertex(a, z0)
        vertex(b, z0)
        vertex(c, z1)
        vertex(a, z0)
        vertex(c, z1)
        vertex(d, z1)
      }
      quad(outer[i], outer[j], rim[j], rim[i], lattice.face, lattice.face)
      const lip = lattice.face - (eased ? 0.00055 : 0)
      if (eased) {
        quad(rim[i], rim[j], wall[j], wall[i], lattice.face, lip)
      }
      quad(wall[i], wall[j], wall[j], wall[i], lip, lattice.bed - 0.0002)
    }
  }
  const split = (a: PlanePoint, b: PlanePoint, c: PlanePoint) => {
    const center = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3] as const
    hole([a, b, center])
    hole([b, c, center])
    hole([c, a, center])
  }
  for (let cell = 0; cell < cells; cell++) {
    split(at(cell, false), at(cell + 1, false), at(cell + 0.5, true))
    if (cell > 0) {
      split(at(cell - 0.5, true), at(cell, false), at(cell + 0.5, true))
    }
  }
  // Half cells complete the strip at the miters; both members share the slat across the joint.
  hole([at(0, true), at(0, false), at(0.5, true)])
  hole([at(cells - 0.5, true), at(cells, false), at(cells, true)])
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(coordinates, 2))
  return ornament(geometry, {ownUv: true})
}
/** Two parents of three holes per repeat; the two end triangles have one hole each instead of three between them. */
const trianglesPerHole = 12
const holesPerRepeat = 6
/** A hinoki frame set with a band of kumiko, slats fitted into the hemp-leaf pattern over a dark ground. */
export default class KumikoFrame extends PortraitFrame {
  override readonly description = 'A frame from a Japanese joiner for the long way round: plain stiles of pale hinoki with crisp square arrises, between them a recessed band of kumiko, thin slats fitted without nails into the asanoha hemp-leaf pattern, over a dark ground that shows through the gaps.'
  override readonly front = profile.front
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(84, 41, 79.6)
  override readonly title = 'Kumiko asanoha'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const moulding = sweepProfile(profile, halfWidth, halfHeight)
    const fixed = moulding.values().reduce((sum, part) => sum + triangles(part), 0)
    // The half cells at each end leave one hole fewer per member. Choose the spacing once from the standard budget, easing only the arrises in Cinematic.
    const pitch = (lattice.to - lattice.from) * 2 / Math.sqrt(3)
    const limit = Math.floor((frameTriangleBudget - fixed + 4 * trianglesPerHole) / (2 * holesPerRepeat * trianglesPerHole))
    const [across, vertical] = fitRepeats(width + 2 * middle, height + 2 * middle, pitch, limit)
    const eased = frameDetail(budget) > 1
    const [top, right, bottom, left] = middles(halfWidth, halfHeight, middle, 0)
    return assembleFrame([
      ...moulding,
      [wood, place(panel(halfWidth, across, eased), [top, bottom])],
      [wood, place(panel(halfHeight, vertical, eased), [right, left])],
    ])
  }

  protected override createMaterials() {
    return [
      new FrameWoodMaterial({
        timber: hinoki,
        roughness: 0.6,
        grime: 0.2,
      }),
      new FrameWoodMaterial({
        timber: {
          ...hinoki,
          color: hinoki.color.stained(hsl.integer(78, 20, 33)),
        },
        roughness: 0.88,
      }),
    ]
  }
}
