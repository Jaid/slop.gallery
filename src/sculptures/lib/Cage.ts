import type Carving from './Carving.ts'
import type {CarvedHull} from './Carving.ts'
import type {Vector3} from 'three/webgpu'

import {enclosedVolume} from './Carving.ts'
import {middle} from './sections.ts'

type Face = {
  loop: Array<number>
  zone: string
}

/** A coarse closed cage that rounds itself off by Catmull–Clark subdivision, for limbs that branch. Its faces keep their zone, each of which becomes one collider, so there is air between adjoining fingers. A collider is convex, so a hollow only stays open if each of its panels is a zone of its own. */
export default class Cage {
  private readonly faces: Array<Face> = []
  private readonly points: Array<Vector3> = []

  /** where a corner of the cage is */
  at(vertex: number) {
    return this.points[vertex]
  }

  /** Subdivides the cage and adds it to the stone. Its vertices already lie on the surface that endless subdivision would lead to. A single subdivision does in realtime, and every further one doubles the detail. The colliders always come from the first. Returns them by zone along with the skin they come from, for whatever is set onto it. */
  carve(stone: Carving, crease?: number) {
    const coarse = this.refine()
    let cage = coarse
    for (let detail = 1; detail < stone.detail; detail *= 2) {
      cage = cage.refine()
    }
    stone.part(cage.settled(), cage.triangles(), crease)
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

  private refine() {
    const cage = new Cage
    const adjacent = this.points.map(() => ({
      centers: [] as Array<Vector3>,
      ends: [] as Array<Vector3>,
    }))
    const edges = new Map<number, number>
    const offset = this.points.length
    // The first vertices are those of the coarse cage, which move last, once their faces are known.
    for (const point of this.points) {
      cage.vertex(point)
    }
    for (const {loop, zone} of this.faces) {
      const center = middle(loop.map(i => this.points[i]))
      const id = cage.vertex(center)
      const next = loop.map((a, i) => {
        const b = loop[(i + 1) % loop.length]
        adjacent[a].centers.push(center)
        adjacent[a].ends.push(this.points[b])
        const edge = edges.getOrInsertComputed(Math.min(a, b) * offset + Math.max(a, b), () => cage.vertex(this.points[a].clone().add(this.points[b]).multiplyScalar(0.25)))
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
        continue // opened up for a branch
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
