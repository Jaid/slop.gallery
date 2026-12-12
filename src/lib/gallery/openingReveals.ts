import type {Wall} from '../placement/wallGeometry.ts'
import type {BufferGeometry, Material} from 'three/webgpu'

import {BufferAttribute, Vector3} from 'three/webgpu'

import {openingBottom, openingTop} from '../placement/wallGeometry.ts'
import {openingCasingFronts, openingPlinth, wallFace} from './architectureDimensions.ts'
import {sliceGeometry} from './CurvedBoxGeometry.ts'

export type OpeningLining = {
  /** Where the lining ends inside the casing of a straight, level wall, as a share of the distance from the wall’s center line to the casing’s front. By default it ends at the wall face. */
  casingReach?: number
  material: Material
}

type LinedWall = Pick<Wall, 'curveRadius' | 'holes' | 'slope' | 'trimStyle'>

const a = new Vector3
const b = new Vector3
const c = new Vector3
const normal = new Vector3
const facing = new Vector3
/**
 * Copies a wall’s surface in the wall’s own frame, grouping its triangles by material: the wall faces first, then the reveals that face across the openings.
 * With a `casingReach`, takes the trim instead and cuts its reveals where the lining gives way to the casing’s own finish.
 * A round wall’s face looks toward the center of its bend wherever it has turned round it, and its openings are measured along its curve.
 */
export default function withOpeningReveals(surface: BufferGeometry, wall: LinedWall, casingReach?: number) {
  const geometry = surface.clone()
  const cut = casingReach === undefined ? undefined : cutLining(geometry, wall, casingReach)
  const position = geometry.getAttribute('position')
  const source = geometry.index ? [...geometry.index.array] : Array.from({length: position.count}, (_, index) => index)
  const radius = wall.curveRadius
  const faces: Array<number> = []
  const reveals: Array<number> = []
  for (let index = 0; index < source.length; index += 3) {
    const corners = [source[index], source[index + 1], source[index + 2]] as const
    a.fromBufferAttribute(position, corners[0])
    b.fromBufferAttribute(position, corners[1])
    c.fromBufferAttribute(position, corners[2])
    const x = (a.x + b.x + c.x) / 3
    const y = (a.y + b.y + c.y) / 3
    const z = (a.z + b.z + c.z) / 3
    normal.subVectors(c, b).cross(a.sub(b)).normalize()
    // In the wall’s frame, x runs along it at its middle, z into the room, and its bend centers at z = radius.
    const u = radius ? Math.atan2(x / radius, 1 - z / radius) * radius : x
    if (radius) {
      facing.set(-x, 0, radius - z).normalize().multiplyScalar(Math.sign(radius))
    } else {
      facing.set(0, 0, 1)
    }
    const lining = Math.abs(normal.dot(facing)) < 0.5 && wall.holes?.some(hole => {
      if (!cut) {
        return Math.abs(u - hole.u) <= hole.width / 2 + 1e-3 && y <= hole.height + 1e-3
      }
      // The outside of a casing faces across the wall too. Test the actual arch, not just its bounding rectangle.
      const depth = !hole.bottom && y < openingPlinth.height ? cut.plinth : cut.casing
      return hole.casing !== false && z <= depth && y <= openingTop(hole, u, 1e-3) && y >= openingBottom(hole, u) - 1e-3
    })
    ;(lining ? reveals : faces).push(...corners)
  }
  const indices = [...faces, ...reveals]
  geometry.setIndex(new BufferAttribute(position.count > 65_535 ? Uint32Array.from(indices) : Uint16Array.from(indices), 1))
  geometry.clearGroups()
  geometry.addGroup(0, faces.length, 0)
  geometry.addGroup(faces.length, reveals.length, 1)
  return geometry
}

/** Cut the casing at the end of its lining. The plinth stands farther out than the jamb it carries, so the cut steps out there too. */
function cutLining(geometry: BufferGeometry, wall: LinedWall, reach: number) {
  const plain = wall.trimStyle === 'plain'
  const casing = openingCasingFronts[plain ? 'plain' : 'classic'] * reach
  if (wall.curveRadius || wall.slope || !(casing > wallFace && reach <= 1)) {
    throw new RangeError('A casing lining runs from a straight, level wall’s face to at most the front of its casing.')
  }
  // Slicing respects the trim’s draw range. Its hidden back stays in the cached solid for collision only.
  const plinth = plain ? casing : openingPlinth.front * reach
  if (!plain) {
    sliceGeometry(geometry, 1, [openingPlinth.height])
  }
  sliceGeometry(geometry, 2, [casing, plinth])
  return {
    casing,
    plinth,
  }
}
