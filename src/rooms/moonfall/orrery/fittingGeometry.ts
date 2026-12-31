import type {GalleryMetalFinish} from '#src/lib/materials/metals.ts'
import type {Section} from './section.ts'
import type WallFinish from './WallFinish.ts'
import type {BufferGeometry} from 'three/webgpu'

import {CylinderGeometry, ExtrudeGeometry, Shape} from 'three/webgpu'

import lowerGallery from '#src/lib/gallery/lowerGallery.ts'
import moonfallWallLeds, {wallLedHousing} from '#src/lib/gallery/moonfall/fixtures.ts'
import RevolvedProfileGeometry from '#src/lib/gallery/RevolvedProfileGeometry.ts'
import {dropTriangles, mergeParts} from '#src/lib/geometry.ts'

export type Fittings = {
  body: Array<BufferGeometry>
  glass: Array<BufferGeometry>
  rim: Array<BufferGeometry>
}
/** the finish of the walls, its bright metal and the lamps beside their doors */
export type WallDesign = {
  accent: GalleryMetalFinish
  Face: new () => WallFinish
  sconce: (parts: Fittings) => void
}

/** How far the escutcheon stands off the wall, shared with the shader that inlays it. */
export const plateDepth = 0.065

/** A chamfered back plate with clipped corners. Depths on the sconces are measured from the finished face of the wall. */
export function plate(width: number, height: number, back: number, front: number, clip: number, bevel = 0.003) {
  const x = width / 2 - bevel
  const y = height / 2 - bevel
  const shape = new Shape
  shape.moveTo(x, -y + clip)
  shape.lineTo(x, y - clip)
  shape.lineTo(x - clip, y)
  shape.lineTo(clip - x, y)
  shape.lineTo(-x, y - clip)
  shape.lineTo(-x, clip - y)
  shape.lineTo(clip - x, -y)
  shape.lineTo(x - clip, -y)
  shape.closePath()
  const part = new ExtrudeGeometry(shape, {
    depth: front - back - 2 * bevel,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
  })
  part.translate(0, 0, back + bevel)
  // Its entire back sits on the plate behind it or the wall.
  return dropTriangles(part, (a, b, c) => Math.max(a.z, b.z, c.z) < back + 1e-6)
}

/** Turned cup on the vertical axis of a light tube. */
export function sleeve(radius: number, length: number, y: number, z: number) {
  const cup = new CylinderGeometry(radius, radius, length, 16)
  return cup.translate(0, y, z)
}

/** A rod, open at both ends where it meets the cups. */
export function rod(radius: number, length: number, x: number, y: number, z: number) {
  const tube = new CylinderGeometry(radius, radius, length, 20, 1, true)
  return tube.translate(x, y, z)
}

/** Batch all four fixtures and the cove below the beam ends by finish, in room coordinates. The crown is square in plan and stays clear of the mirror and beams. */
export function fittings({sconce, section: {crown}}: WallDesign & {section: Section}) {
  const half = lowerGallery.moonfall.size[0] / 2
  const molding = new RevolvedProfileGeometry(crown.map(([front, y]) => [half - front, y]), {sides: 4})
  const pieces: Fittings = {
    body: [molding],
    rim: [],
    glass: [],
  }
  const fixture: Fittings = {
    body: [],
    rim: [],
    glass: [],
  }
  sconce(fixture)
  for (const key of ['body', 'rim', 'glass'] as const) {
    const master = mergeParts(fixture[key])
    for (const {position, rotation} of moonfallWallLeds) {
      const copy = master.clone().translate(0, 0, -wallLedHousing.depth / 2).rotateY(rotation).translate(...position)
      pieces[key].push(copy)
    }
    master.dispose()
  }
  const parts = {
    body: mergeParts(pieces.body),
    rim: mergeParts(pieces.rim),
    glass: mergeParts(pieces.glass),
  }
  return {
    ...parts,
    dispose() {
      for (const part of Object.values(parts)) {
        part.dispose()
      }
    },
  }
}
