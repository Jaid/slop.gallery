import type {Size} from './plan.ts'
import type {BufferGeometry} from 'three/webgpu'

import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {BoxGeometry, Matrix4, ShapeUtils, Vector2, Vector3} from 'three/webgpu'

import {insetPolygon, mergeParts} from '#src/lib/geometry.ts'

import {colliderGeometry} from '../architecture.ts'
import {wallFace, wallTop} from '../architectureDimensions.ts'
import TriangleSoup from '../TriangleSoup.ts'
import vesperCeiling from '../vesperCeiling.ts'
import {arcade} from './plan.ts'

export const sides = [-1, 1]
export const underside = wallTop - 0.01
export const faces = ([x, z]: Size): Size => [x / 2 - wallFace, z / 2 - wallFace]

/** A horizontal outline, clockwise on the plan. */
type Loop = ReadonlyArray<Size>

export function beam(a: Vector3, b: Vector3, width: number, height: number, toward: Vector3) {
  const along = b.clone().sub(a).normalize()
  const across = along.clone().cross(toward).normalize()
  const basis = new Matrix4
  basis.makeBasis(along, across.clone().cross(along), across).setPosition(a.clone().lerp(b, 0.5))
  const box = new BoxGeometry(a.distanceTo(b), height, width)
  return box.applyMatrix4(basis)
}
export const rectangle = ([x, z]: Size) => [[-x, -z], [x, -z], [x, z], [-x, z]] as const
export const circle = (radius: number, count: number, z: number, x = 0): Loop => Array.from({length: count}, (_, i) => {
  const t = i * Math.PI * 2 / count
  return [x + radius * Math.cos(t), z + radius * Math.sin(t)]
})
/** `shoes` are the iron fittings that stand out far enough to be bumped into; the `trim` is of the same iron, but too fine for that. */
export type Pieces = Record<'bars' | 'bridge' | 'gilt' | 'glass' | 'shoes' | 'trim', Array<BufferGeometry>>
/** The outline moves inward and up. Where the run has a normal [inward, upward] at both ends, it shades smooth. */
type Section = ReadonlyArray<readonly [inset: number, y: number, inward?: number, up?: number]>

/** On a circular run, smooth the normals around the ring, without softening the edges along its section. */
export function sweep(loop: Loop, section: Section, round = false) {
  const soup = new TriangleSoup
  const radial = round ? loop.map((_, i) => {
    const [x, z] = loop[(i + loop.length - 1) % loop.length]
    const [u, v] = loop[(i + 1) % loop.length]
    const n = new Vector3(z - v, 0, u - x)
    return n.normalize()
  }) : undefined
  const rings = section.map(([offset]) => insetPolygon(loop, offset))
  for (const [i, [x, z]] of loop.entries()) {
    const next = (i + 1) % loop.length
    const [u, v] = loop[next]
    const inward = new Vector3(z - v, 0, u - x)
    inward.normalize()
    for (let k = 1; k < rings.length; k++) {
      const [a, b, na] = section[k - 1]
      const [c, d, nc] = section[k]
      const corner = (ring: number, end: number) => {
        const [px, pz] = rings[ring][end]
        const [, y, ni, ny] = section[ring]
        const side = (radial?.[end] ?? inward).clone()
        const normal = na === undefined || nc === undefined ? side.multiplyScalar(d - b).setY(a - c).normalize() : side.multiplyScalar(ni!).setY(ny!)
        return soup.add(new Vector3(px, y, pz), normal, [px, pz])
      }
      soup.quad(corner(k - 1, i), corner(k - 1, next), corner(k, next), corner(k, i))
    }
  }
  return soup.toGeometry()
}

/** A raised fillet with light-catching arrises. */
export function fillet(loop: Loop, offset: number, width: number, y: number, height: number, round = false) {
  const bevel = Math.min(width * 0.22, height * 0.45)
  const left = offset - width / 2
  const right = left + width
  return sweep(loop, [[left, y + height], [left, y + bevel], [left + bevel, y], [right - bevel, y], [right, y + bevel], [right, y + height], [left, y + height]], round)
}

/** A shallow inlay, with both edges let into a solid ground. */
export function inlay(loop: Loop, offset: number, width: number, y: number, height: number, round = false) {
  return sweep(loop, [[offset - width * 0.67, y + height], [offset - width * 0.42, y], [offset + width * 0.42, y], [offset + width * 0.67, y + height]], round)
}

/** A single closed casting. Both shoulders return on top just below the walk; no separate infill, not even a seam at the setback. The last station of the profile is the start of the deck. */
export function shell(walls: ReturnType<typeof rectangle>, profile: Section, flare: number) {
  const [offset, y] = profile.at(-1)!
  const {half, sill} = arcade
  const [outerX, outerZ] = walls[2]
  if (half[0] + flare >= outerX - offset || half[1] + flare >= outerZ - offset) {
    throw new RangeError('The Vesper’s ceiling needs a band of plaster on all four sides of its glasshouse.')
  }
  const hole = rectangle(half)
  const {setback} = vesperCeiling
  const back = [
    sweep(walls, [[setback, sill], [setback, wallTop - 0.002], [0, wallTop - 0.002], [0, underside]]),
    deck(insetPolygon(walls, setback), [hole], sill, 1),
  ]
  const lining = [
    sweep(walls, [[0, underside], ...profile]),
    deck(insetPolygon(walls, offset), [insetPolygon(hole, -flare)], y, -1),
    sweep(hole, [[-flare, y], [0, sill]]),
  ]
  return {
    back,
    lining,
  }
}

/** Physics shares the actual visible triangles of the plaster, the arches with their shoes and the glass. Leave the fine applied ornament and the glazing bars out of the contact surface. */
export function finish({back, lining}: ReturnType<typeof shell>, parts: Pieces) {
  const bridge = mergeParts(parts.bridge)
  const glass = mergeParts(parts.glass)
  const soffit = mergeParts(lining)
  const shoes = mergeParts(parts.shoes)
  // Borrow the indexed render meshes instead of building a second set for physics.
  const skin = mergeGeometries([soffit, bridge, glass, shoes])
  let collision: ReturnType<typeof colliderGeometry>
  try {
    collision = colliderGeometry(skin)
  } finally {
    skin.dispose()
  }
  const plaster = mergeParts([...back, soffit])
  const gilt = mergeParts(parts.gilt)
  const bars = mergeParts(parts.bars)
  const trim = mergeParts([...parts.trim, shoes])
  return {
    plaster,
    bridge,
    glass,
    gilt,
    bars,
    trim,
    collision,
    dispose() {
      for (const part of [plaster, bridge, glass, gilt, bars, trim]) {
        part.dispose()
      }
    },
  }
}

function deck(loop: Loop, holes: Array<Loop>, y: number, up: number) {
  const soup = new TriangleSoup
  const contour = (points: Loop) => points.map(([x, z]) => {
    soup.add(new Vector3(x, y, z), new Vector3(0, up, 0), [x, z])
    return new Vector2(x, z)
  })
  const triangles = ShapeUtils.triangulateShape(contour(loop), holes.map(contour))
  for (const [a, b, c] of triangles) {
    soup.triangle(a, b, c)
  }
  return soup.toGeometry()
}
