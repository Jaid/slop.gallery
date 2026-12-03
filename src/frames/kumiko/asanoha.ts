import type {PlanePoint} from '../lib/ornaments.ts'

import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {insetPolygon} from '#src/lib/geometry.ts'

import {frameTriangleBudget} from '../base/PortraitFrame.ts'
import {corners, middles, ornament, place} from '../lib/frameGeometry.ts'

/** The cutwork is set between the two hinoki rails, over a continuous dark ground. */
export const lattice = {
  from: 0.014,
  to: 0.078,
  top: -0.045,
  floor: -0.055,
}
const band = lattice.to - lattice.from
const middle = (lattice.from + lattice.to) / 2
const halfSlat = 0.00115

type Cell = readonly [PlanePoint, PlanePoint, PlanePoint]
const center = ([a, b, c]: Cell): PlanePoint => [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3]
/** Fit complete pairs into each member. For long rails share the base budget by length in *both* modes, stretching the leaves evenly rather than dropping a slat mid-pattern. */
export function asanoha(width: number, height: number, mouldingTriangles: number, eased: boolean) {
  const tile = cornerCells()
  // Three half-slats per cell, a face and a wall of two triangles each. Each pair is two seven-cell bays, repeated on the opposite member.
  const perCell = 12
  const maxPairs = Math.floor(((frameTriangleBudget - mouldingTriangles) / perCell - 4 * tile.length) / (2 * 2 * 7))
  const [x, y] = [width + 2 * lattice.from, height + 2 * lattice.from]
  const pairs = (span: number) => Math.max(1, Math.round(span / (band * Math.sqrt(3))))
  let nx = pairs(x)
  let ny = pairs(y)
  if (nx + ny > maxPairs) {
    nx = Math.min(maxPairs - 1, Math.max(1, Math.round(maxPairs * x / (x + y))))
    ny = maxPairs - nx
  }
  const [top, right, bottom, left] = middles(width / 2, height / 2, middle, 0)
  return [
    place(openwork(memberCells(x, nx), eased), [top, bottom]),
    place(openwork(memberCells(y, ny), eased), [right, left]),
    place(openwork(tile, eased), corners(width / 2, height / 2, middle, 0)),
  ]
}
/** Build the wood *around* each triangular opening. Adjacent cells each supply half a slat; they meet without overlapping, even at a twelve-way joint. Each slat has its own longitudinal grain and two real cut walls, no hidden bottom or end caps. */
function openwork(cells: ReadonlyArray<Cell>, eased: boolean) {
  const position: Array<number> = []
  const uv: Array<number> = []
  const {top, floor} = lattice
  for (const [a, b, c] of cells) {
    const ccw = (b[0] - a[0]) * (c[1] - a[1]) > (b[1] - a[1]) * (c[0] - a[0])
    const edge = ccw ? [a, b, c] : [a, c, b]
    const wall = insetPolygon(edge, halfSlat)
    // In a cinematic close-up, the plane has taken the sharpness off the face arris. The bore, depth and all the joints stay put.
    const bevel = eased ? 0.0003 : 0
    const lip = eased ? insetPolygon(edge, halfSlat - bevel) : wall
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3
      const dx = edge[j][0] - edge[i][0]
      const dy = edge[j][1] - edge[i][1]
      // Same grain coordinates for the two halves of a slat, whose edges run in opposite directions.
      const length = Math.hypot(dx, dy) * (dx < 0 || dx === 0 && dy < 0 ? -1 : 1)
      const vertex = ([x, y]: PlanePoint, z: number) => {
        position.push(x, y, z)
        uv.push((x * dx + y * dy) / length, (y * dx - x * dy) / length + z * 0.6)
      }
      const strip = (outer: ReadonlyArray<PlanePoint>, z0: number, inner: ReadonlyArray<PlanePoint>, z1: number) => {
        vertex(outer[i], z0)
        vertex(outer[j], z0)
        vertex(inner[j], z1)
        vertex(outer[i], z0)
        vertex(inner[j], z1)
        vertex(inner[i], z1)
      }
      strip(edge, top, lip, top)
      if (eased) {
        strip(lip, top, wall, top - bevel)
      }
      strip(wall, top - bevel, wall, floor)
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return ornament(geometry, {
    ownUv: true,
    kind: 1,
  })
}
/** A strip through a triangular asanoha grid. Each whole triangle is divided by a Y from its center to its corners. At either rail we see half of the next triangle, cut through its center. Reflecting every other bay makes whole hemp leaves on the centerline. */
function memberCells(length: number, pairs: number) {
  const cells: Array<Cell> = []
  const step = length / (2 * pairs)
  for (let i = 0; i < 2 * pairs; i++) {
    const left = -length / 2 + i * step
    const right = left + step
    const [x0, x1] = i % 2 ? [right, left] : [left, right]
    const tip: PlanePoint = [x0, 0]
    const low: PlanePoint = [x1, -band / 2]
    const high: PlanePoint = [x1, band / 2]
    const fork = center([tip, low, high])
    cells.push([tip, low, fork], [low, high, fork], [high, tip, fork])
    for (const end of [low, high]) {
      const halfFork: PlanePoint = [x0 + (x1 - x0) / 3, end[1]]
      cells.push([tip, end, halfFork], [tip, halfFork, [x0, end[1]]])
    }
  }
  return cells
}
/** A square rosette joins the two strips on a miter instead of slicing through two stars there. Its half-slats meet those of the strips at the midpoints of its sides. */
function cornerCells() {
  const r = band / 2
  const rim: ReadonlyArray<PlanePoint> = [[-r, -r], [r, -r], [r, r], [-r, r]]
  const tip: PlanePoint = [0, 0]
  return rim.flatMap((a, i): Array<Cell> => {
    const b = rim[(i + 1) % 4]
    const mid: PlanePoint = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    const next = rim[(i + 2) % 4]
    const nextMid: PlanePoint = [(b[0] + next[0]) / 2, (b[1] + next[1]) / 2]
    // One large diamond with four open leaves. Its corners continue the centerlines of the adjoining bays.
    return [[tip, mid, nextMid], [mid, b, nextMid]]
  })
}
