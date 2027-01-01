import type {BufferGeometry} from 'three/webgpu'

import {wallFace} from '#src/lib/gallery/architectureDimensions.ts'
import floorSlabGeometry from '#src/lib/gallery/floorSlabGeometry.ts'
import panelGuard from '#src/lib/gallery/railings/panelGuard.ts'
import salon, {salonCeiling} from '#src/lib/gallery/salon.ts'
import salonLantern, {salonLanternBase} from '#src/lib/gallery/salonLantern.ts'
import {salonMezzanine, salonWellEdge} from '#src/lib/gallery/salonMezzanine.ts'
import salonRosette from '#src/lib/gallery/salonRosette.ts'
import {mergeParts} from '#src/lib/geometry.ts'

import scallop from './scallop.ts'

type Point = readonly [x: number, z: number]

/** Around the middle of the room, or of `center`. */
const rectangle = ([width, depth]: readonly [number, number], [x, z]: Point = [0, 0]): Array<Point> => [[x - width / 2, z - depth / 2], [x + width / 2, z - depth / 2], [x + width / 2, z + depth / 2], [x - width / 2, z + depth / 2]]
/** A course round the well between two distances from its edge, negative ones over the well, from `bottom` up by `height`. */
const wellCourse = (inner: number, outer: number, bottom: number, height: number) => floorSlabGeometry(salonWellEdge(outer), bottom, height, [salonWellEdge(inner)])
/** how wide the molded ring round the well is under the ceiling */
const ringWidth = 0.3
/** the molded border along the ground floor’s walls: how far in from their faces, its width and depth, as on the ceiling upstairs */
const [borderInset, borderWidth, borderDepth] = salonLantern.border
/** the bands from the ring to the border: their width and depth */
const [bandWidth, bandDepth] = salonLantern.bay.band
/** the radius of the gilt rosettes in the corners of the ceiling and of those in the middles of its sides */
const rosettes = [0.44, 0.34] as const

/**
 * The Salon’s upper story as merged meshes by material, relative to the room’s middle at the ground floor’s level: the stucco ceiling over the ground floor with the moldings round its well, their gilding, the deck, the stone curb round the well and the guard on it.
 */
export default class MezzanineGeometry {
  /** the stone curb round the well that carries the guard, flush with the deck, and the two courses on its face */
  readonly curb: BufferGeometry
  /** the floor of the walks, from the curb out to the center lines of the walls */
  readonly deck: BufferGeometry
  /** the gilding of the moldings and the ceiling */
  readonly gilt: BufferGeometry
  readonly guard: {
    frame: BufferGeometry
    handrail: BufferGeometry
    /** the gilt scallops in its panels */
    shells: BufferGeometry
  }
  readonly stucco: BufferGeometry

  constructor() {
    const {chamfer, curb, floorY, guard, halfX, halfZ, size, soffitY, well} = salonMezzanine
    const slabTop = soffitY + salonCeiling.thickness
    this.deck = floorSlabGeometry(rectangle(size), slabTop, floorY - slabTop, [salonWellEdge(curb)])
    this.curb = mergeParts([
      wellCourse(0, curb, slabTop, floorY - slabTop),
      wellCourse(-0.045, 0, floorY - 0.1, 0.07),
      wellCourse(-0.025, 0, floorY - 0.27, 0.04),
    ])
    const border: Point = [salon.size[0] / 2 - wallFace - borderInset, salon.size[1] / 2 - wallFace - borderInset]
    const inner: Point = [border[0] - borderWidth, border[1] - borderWidth]
    const ring: Point = [halfX + ringWidth, halfZ + ringWidth]
    const band = (extent: readonly [number, number], center: Point) => floorSlabGeometry(rectangle(extent, center), soffitY - bandDepth, bandDepth)
    const sides = [-1, 1]
    const corners = sides.flatMap(x => sides.map(z => [x, z] as const))
    const [halfWidth, halfDepth] = [size[0] / 2, size[1] / 2]
    const [facade] = salonLantern.attic
    this.stucco = mergeParts([
      floorSlabGeometry(rectangle(salon.size), soffitY, salonCeiling.thickness, [well]),
      // The ring under the well’s edge in two steps, the inner one deeper, like the one round the lantern’s opening.
      wellCourse(0, ringWidth * 0.55, soffitY - 0.1, 0.1),
      wellCourse(ringWidth * 0.35, ringWidth, soffitY - 0.06, 0.06),
      // The border along the walls, and bands from where the well’s clipped corners begin, which divide the ceiling into a field for each of its corners and sides.
      floorSlabGeometry(rectangle([border[0] * 2, border[1] * 2]), soffitY - borderDepth, borderDepth, [rectangle([inner[0] * 2, inner[1] * 2])]),
      ...corners.map(([x, z]) => band([inner[0] - ring[0], bandWidth], [x * (inner[0] + ring[0]) / 2, z * (halfZ - chamfer)])),
      ...corners.map(([x, z]) => band([bandWidth, inner[1] - ring[1]], [x * (halfX - chamfer), z * (inner[1] + ring[1]) / 2])),
      // The outside of the walls, over the roofs round it up to the attic. In the west, the Lobby’s picture wall stands in front of it.
      floorSlabGeometry([[-halfWidth, -halfDepth - facade], [halfWidth + facade, -halfDepth - facade], [halfWidth + facade, halfDepth + facade], [-halfWidth, halfDepth + facade], [-halfWidth, halfDepth], [halfWidth, halfDepth], [halfWidth, -halfDepth], [-halfWidth, -halfDepth]], slabTop, salonLanternBase - salonLantern.attic[1] - slabTop),
    ])
    const {bead} = salonLantern
    const [cornerRadius, sideRadius] = rosettes
    // In the middle of each field: the corners’ reach from the well’s clipped corner out to the border’s.
    const fieldX = (halfX - chamfer / 2 + inner[0]) / 2
    const fieldZ = (halfZ - chamfer / 2 + inner[1]) / 2
    const sideX = (ring[0] + inner[0]) / 2
    const sideZ = (ring[1] + inner[1]) / 2
    this.gilt = mergeParts([
      wellCourse(-bead * 0.4, bead * 0.6, soffitY - 0.1 - bead * 0.7, bead),
      wellCourse(-0.02, 0.01, floorY - 0.155, 0.022),
      ...corners.map(([x, z]) => salonRosette([x * fieldX, z * fieldZ], soffitY, cornerRadius)),
      ...corners.map(([x, z]) => salonRosette([x * sideX, z * (halfZ - chamfer) / 2], soffitY, sideRadius)),
      ...sides.map(z => salonRosette([0, z * sideZ], soffitY, sideRadius)),
    ])
    const shell = scallop()
    const {frame, handrail, panels} = panelGuard({
      closed: true,
      floorY,
      height: guard.height,
      line: salonWellEdge(guard.inset),
      panel: shell,
    })
    shell.dispose()
    this.guard = {
      frame: mergeParts(frame),
      handrail: mergeParts(handrail),
      shells: mergeParts(panels),
    }
  }

  dispose() {
    for (const geometry of [this.curb, this.deck, this.gilt, this.stucco, ...Object.values(this.guard)]) {
      geometry.dispose()
    }
  }
}
