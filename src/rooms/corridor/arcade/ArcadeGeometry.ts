import type {ArcadeBay} from '#src/lib/gallery/GinkgoArcade.ts'
import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, Curve, CylinderGeometry, ExtrudeGeometry, LatheGeometry, Path, Shape, ShapeGeometry, TubeGeometry, Vector2, Vector3} from 'three/webgpu'

import corridor, {corridorArcade as hall} from '#src/lib/gallery/corridor.ts'
import {lodgeWindow} from '#src/lib/gallery/lodge.ts'
import {mergeParts} from '#src/lib/geometry.ts'

import archMolding, {archSegments} from './archMolding.ts'
import {columns, plateHeight, plateWidth, rows, transomIndex} from './fanlights.ts'
import turnedFlutes from './turnedFlutes.ts'
import vaultWeb from './vaultWeb.ts'
import windowSeat from './windowSeat.ts'

const rise = hall.crown - hall.spring
const sill = hall.floor + 1.03
const ribSegments = 20
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
  const part = new BoxGeometry(w, h, d)
  return part.translate(x, y, z)
}
const extrude = (shape: Shape, depth: number) => new ExtrudeGeometry(shape, {
  depth,
  bevelEnabled: false,
  curveSegments: archSegments / 2,
})
/** The stone behind each end arch, so an eye in the timber elbow cannot see over the vault. */
function spandrel(at: number) {
  const shape = new Shape
  shape.absellipse(0, hall.spring, hall.radius, rise, 0, Math.PI, false, 0)
  // Meet the side linings edge to edge. Running the spandrel into them leaves overlapping end faces visible from the timber elbow.
  shape.lineTo(-hall.radius, hall.floor + corridor.height)
  shape.lineTo(hall.radius, hall.floor + corridor.height)
  shape.closePath()
  const stone = extrude(shape, 0.055).translate(hall.x, 0, at)
  // Flat plaster on the end face, not the fan pattern mapped over the curved webs.
  const uv = stone.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, 0, 0.125)
  }
  return stone
}
/** The encaustic tile lining either side, with a rectangular opening all the way through at the Lodge’s pane. All coordinates here are world meters. */
function wall(side: number) {
  const back = 0.07
  const patch = (z0: number, z1: number, y0: number, y1: number) => box(back, y1 - y0, z1 - z0, hall.x + side * (hall.radius + back / 2), (y0 + y1) / 2, (z0 + z1) / 2)
  const bottom = hall.floor - 0.03
  const top = hall.floor + corridor.height
  if (side < 0) {
    return [patch(hall.from, hall.to, bottom, top)]
  }
  const {bottom: low, lining, top: high, width, z} = lodgeWindow
  const left = z - width / 2 - lining
  const right = z + width / 2 + lining
  return [patch(hall.from, left, bottom, top), patch(left, right, bottom, low - lining), patch(left, right, high + lining, top), patch(right, hall.to, bottom, top)]
}
/** The sheet of glass between the springers, rounded above and standing on a low sill. */
function fanlight(bay: ArcadeBay, width: number, height: number, side: number) {
  const shape = new Shape
  shape.absellipse(0, hall.spring, width, height, 0, Math.PI, false, 0)
  shape.lineTo(-width, sill)
  shape.lineTo(width, sill)
  shape.closePath()
  // The pane in the spring bay is real. Only its transom and sidelights are colored; the wood reveal fits the hole with a fine tile margin all around.
  const through = side > 0 && Math.abs(lodgeWindow.z - bay.center) < bay.halfLength
  if (through) {
    const {bottom, lining, top, z} = lodgeWindow
    const margin = lining + 0.018
    const half = lodgeWindow.width / 2 + margin
    const hole = new Path
    const mid = z - bay.center
    hole.moveTo(mid - half, bottom - margin)
    hole.lineTo(mid - half, top + margin)
    hole.lineTo(mid + half, top + margin)
    hole.lineTo(mid + half, bottom - margin)
    hole.closePath()
    shape.holes.push(hole)
  }
  const plate = through ? transomIndex : bay.index
  const pane = new ShapeGeometry(shape, archSegments / 2)
  const p = pane.getAttribute('position')
  const uv = pane.getAttribute('uv')
  for (let i = 0; i < p.count; i++) {
    // A texel’s gutter keeps the neighboring cartoon out at the borders.
    const u = 0.5 + side * p.getX(i) / width * (0.5 - 1 / plateWidth)
    const v = (p.getY(i) - sill) / (hall.spring + height - sill)
    uv.setXY(i, (plate % columns + u) / columns, 1 - (Math.floor(plate / columns) + (1 - v) * (1 - 2 / plateHeight) + 1 / plateHeight) / rows)
  }
  return pane
}
/** The eleven cross vaults of the Ginkgo arcade, assembled into one static mesh per finish. No boolean cuts, instanced trim colliders or per-frame geometry. */
export default class ArcadeGeometry {
  readonly parts: Record<'brass' | 'glass' | 'iron' | 'seat' | 'tile' | 'vault', BufferGeometry>

  constructor() {
    const vault = hall.bays.map(vaultWeb)
    vault.push(spandrel(hall.from), spandrel(hall.to - 0.055))
    const tile = [...wall(-1), ...wall(1)]
    const iron: Array<BufferGeometry> = []
    const brass: Array<BufferGeometry> = []
    const glass: Array<BufferGeometry> = []
    const length = hall.to - hall.from
    for (const side of [-1, 1]) {
      // A plinth, a glazed chair rail and its brass bead run unbroken below the glass, including the actual window.
      const rail = (depth: number, height: number, y: number, trim = 0) => box(depth, height, length - trim * 2, hall.x + side * (hall.radius - depth / 2), hall.floor + y, (hall.to + hall.from) / 2)
      iron.push(rail(0.055, 0.115, 0.056), rail(0.075, 0.075, 0.997))
      brass.push(rail(0.081, 0.017, 1.015, 0.006))
    }
    for (const bay of hall.bays) {
      const {center, halfLength} = bay
      for (const side of [-1, 1]) {
        // A rebated archivolt. The brass fillet is part of the profiled sash, with the pane bedded on its innermost edge.
        const set = (piece: BufferGeometry) => piece.rotateY(-side * Math.PI / 2).translate(hall.x + side * hall.radius, hall.spring, center)
        const sash = (section: Parameters<typeof archMolding>[2]) => set(archMolding(halfLength, rise, section, hall.spring - sill))
        iron.push(sash([[0.045, -0.003], [0.045, 0.027], [0.076, 0.04], [0.096, 0.04], [0.112, 0.061]]))
        brass.push(sash([[0.112, 0.061], [0.119, 0.068], [0.136, 0.068]]))
        iron.push(sash([[0.136, 0.068], [0.16, 0.052], [0.16, 0.016]]))
        glass.push(fanlight(bay, halfLength - 0.16, rise - 0.16, side).rotateY(-side * Math.PI / 2).translate(hall.x + side * (hall.radius - 0.024), 0, center))
        for (const end of [-1, 1]) {
          iron.push(new TubeGeometry(new BranchRib(bay, side, end, 0), ribSegments, 0.047, 6, false))
          brass.push(new TubeGeometry(new BranchRib(bay, side, end, 0.66), ribSegments, 0.022, 5, false))
        }
      }
      // A turned rose binds the groins at their crossing. Three of the roses also carry a lantern.
      const rose = new LatheGeometry([[0, -hall.roseDrop], [0.135, -hall.roseDrop], [0.15, -0.115], [0.145, -0.1], [0.23, -0.063], [0.218, -0.045], [0.255, -0.024], [0.24, 0]].map(([r, y]) => new Vector2(r, y)), 24)
      brass.push(rose.translate(hall.x, hall.crown, center))
    }
    // One arch at every division and two deeper frames between the stone and the boards. Their flat backs are sunk into the vault and their legs meet the spring blocks.
    const halfDepth = 0.08
    const endDepth = 0.14
    // Their fascias stand proud of the spandrels, not coplanar with the closing faces.
    const projection = 0.012
    const stations = [hall.from + endDepth - projection, ...hall.bays.slice(1).map(bay => bay.center - bay.halfLength), hall.to - endDepth + projection]
    for (const [i, z] of stations.entries()) {
      const depth = i === 0 || i === stations.length - 1 ? endDepth : halfDepth
      const band = (section: Parameters<typeof archMolding>[2]) => archMolding(hall.radius, rise, section).translate(hall.x, hall.spring, z)
      iron.push(band([[-0.014, depth], [0.069, depth], [0.1, depth - 0.022], [0.1, 0.018]]))
      brass.push(band([[0.1, 0.018], [0.112, 0.012], [0.112, -0.012], [0.1, -0.018]]))
      iron.push(band([[0.1, -0.018], [0.1, -depth + 0.022], [0.069, -depth], [-0.014, -depth]]))
      for (const side of [-1, 1]) {
        // A tapered, fluted half-column. The square block is wider than its capital at the spring of the arches.
        const x = hall.x + side * (hall.radius - 0.013)
        const post = turnedFlutes([[0.151, 0], [0.151, 0.16], [0.125, 0.18], [0.116, 0.22], [0.096, 0.25, 0.06], [0.08, 1.22, 0.06], [0.1, 1.24], [0.097, 1.29], [0.148, 1.37, 0.08], [0.146, 1.42]], 8, 24)
        iron.push(post.translate(x, hall.floor, z), box(0.31, 0.07, 0.34, x, hall.spring - 0.03, z))
        const foot = new CylinderGeometry(0.151, 0.155, 0.024, 24)
        const collar = new CylinderGeometry(0.115, 0.107, 0.029, 24)
        brass.push(foot.translate(x, hall.floor + 0.15, z), collar.translate(x, hall.floor + 1.287, z))
      }
    }
    const {slats, supports, pins} = windowSeat()
    this.parts = {
      brass: mergeParts([...brass, ...pins]),
      glass: mergeParts(glass),
      iron: mergeParts([...iron, ...supports]),
      seat: mergeParts(slats),
      tile: mergeParts(tile),
      vault: mergeParts(vault),
    }
  }

  dispose() {
    for (const geometry of Object.values(this.parts)) {
      geometry.dispose()
    }
  }
}

/** The diagonal arris between two barrel webs or one of its secondary branches. At the pier all the ribs gather into the same capital. */
class BranchRib extends Curve<Vector3> {
  constructor(private readonly bay: ArcadeBay, private readonly sx: number, private readonly sz: number, private readonly fork: number) {
    super()
  }

  override getPoint(t: number, point = new Vector3) {
    const angle = t * Math.PI / 2
    const u = Math.sin(angle)
    // The branch sweeps toward the middle of the side arch, on the transverse web (x/r ≥ |z|/l).
    const x = this.fork ? this.fork + (1 - this.fork) * u ** 2 : u
    return point.set(hall.x + this.sx * hall.radius * x, hall.spring + rise * Math.cos(angle) - (this.fork ? 0.009 : 0.02), this.bay.center + this.sz * this.bay.halfLength * u)
  }
}
