import type {OrnamentPoint, SheetOptions} from './ornaments.ts'
import type {BufferGeometry} from 'three/webgpu'

import {Vector3} from 'three/webgpu'

import leanNormals from './leanNormals.ts'
import {sheet} from './ornaments.ts'

/** a point of a body: the angle round its axis, 0 toward the viewer and growing to the right, and the share of the way from its lower end to its upper one */
export type BodyPoint = (angle: number, t: number) => OrnamentPoint

/**
 * A closed body standing along y, like a pumpkin, a bird’s breast or a boulder: `sides` round and `rings` high, smooth all over, poles included. Its `uv` are the shares round it, 0.5 at its back, and up it.
 */
export function body(sides: number, rings: number, at: BodyPoint, options: Omit<SheetOptions, 'asDrawn' | 'wrap'> & {cavity?: (angle: number, t: number) => number} = {}) {
  const {cavity, ...rest} = options
  const angle = (column: number) => column / sides * Math.PI * 2
  const part = sheet(sides, rings, (column, row) => at(angle(column % sides), row / rings), {
    asDrawn: true,
    wrap: true,
    ...rest,
    cavity: cavity ? (column, row) => cavity(angle(column), row / rings) : undefined,
  })
  for (const end of [0, 1]) {
    const [first, across] = [at(0, end), at(Math.PI, end)]
    if (Math.hypot(first[0] - across[0], first[1] - across[1], first[2] - across[2]) < 1e-6) {
      gather(part, first)
    }
  }
  return leanNormals(part, 0.06)
}

/** Gives all corners of a part lying on the point one normal, their average. */
function gather(part: BufferGeometry, [x, y, z]: OrnamentPoint) {
  const position = part.getAttribute('position')
  const normal = part.getAttribute('normal')
  const sum = new Vector3
  const found: Array<number> = []
  for (let i = 0; i < position.count; i++) {
    if (!(Math.abs(position.getX(i) - x) + Math.abs(position.getY(i) - y) + Math.abs(position.getZ(i) - z) < 1e-6)) {
      continue
    }
    sum.x += normal.getX(i)
    sum.y += normal.getY(i)
    sum.z += normal.getZ(i)
    found.push(i)
  }
  sum.normalize()
  for (const i of found) {
    normal.setXYZ(i, sum.x, sum.y, sum.z)
  }
}
const corner = [new Vector3, new Vector3, new Vector3] as const
/**
 * Shades a part of separate triangles by its own shape: corners in the same place share one normal wherever their faces turn by less than `angle` radians, and stay crisp where they turn further.
 */
export function creased(part: BufferGeometry, angle = 0.7) {
  const position = part.getAttribute('position')
  const normal = part.getAttribute('normal')
  const least = Math.cos(angle)
  const faces: Array<Vector3> = []
  const places = new Map<string, Array<number>>
  for (let i = 0; i < position.count; i++) {
    const key = `${Math.round(position.getX(i) * 2e5)}:${Math.round(position.getY(i) * 2e5)}:${Math.round(position.getZ(i) * 2e5)}`
    const place = places.get(key)
    if (place) {
      place.push(i)
    } else {
      places.set(key, [i])
    }
  }
  for (let i = 0; i < position.count; i += 3) {
    const [a, b, c] = corner.map((point, j) => point.fromBufferAttribute(position, i + j))
    faces.push(b.clone().sub(a).cross(c.clone().sub(a)))
  }
  const units = faces.map(face => face.clone().normalize())
  for (const place of places.values()) {
    for (const i of place) {
      const own = units[Math.floor(i / 3)]
      const sum = new Vector3
      for (const j of place) {
        if (units[Math.floor(j / 3)].dot(own) >= least) {
          sum.add(faces[Math.floor(j / 3)])
        }
      }
      sum.normalize()
      normal.setXYZ(i, sum.x, sum.y, sum.z)
    }
  }
  return leanNormals(part, 0.06)
}

/** An ellipsoid about the origin. */
export const ball = (radii: OrnamentPoint, sides: number, rings: number, options?: Parameters<typeof body>[3]) => body(sides, rings, (angle, t) => {
  const polar = (t - 0.5) * Math.PI
  const r = t === 0 || t === 1 ? 0 : Math.cos(polar)
  return [radii[0] * r * Math.sin(angle), radii[1] * Math.sin(polar), radii[2] * r * Math.cos(angle)]
}, options)

/** Lets a shader tell the copies of a part placed several times over apart: puts up to three numbers into the attributes a frame’s ornaments leave free, `reach`, `cavity` and `openingHalf`, by the index of the copy. */
export function numbered(part: BufferGeometry, copies: number, values: (copy: number) => readonly [reach: number, cavity: number, openingHalf: number]) {
  const shape = part.getAttribute('frameShape')
  const each = shape.count / copies
  for (let copy = 0; copy < copies; copy++) {
    const [reach, cavity, openingHalf] = values(copy)
    for (let i = copy * each; i < (copy + 1) * each; i++) {
      shape.setY(i, reach)
      shape.setZ(i, cavity)
      shape.setW(i, openingHalf)
    }
  }
  return part
}
