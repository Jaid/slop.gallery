import type {Vec3} from './types.ts'

import {BoxGeometry, BufferGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape, ShapeGeometry, Vector2} from 'three/webgpu'

import {mergeParts} from '../geometry.ts'
import {corridorHall, corridorHallHalfProfile, corridorHallLiningX, corridorHallNormal, corridorHallOpening, corridorHallRibs} from './corridorHall.ts'
import {lodgeWindow} from './lodge.ts'
import {withWoodGrain, woodGrainAttribute} from './woodGrain.ts'

const {dado, floorY, north, radius, ribDepth, ribInset, south, x: center} = corridorHall
const {bottom, top, north: windowNorth, south: windowSouth} = corridorHallOpening
const outline = [...corridorHallHalfProfile.slice(0, -1).map(([x, y]) => [-x, y] as const), ...corridorHallHalfProfile.toReversed()]
let arcLength = 0
const profile = outline.map(([x, y], i) => {
  const [px, py] = outline[Math.max(i - 1, 0)]
  arcLength += Math.hypot(x - px, y - py)
  const [nx, ny] = corridorHallNormal(x, y)
  return {
    x,
    y,
    nx,
    ny,
    arc: arcLength,
  }
})
type Station = typeof profile[number]
type Vertex = {
  normal?: Vec3
  position: Vec3
  uv: readonly [number, number]
}

type Molding = ReadonlyArray<readonly [depth: number, along: number]>
/** Planks running up the dado and lengthwise along the vault, without boards in the window’s opening. */
function boarding() {
  const lower = new Strips
  const upper = new Strips
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1]
    const b = profile[i]
    const vertical = Math.max(a.y, b.y) <= dado
    const target = vertical ? lower : upper
    const inOpening = a.x > 0 && b.x > 0 && Math.min(a.y, b.y) >= bottom && Math.max(a.y, b.y) <= top
    const spans = inOpening ? [[north, windowNorth], [windowSouth, south]] : [[north, south]]
    const vertex = ({x, y, nx, ny, arc}: Station, z: number): Vertex => ({
      position: [center + x, floorY + y, z],
      uv: vertical ? [y, z - north] : [z - north, arc],
      normal: [nx, ny, 0],
    })
    for (const [from, to] of spans) {
      target.add([[vertex(a, from), vertex(a, to)], [vertex(b, from), vertex(b, to)]])
    }
  }
  return {
    shell: upper.geometry(),
    dado: lower.geometry(),
  }
}
/** Installs a trim piece’s grain in the coordinates already used for the sweep. */
function grainedSweep(strips: Strips, seed: number) {
  const geometry = strips.geometry()
  const uv = geometry.getAttribute('uv')
  geometry.setAttribute(woodGrainAttribute, new Float32BufferAttribute(Array.from({length: uv.count}, (_, i) => [uv.getX(i), uv.getY(i), seed]).flat(), 3))
  return geometry
}
/** Sweeps a shaped timber round the lining, with separate normals at each edge of its molding. */
function bentTimber(z: number, molding: Molding, seed: number, plinth = false) {
  const sweep = new Strips
  const vertex = ({x, y, nx, ny, arc}: Station, [depth, along]: Molding[number]): Vertex => {
    const foot = plinth ? 0.032 * Math.min(1, Math.max(0, (0.21 - y) / 0.06)) : 0
    return {
      position: [center + x + nx * (depth + foot), floorY + y + ny * (depth + foot), z + along + Math.sign(along) * foot * 0.55],
      uv: [arc, along + depth],
    }
  }
  for (let i = 1; i < molding.length; i++) {
    const [a, b] = [molding[i - 1], molding[i]]
    sweep.add(profile.map(station => [vertex(station, a), vertex(station, b)]))
  }
  return grainedSweep(sweep, seed)
}
/** Bent timbers with broad bevels. At the floor the post swells into its own eased plinth. */
function rib(z: number, index: number) {
  const half = ribDepth / 2
  const bevel = 0.046
  const shoulder = ribInset - bevel
  return bentTimber(z, [[-0.017, -half], [shoulder, -half + 0.013], [ribInset, -half + bevel], [ribInset, half - bevel], [shoulder, half - 0.013], [-0.017, half]], (index + 1) * 0.618034 % 1, true)
}
/** A full-height bulkhead between the curved lining and the square elbow, with a wooden return into the first rib. */
function endPortal(z: number, intoHall: -1 | 1) {
  const lip = 0.1
  const outer = radius + 0.08
  const low = profile[0].y
  const points = [new Vector2(-outer, low), ...profile.map(({x, y, nx, ny}) => new Vector2(x + nx * lip, y + ny * lip)), new Vector2(outer, low), new Vector2(outer, corridorHall.height), new Vector2(-outer, corridorHall.height)]
  const face = new ShapeGeometry(new Shape(points))
  if (intoHall > 0) {
    face.rotateY(Math.PI)
  }
  face.translate(center, floorY, z)
  const molding: Molding = [[lip, 0], [lip - 0.026, intoHall * 0.026], [-0.016, intoHall * 0.089]]
  return [withWoodGrain(face, (x, y) => [y - floorY, x - center], 0.32), bentTimber(z, intoHall > 0 ? molding : molding.toReversed(), 0.32)]
}
/** Continuous profiled rails, with the same grain direction as the deck. */
function rail(side: number, section: ReadonlyArray<readonly [inset: number, height: number]>) {
  // Stop just inside the end frames so the molding doesn’t project into an elbow.
  const from = north + ribDepth / 2
  const to = south - ribDepth / 2
  const shape = new Shape(section.map(([inset, y]) => new Vector2(side * (radius - inset), y)))
  const board = new ExtrudeGeometry(shape, {
    depth: to - from,
    bevelEnabled: false,
  })
  board.translate(center, floorY, from)
  return withWoodGrain(board, (_x, y, z) => [z - from, y - floorY], side < 0 ? 0.2 : 0.76)
}
/** A piece of the oak casing, scribed to follow the curve rather than cutting across it. */
function casing(from: number, to: number, startZ: number, endZ: number, proud: number, upright = false) {
  const back = 0.025
  const depth = proud + back
  const board = new BoxGeometry(depth, to - from, endZ - startZ, 1, Math.max(1, Math.ceil((to - from) / 0.08)), 1)
  board.translate((back - proud) / 2, (from + to) / 2, (startZ + endZ) / 2)
  const positions = board.getAttribute('position')
  for (let i = 0; i < positions.count; i++) {
    positions.setX(i, positions.getX(i) + corridorHallLiningX(positions.getY(i)))
  }
  board.translate(0, floorY, 0)
  board.computeVertexNormals()
  return withWoodGrain(board, (x, y, z) => (upright ? [y - floorY, z - startZ + x * 0.5] : [z - startZ, y - floorY]), upright ? 0.6 : 0.23)
}

/** Boarding, pegged oak frames and the scribed casing of the long straight hall, in gallery meters. */
export default class CorridorHallGeometry {
  readonly dado: BufferGeometry
  readonly joinery: BufferGeometry
  readonly pins: BufferGeometry
  readonly ribs: BufferGeometry
  readonly shell: BufferGeometry

  constructor() {
    const walls = boarding()
    this.shell = walls.shell
    this.dado = walls.dado
    this.ribs = mergeParts(corridorHallRibs.map(rib))
    const sides = [-1, 1]
    // The oak lips all the way to the clear aperture. A few millimeters of setback leave the existing reveal’s planes clear.
    const sillTop = bottom + lodgeWindow.lining - 0.002
    const headBottom = top - lodgeWindow.lining + 0.002
    const jambInset = lodgeWindow.lining - 0.002
    const seat = 0.1
    const lip = 0.044
    this.joinery = mergeParts([
      ...endPortal(north, 1),
      ...endPortal(south, -1),
      ...sides.flatMap(side => [
        rail(side, [[-0.015, -0.028], [0.062, -0.028], [0.062, 0.103], [0.052, 0.121], [0.032, 0.128], [0.025, 0.145], [-0.015, 0.145]]),
        rail(side, [[-0.015, dado - 0.06], [0.027, dado - 0.06], [0.04, dado - 0.046], [0.04, dado - 0.015], [0.055, dado - 0.004], [0.055, dado + 0.02], [0.026, dado + 0.036], [-0.015, dado + 0.036]]),
      ]),
      casing(bottom - 0.068, sillTop, windowNorth - seat - lip, windowSouth + seat + lip, 0.104),
      casing(headBottom, top + 0.073, windowNorth - seat - 0.018, windowSouth + seat + 0.018, 0.081),
      casing(sillTop, headBottom, windowNorth - seat, windowNorth + jambInset, 0.057, true),
      casing(sillTop, headBottom, windowSouth - jambInset, windowSouth + seat, 0.057, true),
    ])
    // The small square pin heads are symmetric joinery, rather than marks in the wood.
    this.pins = mergeParts(corridorHallRibs.flatMap(z => sides.flatMap(side => [0.27, 1.16].map(y => {
      const pin = new CylinderGeometry(0.019, 0.021, 0.014, 4)
      return pin.rotateY(Math.PI / 4).rotateZ(side * Math.PI / 2).translate(center + side * (radius - ribInset - 0.003), floorY + y, z)
    }))))
  }

  /** The pins are flush enough to be details, not edges an orb can catch against. */
  get collisionParts() {
    return [this.shell, this.dado, this.ribs, this.joinery]
  }

  dispose() {
    for (const geometry of [...this.collisionParts, this.pins]) {
      geometry.dispose()
    }
  }
}

/** Indexed strips with shared vertices along a sweep and a hard joint between its faces. */
class Strips {
  private readonly indices: Array<number> = []
  private readonly normals: Array<number> = []
  private readonly positions: Array<number> = []
  private readonly uvs: Array<number> = []

  add(rows: ReadonlyArray<readonly [Vertex, Vertex]>) {
    const first = this.positions.length / 3
    for (const [i, row] of rows.entries()) {
      for (const {position, uv, normal} of row) {
        this.positions.push(...position)
        this.uvs.push(...uv)
        if (normal) {
          this.normals.push(...normal)
        }
      }
      const a = first + i * 2
      if (i < rows.length - 1) {
        this.indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
      }
    }
  }

  geometry() {
    const geometry = new BufferGeometry
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2))
    geometry.setIndex(this.indices)
    if (this.normals.length) {
      geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
    } else {
      geometry.computeVertexNormals()
    }
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    return geometry
  }
}
