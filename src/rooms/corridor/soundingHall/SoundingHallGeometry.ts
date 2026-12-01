import type {Vec3} from 'math'
import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, CircleGeometry, ExtrudeGeometry, Path, Shape, ShapeGeometry, TorusGeometry, Vector2} from 'three/webgpu'

import corridor, {soundingArches, soundingHall} from '#src/lib/gallery/corridor.ts'
import {lodgeWindow} from '#src/lib/gallery/lodge.ts'
import {mergeParts} from '#src/lib/geometry.ts'

import {dialRadius, faceY, plateHeight, plateWidth, radius, soundings, spring} from './layout.ts'

const {north, south, pierDepth, crownInset} = soundingHall
const [axis] = corridor.center
const {height, floorY} = corridor
const castingDepth = pierDepth - 0.06
const tileDepth = 0.06
const zMiddle = (north + south) / 2
const box = (size: Vec3, position: Vec3) => {
  const block = new BoxGeometry(...size)
  return block.translate(...position)
}
const extrude = (shape: Shape, depth: number) => new ExtrudeGeometry(shape, {
  depth,
  bevelEnabled: false,
  curveSegments: 20,
})
/** A half ellipse springing from both walls, with a short flat at its crown to seat the pendant canopy. */
function arch(r: number, springY: number, crown: number) {
  const shoulder = Array.from({length: 25}, (_, i) => {
    const t = i / 24 * Math.PI / 2
    return new Vector2(0.1 + (r - 0.1) * Math.cos(t), springY + (crown - springY) * Math.sin(t))
  })
  return [...shoulder, ...shoulder.toReversed().map(({x, y}) => new Vector2(-x, y))]
}
/** An oblong with clipped corners, as on a ship’s bulkhead. Concentric profiles make the stepped bezel, not overlapping picture planes. */
const bezel = (w: number, h: number, clip: number) => [
  [w - clip, h],
  [-w + clip, h],
  [-w, h - clip],
  [-w, -h + clip],
  [-w + clip, -h],
  [w - clip, -h],
  [w, -h + clip],
  [w, h - clip],
].map(([x, y]) => new Vector2(x, y))
/** The six specimen plates and dials share two mipmapped atlases. Their UVs are in the face plane before turning onto either wall. */
function atlasFace(geometry: BufferGeometry, row: number, width: number, h: number) {
  const pos = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, 0.5 + pos.getX(i) / width, 1 - (row + 0.5 - pos.getY(i) / h) / soundings.length)
  }
  return geometry
}

/** The Sounding Line: a tiled shell, perforated transverse castings and pairs of wall instruments. Every solid is batched by finish, and is also the surface used by physics. Coordinates are in gallery meters. */
export default class SoundingHallGeometry {
  readonly brass: BufferGeometry
  readonly dials: BufferGeometry
  readonly iron: BufferGeometry
  readonly parts: Array<BufferGeometry>
  readonly plates: BufferGeometry
  readonly vault: BufferGeometry
  readonly walls: BufferGeometry

  constructor() {
    const shell = arch(radius, spring, height)
    // Seen end-on from an elbow the cap must reach over the tile backing, not stop at its inner face and leave a slit beside the structural wall.
    const backingRadius = radius + tileDepth
    const cap = new Shape([...shell, new Vector2(-backingRadius, spring), new Vector2(-backingRadius, height + 0.18), new Vector2(backingRadius, height + 0.18), new Vector2(backingRadius, spring)])
    this.vault = extrude(cap, south - north).translate(axis, floorY, north)
    const walls: Array<BufferGeometry> = []
    const iron: Array<BufferGeometry> = []
    const brass: Array<BufferGeometry> = []
    const plates: Array<BufferGeometry> = []
    const dials: Array<BufferGeometry> = []
    const tile = (side: number, z0: number, z1: number, bottom = 0, top = spring) => walls.push(box([tileDepth, top - bottom, z1 - z0], [axis + side * (radius + tileDepth / 2), floorY + (top + bottom) / 2, (z0 + z1) / 2]))
    tile(-1, north, south)
    const {z, width, lining, bottom, top} = lodgeWindow
    const [jamb0, jamb1] = [z - width / 2 - lining, z + width / 2 + lining]
    tile(1, north, jamb0)
    tile(1, jamb1, south)
    tile(1, jamb0, jamb1, 0, bottom - lining - floorY)
    tile(1, jamb0, jamb1, top + lining - floorY)
    // A brass slip covers the joint between tile and oak without reducing the clear opening or moving the glass.
    const slip = 0.035
    const rimX = axis + radius - 0.014
    for (const edge of [bottom - lining, top + lining]) {
      brass.push(box([0.028, slip, jamb1 - jamb0 + slip], [rimX, edge, z]))
    }
    for (const jamb of [jamb0, jamb1]) {
      brass.push(box([0.028, top - bottom + 2 * lining - slip, slip], [rimX, (bottom + top) / 2, jamb]))
    }
    this.walls = mergeParts(walls)
    const inner = arch(radius - 0.115, 1.52, height - crownInset)
    const web = new Shape([new Vector2(radius - 0.115, 0), ...inner, new Vector2(-radius + 0.115, 0), new Vector2(-radius, 0), ...shell.toReversed(), new Vector2(radius, 0)])
    // Open the haunches into fans. Each light has two curved edges and two spokes left in the casting between it and its neighbors.
    for (const side of [-1, 1]) {
      const mirror = new Vector2(side, 1)
      const edge = (i: number, share: number) => inner[i].clone().lerp(shell[i], share).multiply(mirror)
      for (let start = 1; start < 19; start += 4) {
        const steps = [start, start + 1, start + 2, start + 3]
        web.holes.push(new Path([...steps.map(i => edge(i, 0.22)), ...steps.toReversed().map(i => edge(i, 0.83))]))
      }
    }
    const lip = arch(radius - 0.13, 1.52, height - crownInset - 0.013)
    const band = new Shape([new Vector2(radius - 0.13, 0.22), ...lip, new Vector2(-radius + 0.13, 0.22), new Vector2(-radius + 0.115, 0.22), ...inner.toReversed(), new Vector2(radius - 0.115, 0.22)])
    for (const station of soundingArches) {
      iron.push(extrude(web, castingDepth).translate(axis, floorY, station - castingDepth / 2))
      // Paired brass arrises leave the middle of the crown flat for the lanterns.
      for (const offset of [-0.093, 0.093]) {
        brass.push(extrude(band, 0.019).translate(axis, floorY, station + offset - 0.0095))
      }
      for (const side of [-1, 1]) {
        iron.push(box([0.17, 0.22, pierDepth], [axis + side * (radius - 0.085), floorY + 0.11, station]))
        brass.push(box([0.155, 0.045, castingDepth + 0.04], [axis + side * (radius - 0.0775), floorY + 0.24, station]))
      }
    }
    for (const side of [-1, 1]) {
      for (const y of [0.17, 0.64]) {
        brass.push(box([0.018, 0.024, south - north], [axis + side * (radius - 0.009), floorY + y, zMiddle]))
      }
    }
    for (const [i, station] of soundings.entries()) {
      const mount = (part: BufferGeometry, side: number, projection: number) => part.rotateY(-side * Math.PI / 2).translate(axis + side * (radius - projection), floorY + faceY, station.z)
      const w = plateWidth / 2
      const h = plateHeight / 2
      const aperture = bezel(w, h, 0.19)
      const shoulder = bezel(w + 0.035, h + 0.035, 0.21)
      const ring = (outer: Array<Vector2>, hole: Array<Vector2>, depth: number) => {
        const shape = new Shape(outer)
        shape.holes.push(new Path(hole))
        return extrude(shape, depth)
      }
      iron.push(mount(ring(bezel(w + 0.095, h + 0.095, 0.24), shoulder, 0.065), station.side, 0))
      brass.push(mount(ring(shoulder, aperture, 0.083), station.side, 0))
      plates.push(mount(atlasFace(new ShapeGeometry(new Shape(aperture)), i, plateWidth, plateHeight), station.side, 0.046))
      const opposite = -station.side
      brass.push(mount(new TorusGeometry(dialRadius, 0.031, 8, 64), opposite, 0.035))
      // Three swept fins key the instrument into the wall. The lowest flange is the shortest.
      const flange = new Shape
      flange.absarc(0, 0, dialRadius + 0.05, 0, Math.PI * 2, false)
      const opening = new Path
      opening.absarc(0, 0, dialRadius, 0, Math.PI * 2, true)
      flange.holes.push(opening)
      iron.push(mount(extrude(flange, 0.032), opposite, 0))
      for (const hand of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const fin = new Shape
          const root = hand * dialRadius
          const tip = hand * (1.24 - j * 0.12)
          const level = 0.19 - j * 0.115
          fin.moveTo(root, level)
          fin.lineTo(tip, level + 0.09)
          fin.quadraticCurveTo(tip - hand * 0.12, level - 0.02, root, level - 0.07)
          fin.closePath()
          brass.push(mount(extrude(fin, 0.024), opposite, 0))
        }
      }
      dials.push(mount(atlasFace(new CircleGeometry(dialRadius, 64), i, dialRadius * 2, dialRadius * 2), opposite, 0.025))
    }
    this.iron = mergeParts(iron)
    this.brass = mergeParts(brass)
    this.plates = mergeParts(plates)
    this.dials = mergeParts(dials)
    this.parts = [this.walls, this.vault, this.iron, this.brass, this.plates, this.dials]
  }

  dispose() {
    for (const part of this.parts) {
      part.dispose()
    }
  }
}
