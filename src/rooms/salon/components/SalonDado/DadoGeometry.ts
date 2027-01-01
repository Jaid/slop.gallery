import type {Vec3, Wall} from '#src/lib/gallery.ts'

import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {wallFace, wallOpeningTrim} from '#src/lib/gallery/architectureDimensions.ts'
import {salonWainscot} from '#src/lib/gallery/salon.ts'
import {wainscotFields, wallDressingSpans} from '#src/lib/gallery/wainscot.ts'
import {isHeavy} from '#src/lib/rendering/graphicsMode.ts'

const {bottom, fieldDepth, margin, panelDepth, railBottom, railDepth, railHeight} = salonWainscot

/** A profile in meters. A tablet’s runs from its edge inward and forward, the rail’s from its lower edge up and out of the wall. */
type Profile = ReadonlyArray<readonly [number, number]>

/** a low step and the inclined plane up to the face */
const tablet: Profile = [[0, 0], [0, 0.003], [0.005, 0.005], [0.01, 0.005], [0.022, 0.011], [0.025, fieldDepth]]
const railTop = railBottom + railHeight
/** a gilt fascia with a roll over its quirk */
const rail: Profile = [
  [railBottom, panelDepth],
  [railBottom, 0.031],
  [railBottom + 0.011, 0.038],
  [railBottom + 0.033, 0.038],
  [railBottom + 0.041, 0.035],
  [railBottom + 0.052, railDepth],
  [railBottom + 0.061, railDepth],
  [railTop, 0.04],
  [railTop, 0],
]
/** The rail without the temporal antialiasing of the heavy mode, where the highlight of each of its planes would jump by a whole row of pixels from across the room: a flat fascia between its lower and its upper side, with how far its normal leans down at each height, so one soft highlight runs along its middle. */
const softRail = [[0, 0], [0.01, 0.14], [0.02, 0.33], [0.028, 0.38], [0.036, 0.33], [0.048, 0.12], [0.058, 0], [railHeight, 0]] as const
const ground: Profile = [[bottom, 0], [bottom, panelDepth], [railBottom, panelDepth]]

/** The Salon’s dado in world space: the painted marble with its raised tablets, whose `tablet` attribute `MarmoFintoMaterial` reads, and the gilt rail over it. Only what shows is built, and each is one draw for all four walls. */
export default class DadoGeometry {
  readonly marble: BufferGeometry
  readonly rail: BufferGeometry

  constructor(walls: ReadonlyArray<Wall>) {
    const marble = new Faces
    const gilt = new Faces
    for (const wall of walls) {
      // Tablets keep clear of the corners by the dado’s own thickness on the walls that end at the faces of the others.
      const inset = Math.abs(Math.sin(wall.rotation)) < 0.5 ? 0 : panelDepth
      for (const [start, end] of wallDressingSpans(wall, wallOpeningTrim, wallFace)) {
        marble.run(wall, start, end, ground)
        for (const [center, width] of wainscotFields(start + inset, end - inset, salonWainscot)) {
          marble.tablet(wall, center, width)
        }
        if (isHeavy) {
          gilt.run(wall, start, end, rail)
        } else {
          gilt.run(wall, start, end, [[railBottom, panelDepth], [railBottom, railDepth]])
          gilt.soft(wall, start, end)
          gilt.run(wall, start, end, [[railTop, railDepth], [railTop, 0]])
        }
      }
    }
    this.marble = marble.geometry(true)
    this.rail = gilt.geometry(false)
  }

  dispose() {
    this.marble.dispose()
    this.rail.dispose()
  }
}

class Faces {
  private readonly indices: Array<number> = []
  /** the normals of single vertices that don’t follow from their faces */
  private readonly leaning = new Map<number, Vec3>
  private readonly positions: Array<number> = []
  private readonly tablets: Array<number> = []

  geometry(isMarble: boolean) {
    const geometry = new BufferGeometry
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    if (isMarble) {
      geometry.setAttribute('tablet', new Float32BufferAttribute(this.tablets, 4))
    }
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    for (const [vertex, [x, y, z]] of this.leaning) {
      geometry.getAttribute('normal').setXYZ(vertex, x, y, z)
    }
    return geometry
  }

  /** Runs a profile along a stretch of the wall, mitered where it ends in a corner of the room and butting against the casing where it ends at a doorway. */
  run(wall: Wall, start: number, end: number, profile: Profile) {
    const rows = profile.map(([height, depth]) => this.row(wall, start, end, height, depth))
    for (const [i, [d, c]] of rows.entries()) {
      if (!i) {
        continue
      }
      const [a, b] = rows[i - 1]
      this.quad(wall, [a, b, c, d])
    }
  }

  /** Runs the face of {@link softRail} along a stretch of the wall. */
  soft(wall: Wall, start: number, end: number) {
    const first = this.positions.length / 3
    for (const [index, [height, lean]] of softRail.entries()) {
      const k = first + index * 2
      this.add(wall, this.row(wall, start, end, railBottom + height, railDepth))
      const out = Math.sqrt(1 - lean * lean)
      const normal: Vec3 = [Math.sin(wall.rotation) * out, -lean, Math.cos(wall.rotation) * out]
      this.leaning.set(k, normal)
      this.leaning.set(k + 1, normal)
      if (index) {
        this.indices.push(k - 2, k - 1, k + 1, k - 2, k + 1, k)
      }
    }
  }

  tablet(wall: Wall, center: number, width: number) {
    const half = width / 2
    const rings = tablet.map(([inset, rise]): Array<Vec3> => {
      const [left, right] = [center - half + inset, center + half - inset]
      const [low, high] = [bottom + margin + inset, railBottom - margin - inset]
      const z = panelDepth + rise
      return [[left, low, z], [right, low, z], [right, high, z], [left, high, z]]
    })
    for (const [i, front] of rings.entries()) {
      if (!i) {
        continue
      }
      const back = rings[i - 1]
      for (let side = 0; side < 4; side++) {
        const next = (side + 1) % 4
        this.quad(wall, [back[side], back[next], front[next], front[side]], center, half)
      }
    }
    this.quad(wall, rings.at(-1)!, center, half)
  }

  private add(wall: Wall, points: ReadonlyArray<Vec3>, center = 0, halfWidth = 0) {
    const c = Math.cos(wall.rotation)
    const s = Math.sin(wall.rotation)
    for (const [x, y, depth] of points) {
      const z = wallFace + depth
      this.positions.push(wall.center[0] + c * x + s * z, wall.center[1] + y, wall.center[2] - s * x + c * z)
      // Each wall is cut from another part of the stone.
      this.tablets.push(x - center, y - (bottom + railBottom) / 2, halfWidth, x + depth + wall.rotation * 11)
    }
  }

  private quad(wall: Wall, corners: ReadonlyArray<Vec3>, center = 0, halfWidth = 0) {
    const i = this.positions.length / 3
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
    this.add(wall, corners, center, halfWidth)
  }

  /** both ends of a stretch at a height and a depth */
  private row(wall: Wall, start: number, end: number, height: number, depth: number): [Vec3, Vec3] {
    const corner = wall.width / 2 - wallFace
    return [[start === -corner ? start + depth : start, height, depth], [end === corner ? end - depth : end, height, depth]]
  }
}
