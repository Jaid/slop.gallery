import type Carving from './Carving.ts'
import type {CarvedHull} from './Carving.ts'
import type {Vector3} from 'three/webgpu'

import {enclosedVolume} from './Carving.ts'
import {middle, v} from './sections.ts'

/** What is cut into a skin or stands out of it. */
export type Relief = {
  /** how far the skin stands out at a place, negative where it is cut */
  at: (place: Vector3) => number
  /** how large a face may be around a place, from its middle to its corners */
  grain: (place: Vector3) => number
}
type Face = {
  loop: Array<number>
  zone: string
}

/** names an edge by its ends, whichever way it is passed */
const keyOf = (a: number, b: number) => Math.min(a, b) * 2 ** 26 + Math.max(a, b)
/** Moves the points of a skin in or out, square to it. */
const emboss = (points: ReadonlyArray<Vector3>, indices: ReadonlyArray<number>, relief: Relief) => {
  const heights = points.map(point => relief.at(point))
  const normals = new Map<number, Vector3>
  const turn = Math.sign(enclosedVolume(points, indices))
  for (let i = 0; i < indices.length; i += 3) {
    const face = indices.slice(i, i + 3)
    if (face.every(corner => heights[corner] === 0)) {
      continue
    }
    const [a, b, c] = face.map(corner => points[corner])
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).multiplyScalar(turn)
    for (const corner of face) {
      normals.getOrInsertComputed(corner, () => v(0, 0, 0)).add(normal)
    }
  }
  return points.map((point, i) => (normals.has(i) ? point.clone().addScaledVector(normals.get(i)!.normalize(), heights[i]) : point))
}

/** A coarse closed cage that rounds itself off by Catmull–Clark subdivision, for limbs that branch. Its faces keep their zone, each of which becomes one collider, so there is air between adjoining fingers. A collider is convex, so a hollow only stays open if each of its panels is a zone of its own. */
export default class Cage {
  constructor(private readonly points: Array<Vector3> = [], private readonly faces: Array<Face> = []) {}

  /** where a corner of the cage is */
  at(vertex: number) {
    return this.points[vertex]
  }

  /** Subdivides the cage and adds it to the stone. Its vertices already lie on the surface that endless subdivision would lead to. A single subdivision does in realtime, and every further one doubles the detail. The colliders always come from the first. Returns them by zone along with the skin they come from, for whatever is set onto it. A `relief` only shows in what is drawn, whose faces it divides further where it needs them. */
  carve(stone: Carving, {crease, relief}: {
    crease?: number
    relief?: Relief
  } = {}) {
    const coarse = this.refine()
    let cage = coarse
    for (let detail = 1; detail < stone.detail; detail *= 2) {
      cage = cage.refine()
    }
    if (relief) {
      const {indices, points} = cage.divide(relief)
      stone.part(emboss(points, indices, relief), indices, crease)
    } else {
      stone.part(cage.settled(), cage.triangles(), crease)
    }
    const points = coarse.settled()
    const hulls = new Map<string, CarvedHull>
    for (const [zone, patch] of Map.groupBy(coarse.faces, face => face.zone)) {
      const cloud = [...new Set(patch.flatMap(face => face.loop))].map(i => points[i])
      // Fans to its center close the patch where it borders on others.
      const center = middle(cloud)
      let volume = 0
      for (const {loop} of patch) {
        const [a, b, c, d] = loop.map(i => points[i].clone().sub(center))
        volume += a.dot(b.cross(c)) + a.dot(c.cross(d))
      }
      stone.collider(cloud, Math.abs(volume) / 6)
      hulls.set(zone, stone.hulls.at(-1)!)
    }
    // The fans leave out a third of every stretch of a limb, the cones toward its open ends.
    const indices = coarse.triangles()
    const missing = Math.abs(enclosedVolume(points, indices)) / hulls.values().reduce((sum, hull) => sum + hull.volume, 0)
    for (const hull of hulls.values()) {
      hull.volume *= missing
    }
    return {
      hulls,
      skin: {
        indices,
        points,
      },
    }
  }

  face(loop: Array<number>, zone: string) {
    this.faces.push({
      loop,
      zone,
    })
  }

  join(a: Array<number>, b: Array<number>, zone: string, skip: Array<number> = []) {
    for (let i = 0; i < a.length; i++) {
      if (skip.includes(i)) {
        continue
      }
      const j = (i + 1) % a.length
      this.face([a[i], a[j], b[j], b[i]], zone)
    }
  }

  vertex(point: Vector3) {
    return this.points.push(point) - 1
  }

  /** Goes on with the subdivision only around a relief, face by face, until they are as small as it asks for. Where a face borders on smaller ones, it takes over their corners, so the skin stays closed. */
  private divide(relief: Relief) {
    const points = this.settled()
    /** the vertex in the middle of a divided edge */
    const halves = new Map<number, number>
    const isRough = ({loop}: Face) => {
      const corners = loop.map(i => points[i])
      const center = middle(corners)
      return corners.some(corner => corner.distanceTo(center) > relief.grain(center))
    }
    const done: Array<Array<Face>> = []
    let cage = new Cage(this.points, this.faces)
    let open = this.faces
    while (open.length > 0) {
      const sorted = Map.groupBy(open, isRough)
      done.push(sorted.get(false) ?? [])
      const rough = sorted.get(true) ?? []
      // The faces around them shape the edge of what is divided.
      const inner = new Set(rough)
      const touched = new Set(rough.flatMap(({loop}) => loop))
      const outer = cage.faces.filter(face => !inner.has(face) && face.loop.some(i => touched.has(i)))
      cage = cage.refine([...rough, ...outer])
      open = cage.faces.slice(0, rough.length * 4)
      for (const point of cage.settled().slice(points.length)) {
        points.push(point)
      }
      for (const [i, {loop}] of rough.entries()) {
        for (let k = 0; k < 4; k++) {
          halves.set(keyOf(loop[k], loop[(k + 1) % 4]), open[i * 4 + k].loop[1])
        }
      }
    }
    const along = (a: number, b: number): Array<number> => {
      const half = halves.get(keyOf(a, b))
      return half === undefined ? [a] : [...along(a, half), ...along(half, b)]
    }
    const indices = done.flat().flatMap(({loop}) => {
      const outline = loop.flatMap((corner, k) => along(corner, loop[(k + 1) % 4]))
      if (outline.length === 4) {
        const [a, b, c, d] = outline
        return [a, b, c, a, c, d]
      }
      const center = points.push(middle(loop.map(i => points[i]))) - 1
      return outline.flatMap((corner, k) => [center, corner, outline[(k + 1) % outline.length]])
    })
    return {
      indices,
      points,
    }
  }

  private refine(faces = this.faces) {
    const cage = new Cage
    const adjacent = this.points.map(() => ({
      centers: [] as Array<Vector3>,
      ends: [] as Array<Vector3>,
    }))
    const edges = new Map<number, number>
    // The first vertices are those of the coarse cage, which move last, once their faces are known.
    for (const point of this.points) {
      cage.vertex(point)
    }
    for (const {loop, zone} of faces) {
      const center = middle(loop.map(i => this.points[i]))
      const id = cage.vertex(center)
      const next = loop.map((a, i) => {
        const b = loop[(i + 1) % loop.length]
        adjacent[a].centers.push(center)
        adjacent[a].ends.push(this.points[b])
        const edge = edges.getOrInsertComputed(keyOf(a, b), () => cage.vertex(this.points[a].clone().add(this.points[b]).multiplyScalar(0.25)))
        cage.points[edge].addScaledVector(center, 0.25)
        return edge
      })
      for (const [i, corner] of loop.entries()) {
        cage.face([corner, next[i], id, next.at(i - 1)!], zone)
      }
    }
    for (const [i, {centers, ends}] of adjacent.entries()) {
      const {length} = ends
      if (length === 0) {
        continue // opened up for a branch or out of reach
      }
      cage.points[i] = middle(centers).add(middle(ends)).addScaledVector(this.points[i], length - 2).divideScalar(length)
    }
    return cage
  }

  /** where endless subdivision takes the vertices of a cage of quads */
  private settled() {
    const sums = this.points.map(point => ({
      count: 0,
      sum: point.clone().multiplyScalar(0),
    }))
    for (const {loop} of this.faces) {
      for (const [i, corner] of loop.entries()) {
        const entry = sums[corner]
        entry.count++
        entry.sum.addScaledVector(this.points[loop[(i + 1) % 4]], 4).add(this.points[loop[(i + 2) % 4]])
      }
    }
    return sums.map(({count, sum}, i) => (count ? sum.addScaledVector(this.points[i], count ** 2).divideScalar(count * (count + 5)) : this.points[i]))
  }

  private triangles() {
    return this.faces.flatMap(({loop: [a, b, c, d]}) => [a, b, c, a, c, d])
  }
}
