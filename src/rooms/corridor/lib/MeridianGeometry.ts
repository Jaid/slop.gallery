import {BoxGeometry, BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, Vector2} from 'three/webgpu'

import {lodgeWindow} from '#src/lib/gallery/lodge.ts'
import {mergeParts} from '#src/lib/geometry.ts'

import {meridian, meridianBays, meridianRibs} from './meridian.ts'
import surveyDial from './surveyDial.ts'

const {x, floorY, north, south, crown, spring, radius, opalY} = meridian
const archSteps = 48
const arch = Array.from({length: archSteps + 1}, (_, i) => {
  const angle = Math.PI * i / archSteps
  return [Math.cos(angle), Math.sin(angle)] as const
})
const archPoint = (index: number, inset: number) => new Vector2(arch[index][0] * (radius - inset), spring + arch[index][1] * (crown - spring - inset))
function vault() {
  const position: Array<number> = []
  const normal: Array<number> = []
  const uv: Array<number> = []
  const indices: Array<number> = []
  for (const [i, [across, up]] of arch.entries()) {
    const {x: u, y} = archPoint(i, 0)
    const length = Math.hypot(across / radius, up / (crown - spring))
    const offset = position.length / 3
    for (const z of [north, south]) {
      position.push(x + u, floorY + y, z)
      normal.push(-across / radius / length, -up / (crown - spring) / length, 0)
      uv.push(i / archSteps, z - north)
    }
    if (i > 0) {
      indices.push(offset - 2, offset + 1, offset, offset - 2, offset - 1, offset + 1)
    }
  }
  // The solid tympana close the space between the vault and the two flat elbow ceilings.
  for (const [z, facing] of [[north, -1], [south, 1]]) {
    for (let i = 0; i <= archSteps; i++) {
      const point = archPoint(i, 0)
      const offset = position.length / 3
      position.push(x + point.x, floorY + point.y, z, x + point.x, floorY + crown + 0.004, z)
      normal.push(0, 0, facing, 0, 0, facing)
      uv.push(i / archSteps, z - north, i / archSteps, z - north)
      if (i === 0) {
        continue
      }
      const quad = [offset - 2, offset, offset + 1, offset - 2, offset + 1, offset - 1]
      indices.push(...facing < 0 ? quad : quad.toReversed())
    }
  }
  const geometry = new BufferGeometry
  return geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
    .setAttribute('normal', new Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new Float32BufferAttribute(uv, 2))
    .setIndex(indices)
}
function box(u: number, y: number, z: number, width: number, height: number, length: number) {
  const geometry = new BoxGeometry(width, height, length)
  return geometry.translate(x + u, floorY + y, z)
}
const extrusion = (shape: Shape, depth: number) => new ExtrudeGeometry(shape, {
  depth,
  bevelEnabled: false,
})
/** A transverse arch with integral posts. Two finer arches sit on the face as the brass beads. */
function archBand(z: number, width: number, inset: number, back: number, foot: number) {
  const inner = arch.map((_, i) => archPoint(i, inset))
  const outer = arch.map((_, i) => archPoint(i, back))
  const outline = (points: Array<Vector2>) => [new Vector2(points[0].x, foot), ...points, new Vector2(points.at(-1)!.x, foot)]
  return extrusion(new Shape([...outline(inner), ...outline(outer).toReversed()]), width).translate(x, floorY, z - width / 2)
}
/** The octagonal masks of the ceiling lanterns, each one traced in the plane of its diffuser. */
function lozenge(width: number, length: number, shoulder: number, end: number, depth: number, y: number, z: number) {
  const w = width / 2
  const l = length / 2
  const corners = [[-w, -l + end], [-w + shoulder, -l], [w - shoulder, -l], [w, -l + end], [w, l - end], [w - shoulder, l], [-w + shoulder, l], [-w, l - end]]
  return extrusion(new Shape(corners.map(([u, v]) => new Vector2(u, v))), depth).rotateX(-Math.PI / 2).translate(x, floorY + y, z)
}
const rect = (w: number, h: number) => [new Vector2(-w, -h), new Vector2(w, -h), new Vector2(w, h), new Vector2(-w, h)]
function windowCasing() {
  const {bottom, top, width, lining, z, tunnelX} = lodgeWindow
  const half = width / 2
  const height = (top - bottom) / 2
  const y = bottom + height
  const border = 0.056
  const frame = (outside: number, inside: number, depth: number) => {
    const shape = new Shape(rect(half + outside, height + outside))
    shape.holes.push(new Path(rect(half + inside, height + inside)))
    return extrusion(shape, depth).rotateY(-Math.PI / 2).translate(tunnelX, y, z)
  }
  return {
    casing: frame(lining + border, lining - 0.006, 0.07),
    // Cover the end grain of the wooden reveal with a recessed enamel slip. The timbers inside the niche stay visible.
    windowSlip: frame(lining, 0, 0.036),
  }
}

/** The Meridian’s vault, cast ribs and opal lamps. Geometry is merged by finish, not repeated as JSX per bay. */
export default class MeridianGeometry {
  readonly beads: BufferGeometry
  readonly casing: BufferGeometry
  readonly dial: BufferGeometry
  readonly fixtures: BufferGeometry
  readonly opals: BufferGeometry
  readonly ribs: BufferGeometry
  readonly shell = vault()
  readonly windowSlip: BufferGeometry

  constructor() {
    const ribs: Array<BufferGeometry> = []
    const beads: Array<BufferGeometry> = []
    // End portals sit just inside their span. The glass bay has the same two posts as all the others.
    for (const boundary of meridianRibs) {
      const z = Math.max(north + 0.14, Math.min(boundary, south - 0.14))
      ribs.push(archBand(z, 0.22, 0.065, -0.02, 0))
      for (const offset of [-0.074, 0.074]) {
        beads.push(archBand(z + offset, 0.016, 0.078, 0.064, 0.17))
      }
      for (const side of [-1, 1]) {
        const u = side * (radius - 0.035)
        ribs.push(box(u, 0.0875, z, 0.13, 0.175, 0.32), box(u, spring - 0.075, z, 0.11, 0.13, 0.32))
      }
    }
    const fixtures: Array<BufferGeometry> = []
    const opals: Array<BufferGeometry> = []
    for (const {z} of meridianBays) {
      fixtures.push(lozenge(0.52, 1.62, 0.13, 0.21, 0.16, opalY + 0.06, z))
      beads.push(lozenge(0.4, 1.44, 0.1, 0.17, 0.058, opalY + 0.011, z))
      opals.push(lozenge(0.315, 1.31, 0.084, 0.15, 0.018, opalY, z))
      for (const u of [-0.087, 0.087]) {
        // Black glazing bars split the glass into a wide central blade and two sidelights.
        fixtures.push(box(u, opalY + 0.002, z, 0.011, 0.01, 1.26))
      }
    }
    const {casing, windowSlip} = windowCasing()
    this.casing = casing
    this.windowSlip = windowSlip
    const dial = surveyDial()
    this.dial = dial.body
    beads.push(...dial.brass)
    fixtures.push(...dial.iron)
    this.ribs = mergeParts(ribs)
    this.beads = mergeParts(beads)
    this.fixtures = mergeParts(fixtures)
    this.opals = mergeParts(opals)
  }

  dispose() {
    for (const geometry of [this.shell, this.ribs, this.beads, this.fixtures, this.opals, this.casing, this.dial, this.windowSlip]) {
      geometry.dispose()
    }
  }
}
