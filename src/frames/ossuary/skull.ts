import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'

import {ornament} from '../lib/frameGeometry.ts'
import {sheet} from '../lib/ornaments.ts'

/** values by how far down the skull from its crown, 0, to its chin, 1, interpolated in between */
type Table = ReadonlyArray<readonly [t: number, value: number]>

/**
 * Where the features of a human skull lie seen from the front, in units of its height from crown to chin: x to the right and y up from its middle, z toward the viewer from its foot, the plane it rests on.
 */
export const anatomy = {
  /** the sockets: their middles, half their width and height, how much their outer corners droop and how deep they sink */
  orbit: {
    x: 0.135,
    y: 0.07,
    halfWidth: 0.085,
    halfHeight: 0.072,
    droop: 0.25,
    depth: 0.22,
  },
  /** the pear of the nasal hole: its middle, half its height, half its width at its bottom and at its top and how deep it sinks */
  nose: {
    y: -0.065,
    halfHeight: 0.065,
    bottom: 0.055,
    top: 0.018,
    depth: 0.17,
  },
  /** how deep below its foot the skull’s edge sinks, so it stays buried in what it rests on as the skull turns */
  rim: -0.24,
} as const
/** The bone’s half width and forward reach from crown to chin. The cheekbones flare out past the temples; the face recedes behind the bite before the chin juts out again. */
const widths: Table = [[0, 0.03], [0.025, 0.14], [0.06, 0.21], [0.12, 0.27], [0.2, 0.305], [0.28, 0.315], [0.375, 0.312], [0.43, 0.3], [0.52, 0.318], [0.6, 0.28], [0.665, 0.236], [0.72, 0.216], [0.775, 0.228], [0.85, 0.196], [0.92, 0.148], [0.966, 0.12], [1, 0.068]]
const depths: Table = [[0, anatomy.rim], [0.025, 0.1], [0.06, 0.2], [0.12, 0.29], [0.2, 0.36], [0.28, 0.39], [0.335, 0.41], [0.4, 0.38], [0.47, 0.41], [0.53, 0.4], [0.62, 0.42], [0.663, 0.411], [0.69, 0.24], [0.72, 0.175], [0.747, 0.22], [0.775, 0.386], [0.794, 0.4], [0.85, 0.378], [0.92, 0.39], [0.968, 0.32], [1, anatomy.rim]]
/** Keep rows on the brow, both orbital rims, nasal sill and gum. Extra tessellation samples between them rather than shifting a landmark. */
const latitudes = [0, 0.014, 0.028, 0.06, 0.12, 0.2, 0.28, 0.33, 0.36, 0.382, 0.408, 0.432, 0.456, 0.483, 0.506, 0.535, 0.56, 0.587, 0.62, 0.642, 0.663, 0.678, 0.695, 0.72, 0.747, 0.775, 0.794, 0.85, 0.92, 0.955, 0.983, 1] as const
const halfSection = [0, 0.065, 0.14, 0.22, 0.31, 0.41, 0.52, 0.63, 0.75, 0.86, 0.965, 1]
const meridians = [...halfSection.slice(1).toReversed().map(v => -v), ...halfSection]
const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
/** 1 at the middle of an ellipse of the radii the offsets are divided by, falling smoothly to 0 at its edge */
const bump = (dx: number, dy: number) => smooth(1, 0, Math.hypot(dx, dy))
const superellipse = (a: number, b: number, power: number) => (Math.abs(a) ** power + Math.abs(b) ** power) ** (1 / power)
const sample = (table: Table, t: number) => {
  const next = table.findIndex(([at]) => at >= t)
  if (next <= 0) {
    return next === 0 ? table[0][1] : table.at(-1)![1]
  }
  const [t0, v0] = table[next - 1]
  const [t1, v1] = table[next]
  // Hermite interpolation with a limited tangent: round the silhouette through its measured widths without overshooting a cheekbone or the chin.
  const slope = (i: number) => (table[i + 1][1] - table[i][1]) / (table[i + 1][0] - table[i][0])
  const tangent = (i: number) => {
    if (i === 0 || i === table.length - 1) {
      return slope(Math.min(i, table.length - 2))
    }
    const [a, b] = [slope(i - 1), slope(i)]
    return a * b > 0 ? 2 * a * b / (a + b) : 0
  }
  const u = (t - t0) / (t1 - t0)
  return v0 + (v1 - v0) * u ** 2 * (3 - 2 * u) + (t1 - t0) * u * (1 - u) * ((1 - u) * tangent(next - 1) - u * tangent(next))
}
/** how far inside a socket a point lies: below 1 within it */
const orbitAt = (x: number, y: number) => {
  const {orbit} = anatomy
  const dx = Math.abs(x) - orbit.x
  return superellipse(dx / orbit.halfWidth, (y - orbit.y + dx * orbit.droop) / orbit.halfHeight, 2.6)
}
/** how far inside the nasal hole a point lies: below 1 within it */
const noseAt = (x: number, y: number) => {
  const {nose} = anatomy
  const v = (y - nose.y) / nose.halfHeight
  return superellipse(x / (nose.bottom + (nose.top - nose.bottom) * smooth(-0.6, 1, v)), v, 2.5)
}
/** how deep the sockets and the nasal hole sink at the point */
const pits = (x: number, y: number) => anatomy.orbit.depth * smooth(1.08, 0.55, orbitAt(x, y)) + anatomy.nose.depth * smooth(1.05, 0.6, noseAt(x, y))
/** The bone’s surface round the sockets and the nose: the brow ridge, the cheekbones, the hollow temples, the dental arch curving back and, on the jaw, the chin. */
const relief = (x: number, y: number) => {
  const side = Math.abs(x)
  const arch = 0.06 * Math.min(1, (x / 0.2) ** 2)
  return 0.03 * bump((side - 0.13) / 0.13, (y - 0.155) / 0.035)
    + 0.012 * bump(x / 0.05, (y - 0.135) / 0.045)
    + 0.014 * bump(x / 0.035, y / 0.05)
    + 0.05 * bump((side - 0.22) / 0.09, (y + 0.03) / 0.07)
    - 0.06 * bump((side - 0.29) / 0.07, (y - 0.08) / 0.13)
    - 0.045 * bump((side - 0.17) / 0.07, (y + 0.14) / 0.05)
    + 0.025 * bump(x / 0.09, (y + 0.45) / 0.05)
    - 0.018 * bump(x / 0.1, (y + 0.335) / 0.035)
    - arch * smooth(-0.3, -0.24, y) * smooth(-0.1, -0.17, y)
    - pits(x, y)
}
/** A transverse section, rounded all the way back into the buried rim. The cutback just inside the dental arc leaves a dark throat behind the individual enamel crowns. */
function section(t: number) {
  const halfWidth = sample(widths, t)
  const depth = sample(depths, t)
  const power = 2 + smooth(0.15, 0.35, t) * 0.8
  // The cut between the two arches runs up either side of the face: the ramus of the jaw rises to meet the cheekbone, rather than a chin floating under a horizontal slit.
  const hinge = smooth(0.3, 0.72, t) * smooth(0.96, 0.72, t)
  const rise = (share: number) => hinge * smooth(0.125, 0.24, Math.abs(share) * halfWidth)
  const y = (share: number) => 0.5 - t + 0.149 * rise(share)
  return {
    halfWidth,
    y,
    z: (share: number) => anatomy.rim + (depth + 0.115 * rise(share) - anatomy.rim) * (1 - Math.abs(share) ** power) ** (1 / power) + relief(share * halfWidth, y(share)) * (1 - share ** 8),
  }
}
const subdivide = (values: ReadonlyArray<number>, detail: number) => [values[0], ...values.slice(1).flatMap((b, i) => Array.from({length: detail}, (_, j) => values[i] + (b - values[i]) * (j + 1) / detail))]

/** A single relief from crown to chin so there is no seam where the jaw rises to meet the cheeks. UVs are meters from the skull’s middle: the shader turns the whole head about that pivot. */
export function skull(height: number, detail: number) {
  const rows = subdivide(latitudes, detail).map(section)
  const columns = subdivide(meridians, detail)
  return sheet(columns.length - 1, rows.length - 1, (column, row) => {
    const {halfWidth, y, z} = rows[row]
    const share = columns[column]
    return [share * halfWidth * height, y(share) * height, z(share) * height]
  }, {ownUv: false})
}

const roundedSquare = (v: number) => Math.sign(v) * Math.abs(v) ** 0.7

/** The two dental arcs of a skull. Each tooth shoulders out of its socket, then thins to a worn cutting edge or a canine point. Its UVs belong to the *skull*, not the tooth, so all the crowns follow the jaw as it turns. */
export function dentition(height: number, detail: number, corner: number) {
  // The same rounded rectangular cross-section on every crown, wound the other way on the upward-growing lower row.
  const sides = 8 * detail
  const rings = 2 * detail
  const ring = Array.from({length: sides}, (_, side) => {
    const angle = side / sides * 2 * Math.PI
    return [roundedSquare(Math.sin(angle)), roundedSquare(Math.cos(angle))] as const
  })
  return [false, true].flatMap(lower => {
    const gum = lower ? -0.29 : -0.154
    const socket = section(0.5 - gum)
    const pitch = lower ? 0.033 : 0.036
    // A different missing tooth in each jaw; independent of mesh resolution and image size.
    const gap = (corner * 3 + (lower ? 1 : 6)) % 8
    return Array.from({length: 8}, (_, i) => i).filter(i => i !== gap).map(i => {
      const lane = i - 3.5
      const x = lane * pitch
      const canine = Math.abs(lane) === 2.5
      const edge = (lower ? -0.24 : -0.215) + (canine ? (lower ? 0.003 : -0.012) : 0) + 0.0025 * Math.sin(i * 2.8 + corner)
      const at = (u: number, across: number, forward: number): [number, number, number] => {
        const swell = 0.7 + 0.3 * Math.sin(Math.PI * u) - (canine ? 0.42 : 0) * u ** 2
        // Leave daylight even between the two widest shoulders, including the slight lean toward the molars.
        const px = x + across * swell * pitch * 0.48 + Math.sign(lane) * 0.001 * u
        // The tooth follows the dental arch back toward the molars. Its root is completely inside the bone.
        const z = socket.z(px / socket.halfWidth) - 0.024 + 0.025 * smooth(0, 0.55, u) + forward * (0.018 - 0.01 * u ** 2)
        const py = socket.y(px / socket.halfWidth) + u * (edge - gum)
        return [px * height, py * height, z * height]
      }
      const rows = Array.from({length: rings + 1}, (_, row) => ring.map(([across, forward]) => ({position: at((canine ? 0.85 : 0.95) * row / rings, lower ? -across : across, forward)})))
      return ornament(latticeGeometry(rows, {end: {position: at(1, 0, 0.2)}}), {kind: 1})
    })
  })
}
