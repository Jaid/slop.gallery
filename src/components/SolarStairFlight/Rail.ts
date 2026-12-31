import type StairFlight from '#src/lib/gallery/stairs/StairFlight.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Material} from 'three/webgpu'

import {BufferGeometry, Quaternion, Vector3} from 'three/webgpu'

import {wallFace} from '#src/lib/gallery/architectureDimensions.ts'
import RevolvedProfileGeometry from '#src/lib/gallery/RevolvedProfileGeometry.ts'
import {mergeParts} from '#src/lib/geometry.ts'

// Only a handful of different dies. Cut each once, then stamp out copies.
const dies = new Map<string, BufferGeometry>

/** A turning about +z, from back to front. Dimensions here and on the shop drawings are in millimeters. */
export function turn(sides: number, profile: Array<[depth: number, radius: number]>) {
  const die = dies.getOrInsertComputed(`${sides}:${profile.join()}`, () => {
    const apothem = Math.cos(Math.PI / sides)
    const turning = new RevolvedProfileGeometry(profile.toReversed().map(([depth, radius]) => [radius * apothem, depth]), {sides})
    return turning.rotateX(Math.PI / 2)
  })
  const part = new BufferGeometry
  return part.copy(die)
}

/** A mirror image of the part along x or z, wound the right way round again, so its mesh keeps a positive scale for the `StaticBatch`. */
export function mirrored(part: BufferGeometry, axis: 'x' | 'z') {
  const reflected = part.clone().scale(axis === 'x' ? -1 : 1, 1, axis === 'z' ? -1 : 1)
  const index = reflected.index!.array
  for (let i = 0; i < index.length; i += 3) {
    const first = index[i]
    index[i] = index[i + 2]
    index[i + 2] = first
  }
  return reflected
}
const up = new Vector3(0, 1, 0)

/** Fit a pair to the two walls. One draw per finish, shared further by the room’s StaticBatch. */
export function fitRails(flight: StairFlight, build: (rail: Rail) => void) {
  const rail = new Rail(flight)
  build(rail)
  const wall = flight.width / 2 - wallFace
  const place = (parts: Array<BufferGeometry>) => mergeParts(parts).scale(0.001, 0.001, 0.001).translate(0, 0, -wall)
  const meshes = Array.from(rail.parts, ([material, parts]) => {
    const left = place(parts.map(({part}) => part))
    const right = mirrored(parts.some(({part, other}) => part !== other) ? place(parts.map(({other}) => other)) : left, 'z')
    return {
      material,
      geometry: mergeParts([left, right]),
    }
  })
  const capsules = [-1, 1].flatMap(side => {
    const locate = ([x, y, z]: Vec3) => new Vector3(x / 1000, y / 1000, side * (wall - z / 1000))
    return rail.capsules.map(({from, to, radius}) => {
      const a = locate(from)
      const b = locate(to)
      const rotation = new Quaternion
      return {
        half: a.distanceTo(b) / 2,
        radius: radius / 1000,
        position: a.clone().lerp(b, 0.5),
        quaternion: rotation.setFromUnitVectors(up, b.sub(a).normalize()),
      }
    })
  })
  return {
    meshes,
    capsules,
    dispose() {
      for (const {geometry} of meshes) {
        geometry.dispose()
      }
    },
  }
}

/** One side, x down the rake, y normal to it and z out from the paper. */
export class Rail {
  readonly capsules: Array<{
    from: Vec3
    radius: number
    to: Vec3
  }> = []
  readonly length: number
  /** what is made of each material, for the left wall and, still to be mirrored, for the right one */
  readonly parts = new Map<Material, Array<{
    other: BufferGeometry
    part: BufferGeometry
  }>>

  constructor(readonly flight: StairFlight) {
    this.length = Math.hypot(flight.length, flight.end[1] - flight.start[1]) * 1000
  }

  /** The returns carry both ends. Keep the intermediate supports less than 1.8 m apart. */
  get supports() {
    const inset = this.length > 4000 ? 510 : 920
    const bays = Math.ceil((this.length - 2 * inset) / 1800)
    return Array.from({length: bays + 1}, (_, i) => inset + i * (this.length - 2 * inset) / bays)
  }

  /** Adds a part to both rails. The right one is a mirror image of the left one, so a part that has to read the same on both, like a face, hands in its own mirror image as `other`. */
  add(material: Material, part: BufferGeometry, other = part) {
    this.parts.getOrInsertComputed(material, () => []).push({
      part,
      other,
    })
  }

  /** The continuous grip and its returns, without little steps at the joints to catch on. */
  solid(radius: number, ...points: Array<Vec3>) {
    for (let i = 1; i < points.length; i++) {
      this.capsules.push({
        from: points[i - 1],
        to: points[i],
        radius,
      })
    }
  }
}
