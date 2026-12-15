import type {OrnamentPoint} from '../lib/ornaments.ts'

import {BufferAttribute, BufferGeometry, ExtrudeGeometry, Path, Shape, Vector2} from 'three/webgpu'

import {ornament} from '../lib/frameGeometry.ts'

/** a gear wheel: its teeth, their size and how it is pierced */
export type Gear = {
  /** the module, its pitch diameter per tooth, in meters */
  module: number
  /** how many spokes it is pierced into, none for a solid wheel or pinion */
  spokes?: number
  /** how many teeth it has */
  teeth: number
  /** the shape of its teeth: cut for a train, or the club teeth of an escape wheel, or the saw teeth of a ratchet */
  tooth?: 'club' | 'ratchet' | 'train'
}

/** The radius a gear’s teeth meet another’s at, in meters. */
export const pitchRadius = ({module, teeth}: Gear) => module * teeth / 2
/** How far out a gear’s teeth reach, in meters. */
export const tipRadius = (gear: Gear) => pitchRadius(gear) + gear.module * (gear.tooth === 'train' || !gear.tooth ? 1 : 1.3)
/** How far apart two meshing gears turn, center to center. */
export const meshing = (a: Gear, b: Gear) => pitchRadius(a) + pitchRadius(b)

/** A flat shape of `points`, counterclockwise, with `holes`, standing `depth` meters thick on z = 0, without its back. */
export function plate(points: ReadonlyArray<Vector2>, depth: number, {holes = [], kind = 0}: {
  holes?: ReadonlyArray<Path>
  kind?: number
} = {}) {
  const shape = new Shape([...points])
  shape.holes.push(...holes)
  const extrusion = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 1,
  })
  return ornament(frontAndSides(extrusion), {kind})
}

/**
 * A gear wheel `thickness` thick facing +z round the origin, one tooth on +x, pierced between its spokes, or a solid pinion: as an ornament of `kind`, its `uv` its own coordinates in meters.
 */
export function gearWheel(gear: Gear, thickness: number, {detail = 1, kind = 0}: {
  detail?: number
  kind?: number
} = {}) {
  const tip = tipRadius(gear)
  const root = pitchRadius(gear) - gear.module * 1.25
  const holes = []
  if (gear.spokes) {
    const rim = root - Math.max(0.0018, root * 0.14)
    const hub = Math.max(0.0028, root * 0.22)
    // Each spoke as wide at its root as toward the rim, so the windows taper.
    const spoke = 0.0016 + root * 0.05
    for (let index = 0; index < gear.spokes; index++) {
      const middle = (index + 0.5) / gear.spokes * Math.PI * 2
      const half = Math.PI / gear.spokes - spoke / ((hub + rim) / 2)
      holes.push(window(hub, rim, middle - half, middle + half, 3 * detail))
    }
  }
  const part = plate(toothOutline(gear, detail), thickness, {
    holes,
    kind,
  })
  part.userData.tip = tip
  return part
}

/**
 * A cheap wheel for a long train, whose teeth and spokes its shader cuts out: a polygon round the origin `radius` meters out to its corners, facing +z, `thickness` thick, with the wall round its rim, which the teeth’s tips show on, but without the walls of the gaps between them. Its `uv` are its own coordinates in meters, on its face and its wall alike.
 */
export function discWheel(radius: number, sides: number, thickness: number, kind: number) {
  const corner = radius / Math.cos(Math.PI / sides)
  const position: Array<number> = []
  const at = (index: number, z: number) => {
    const angle = index / sides * Math.PI * 2
    return [Math.cos(angle) * corner, Math.sin(angle) * corner, z] as const
  }
  for (let index = 1; index < sides - 1; index++) {
    position.push(...at(0, thickness), ...at(index, thickness), ...at(index + 1, thickness))
  }
  for (let index = 0; index < sides; index++) {
    const [a, b, c, d] = [at(index, 0), at(index + 1, 0), at(index + 1, thickness), at(index, thickness)]
    position.push(...a, ...b, ...c, ...a, ...c, ...d)
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.computeVertexNormals()
  return ornament(geometry, {kind})
}

/** The point `radius` meters out from the origin at `angle` radians, lying on z = 0. */
const polar = (angle: number, radius: number): OrnamentPoint => [Math.cos(angle) * radius, Math.sin(angle) * radius, 0]
/** A flat spiral strip like a balance’s hairspring, `turns` times round from `inner` to `outer` meters, `width` wide, lying on z = 0 and facing +z. */
export function spiralStrip(inner: number, outer: number, turns: number, width: number, steps: number) {
  const position: Array<number> = []
  for (let step = 0; step < steps; step++) {
    const [t0, t1] = [step / steps, (step + 1) / steps]
    const [a0, a1] = [t0 * turns * Math.PI * 2, t1 * turns * Math.PI * 2]
    const [r0, r1] = [inner + (outer - inner) * t0, inner + (outer - inner) * t1]
    const corners = [polar(a0, r0 - width / 2), polar(a0, r0 + width / 2), polar(a1, r1 + width / 2), polar(a1, r1 - width / 2)]
    for (const index of [0, 1, 2, 0, 2, 3]) {
      position.push(...corners[index])
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.computeVertexNormals()
  return geometry
}

/**
 * The outline of a gear round its middle, counterclockwise, one tooth centered on +x: train teeth rise from the root circle up straight flanks to a flat tip, which `detail` above 1 rounds off; club teeth lean forward and end in a broad foot like an escape wheel’s; ratchet teeth are saw teeth.
 */
function toothOutline(gear: Gear, detail: number) {
  const {module, teeth, tooth = 'train'} = gear
  const pitch = Math.PI * 2 / teeth
  const root = pitchRadius(gear) - module * 1.25
  const tip = tipRadius(gear)
  const points: Array<Vector2> = []
  const at = (radius: number, angle: number) => points.push(new Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius))
  for (let index = 0; index < teeth; index++) {
    const middle = index * pitch
    if (tooth === 'ratchet') {
      at(root, middle - pitch * 0.5)
      at(tip, middle + pitch * 0.38)
      at(tip - module * 0.25, middle + pitch * 0.46)
      continue
    }
    if (tooth === 'club') {
      // Leaning forward from a slim neck to a slanted foot.
      at(root, middle - pitch * 0.4)
      at(tip, middle + pitch * 0.02)
      at(tip, middle + pitch * 0.22)
      at(root, middle + pitch * 0.12)
      continue
    }
    at(root, middle - pitch * 0.29)
    const flank = Math.max(0, detail - 1)
    for (let step = 1; step <= flank; step++) {
      const t = step / (flank + 1)
      at(root + (tip - root) * t, middle - pitch * (0.29 - 0.12 * Math.sin(t * Math.PI / 2)))
    }
    // The tip, rounded off by as many points as the detail allows.
    const tipPoints = Math.max(2, detail + 1)
    for (let step = 0; step < tipPoints; step++) {
      const t = step / (tipPoints - 1) * 2 - 1
      at(tip - module * 0.12 * t * t * (detail > 1 ? 1 : 0), middle + pitch * 0.15 * t)
    }
    for (let step = flank; step >= 1; step--) {
      const t = step / (flank + 1)
      at(root + (tip - root) * t, middle + pitch * (0.29 - 0.12 * Math.sin(t * Math.PI / 2)))
    }
    at(root, middle + pitch * 0.29)
  }
  return points
}
/** The window between two spokes from `from` to `to` radians, between the hub and the rim, clockwise as holes go. */
function window(hub: number, rim: number, from: number, to: number, steps: number) {
  const path = new Path
  const points: Array<Vector2> = []
  for (let step = 0; step <= steps; step++) {
    const angle = from + (to - from) * step / steps
    points.push(new Vector2(Math.cos(angle) * rim, Math.sin(angle) * rim))
  }
  for (let step = steps; step >= 0; step--) {
    const angle = from + (to - from) * step / steps
    points.push(new Vector2(Math.cos(angle) * hub, Math.sin(angle) * hub))
  }
  path.setFromPoints(points.toReversed())
  return path
}
/** Leaves only the triangles that face the viewer or stand sideways, as a part whose underside lies over the plate can never show its back. */
function frontAndSides(geometry: BufferGeometry) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry
  const position = source.getAttribute('position')
  const kept: Array<number> = []
  for (let corner = 0; corner < position.count; corner += 3) {
    const ax = position.getX(corner)
    const ay = position.getY(corner)
    const bx = position.getX(corner + 1)
    const by = position.getY(corner + 1)
    const cx = position.getX(corner + 2)
    const cy = position.getY(corner + 2)
    const az = position.getZ(corner)
    const bz = position.getZ(corner + 1)
    const cz = position.getZ(corner + 2)
    // z of the face normal, unnormalized, and its length
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay)
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az)
    const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (nz < -0.5 * Math.hypot(nx, ny, nz)) {
      continue
    }
    for (let offset = 0; offset < 3; offset++) {
      kept.push(position.getX(corner + offset), position.getY(corner + offset), position.getZ(corner + offset))
    }
  }
  if (source !== geometry) {
    source.dispose()
  }
  geometry.dispose()
  const part = new BufferGeometry
  part.setAttribute('position', new BufferAttribute(new Float32Array(kept), 3))
  part.computeVertexNormals()
  return part
}
