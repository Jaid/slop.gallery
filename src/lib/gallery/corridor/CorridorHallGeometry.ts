import type {BufferGeometry} from 'three/webgpu'

import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import {BoxGeometry, CylinderGeometry, ExtrudeGeometry, Path, Shape, ShapeGeometry, Vector2} from 'three/webgpu'

import {clippedRectangle, mergeParts} from '../../geometry.ts'
import {corridorBays, corridorHall, corridorPortals, corridorSurveyPanel} from '../corridorHall.ts'

const {clearHalfWidth, crown, floorY, meridian, north, south, spring, x} = corridorHall
const radius = clearHalfWidth + 0.028
const samples = 48
/** One shallow ellipse across the hall. The lower ends tuck into the existing walls. */
function arch(inset: number) {
  return Array.from({length: samples + 1}, (_, i) => {
    const angle = (i / samples - 0.5) * Math.PI
    return new Vector2((radius - inset) * Math.sin(angle), spring + (crown - spring) * Math.cos(angle) - inset * 0.84)
  })
}
function reveal(inset: number, foot: number, plinth: number) {
  const top = arch(inset)
  const r = radius - inset
  const left = [new Vector2(-r + plinth, foot)]
  if (plinth) {
    left.push(new Vector2(-r + plinth, 0.155), new Vector2(-r, 0.218))
  }
  return [...left, ...top, ...left.toReversed().map(p => new Vector2(-p.x, p.y))]
}
const extrude = (shape: Shape, depth: number) => new ExtrudeGeometry(shape, {
  depth,
  bevelEnabled: false,
})
function crossSection(points: Array<Vector2>, from: number, to: number) {
  const rough = extrude(new Shape(points), to - from)
  const smooth = toCreasedNormals(rough, Math.PI / 5)
  return smooth.translate(x, floorY, from)
}
function rib(from: number, to: number, inner: number, outer: number, foot = -0.02, plinth = 0) {
  return crossSection([...reveal(inner, foot, plinth), ...reveal(outer, foot, 0).toReversed()], from, to)
}
const overhead = (geometry: BufferGeometry, y: number, z: number) => geometry.rotateX(-Math.PI / 2).translate(x, floorY + y, z)

/** The steady rhythm of bronze portals and opal coffers, with the wider lantern and survey dial at the meridian. Geometry is already in world space. */
export default class CorridorHallGeometry {
  readonly bronze: BufferGeometry
  readonly dial: BufferGeometry
  readonly dialBase: BufferGeometry
  readonly displayGlass: BufferGeometry
  readonly displays: BufferGeometry
  readonly glass: BufferGeometry
  readonly housings: BufferGeometry
  readonly portals: BufferGeometry
  readonly vault: BufferGeometry

  constructor() {
    this.vault = crossSection([
      ...arch(0),
      // A solid cap: no gap where it abuts the flat ceiling over each open elbow.
      new Vector2(radius, crown + 0.13),
      new Vector2(-radius, crown + 0.13),
    ], north, south)
    const portals: Array<BufferGeometry> = []
    const housings: Array<BufferGeometry> = []
    const bronze: Array<BufferGeometry> = []
    const glass: Array<BufferGeometry> = []
    for (const {center, depth, inset, major} of corridorPortals) {
      const from = center - depth / 2
      const to = center + depth / 2
      portals.push(rib(from, to, inset, -0.038, -0.02, 0.043))
      // Two polished fillets set into the darker ribs above their plinths, on the hall side of the butt joints.
      bronze.push(rib(from + 0.018, from + 0.038, inset + 0.012, inset - 0.009, 0.233))
      bronze.push(rib(to - 0.038, to - 0.018, inset + 0.012, inset - 0.009, 0.233))
      if (major) {
        bronze.push(rib(center - 0.014, center + 0.014, inset + 0.014, inset - 0.006, 0.233))
      }
    }
    for (const {center, width, height, length, kind} of corridorBays) {
      const corner = kind === 'meridian' ? 0.39 : 0.19
      housings.push(overhead(extrude(new Shape(clippedRectangle(width, length, corner)), 0.26), height + 0.032, center))
      const inset = 0.075
      const faceShape = clippedRectangle(width - inset * 2, length - inset * 2, corner - inset / 2)
      const face = new Shape(faceShape)
      const bezel = new Shape(clippedRectangle(width + 0.06, length + 0.06, corner + 0.03))
      bezel.holes.push(new Path(faceShape))
      bronze.push(overhead(extrude(bezel, 0.055), height - 0.006, center))
      if (kind === 'meridian') {
        const island = clippedRectangle(width - 0.94, length - 1.08, 0.24)
        housings.push(overhead(extrude(new Shape(island), 0.09), height - 0.008, center))
        face.holes.push(new Path(island))
        const binding = new Shape(clippedRectangle(width - 0.89, length - 1.03, 0.26))
        binding.holes.push(new Path(clippedRectangle(width - 0.98, length - 1.12, 0.22)))
        bronze.push(overhead(extrude(binding, 0.027), height - 0.014, center))
      } else {
        // Two fine bars across the opal, leaving three luminous panes.
        for (const sign of [-1, 1]) {
          const bar = new BoxGeometry(width - 0.055, 0.022, 0.03)
          bronze.push(bar.translate(x, floorY + height, center + length * sign / 3))
        }
      }
      const diffuser = new ShapeGeometry(face)
      glass.push(diffuser.rotateX(Math.PI / 2).translate(x, floorY + height + 0.004, center))
    }
    // The survey dial is a shallow assembly mounted to the west wall, not a plinth in the walking lane.
    const {bodyDepth, bottom, centerY, top, width} = corridorSurveyPanel
    const onDisplay = (mesh: BufferGeometry, side: number, y = (bottom + top) / 2) => mesh.rotateY(-side * Math.PI / 2).translate(x + side * clearHalfWidth, floorY + y, meridian)
    const walls: Array<BufferGeometry> = []
    const displayGlass: Array<BufferGeometry> = []
    for (const side of [-1, 1]) {
      const height = top - bottom
      const relief = (inset: number) => clippedRectangle(width - inset * 2, height - inset * 2, 0.23 - inset * 0.5)
      walls.push(onDisplay(extrude(new Shape(relief(0)), bodyDepth + 0.025).translate(0, 0, -0.025), side))
      const edge = new Shape(relief(0.018))
      edge.holes.push(new Path(relief(0.045)))
      bronze.push(onDisplay(extrude(edge, 0.018).translate(0, 0, bodyDepth - 0.006), side))
      // Reeded wings end in narrow opal lenses. The panel and all its fittings stop well behind the piers.
      for (const wing of [-1, 1]) {
        const offset = wing * 1.585
        const socket = new Shape(clippedRectangle(0.193, 1.24, 0.068))
        const lens = new Shape(clippedRectangle(0.073, 1.11, 0.036))
        bronze.push(onDisplay(extrude(socket, 0.038).translate(offset, 0, bodyDepth - 0.006), side, centerY))
        const diffuser = new ShapeGeometry(lens)
        displayGlass.push(onDisplay(diffuser.translate(offset, 0, bodyDepth + 0.033), side, centerY))
        for (const reeding of [-0.154, 0.154]) {
          const reed = new BoxGeometry(0.019, 1.69, 0.02)
          bronze.push(onDisplay(reed.translate(offset + reeding, 0, bodyDepth + 0.008), side, centerY))
        }
      }
    }
    this.displays = mergeParts(walls)
    this.displayGlass = mergeParts(displayGlass)
    const dialRadius = 0.826
    const surround = new CylinderGeometry(dialRadius + 0.057, dialRadius + 0.084, 0.051, 80)
    this.dialBase = onDisplay(surround.rotateX(Math.PI / 2).translate(0, 0, bodyDepth + 0.019), -1, centerY)
    // The shallow form catches the lamp on its bevel; the fine graduations are shaded on the enamel face.
    const binder = new Shape
    binder.absarc(0, 0, dialRadius + 0.034, 0, Math.PI * 2, false)
    const opening = new Path
    opening.absarc(0, 0, dialRadius - 0.003, 0, Math.PI * 2, true)
    binder.holes.push(opening)
    const binding = new ExtrudeGeometry(binder, {
      depth: 0.015,
      bevelEnabled: false,
      curveSegments: 48,
    })
    bronze.push(onDisplay(binding.translate(0, 0, bodyDepth + 0.04), -1, centerY))
    const disc = new Shape
    disc.absarc(0, 0, dialRadius, 0, Math.PI * 2, false)
    const dial = new ShapeGeometry(disc, 40)
    const uv = dial.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) / (dialRadius * 2) + 0.5, uv.getY(i) / (dialRadius * 2) + 0.5)
    }
    this.dial = onDisplay(dial.translate(0, 0, bodyDepth + 0.045), -1, centerY)
    this.portals = mergeParts(portals)
    this.housings = mergeParts(housings)
    this.bronze = mergeParts(bronze)
    this.glass = mergeParts(glass)
  }

  /** The large projecting features stop thrown objects; inlay, glass and narrow trim sit against those solid backs. */
  get collisionParts() {
    return [this.vault, this.portals, this.housings, this.displays, this.dialBase]
  }

  dispose() {
    for (const part of [this.vault, this.portals, this.housings, this.bronze, this.glass, this.dial, this.displays, this.displayGlass, this.dialBase]) {
      part.dispose()
    }
  }
}
