import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

const tau = 2 * Math.PI
const chambers = 12.5 // the last chamber opens at the end of the whorl
const steps = 24 // along one chamber
const across = 24 // intervals across the whorl, from its inner to its outer lip
const endSteps = 5 // quarter-rounds at the two cut ends
const last = chambers * steps
const sole = -1.15

type Column = {
  back: number
  front: number
  x: number
  y: number
}
type Hull = {
  points: Float32Array
  share: number
}

/** A growth line, rounded on its crest with a broad valley before the next. */
const rib = (phase: number) => (0.5 + 0.5 * Math.cos(tau * phase)) ** 3
// Cosine spacing puts vertices close together around each lip, where the section turns from front to back.
const profile = Array.from({length: across + 1}, (_, j) => {
  const phi = Math.PI * j / across
  const v = (1 - Math.cos(phi)) / 2
  const sweep = v * v * (3 - 2 * v)
  return {
    v,
    arch: Math.sin(phi),
    sweep,
    // The septa bow between the lips rather than running straight out like spokes.
    bow: -0.38 * Math.sin(Math.PI * sweep) + 0.16 * (sweep - 0.5),
  }
})
/** A row of columns through the carving, from the intact back of the shell to the chamber floor or the crest of a septum on the cut face. */
function section(i: number): Array<Column> {
  const along = Math.max(0, Math.min(last, i))
  const chamber = along / steps
  const t = along / last
  const endAngle = 1.03
  const turn = endAngle - tau * 1.82 * (1 - t) + 0.8 * (t ** 4 - t)
  const keel = 1.46 + 0.035 * rib(2 * chamber - 0.28)
  const pocket = 1 - Math.max(0, Math.cos(tau * chamber)) ** 3
  const bevel = (i - along) * Math.PI / (2 * endSteps)
  return profile.map(({v, arch, sweep, bow}) => {
    const angle = turn + bow
    // Each turn grows by 3.65×. Its inner lip clears the outer lip of the previous turn, leaving a slit of daylight all the way into the eye.
    const scale = 1.55 * 3.65 ** ((angle - endAngle) / tau)
    const inner = scale * 0.53
    const outer = scale * keel
    // Shorten the outer radius to meet the sole rather than projecting both faces onto the floor. A smooth minimum rounds the shoulder of the cut.
    const sin = Math.sin(angle)
    const limit = sin < 0 ? sole / sin : Infinity
    const shoulder = 0.12
    const clipped = Math.min(outer, limit) - Math.max(0, shoulder - Math.abs(outer - limit)) ** 2 / (4 * shoulder)
    const radius = inner + (clipped - inner) * v
    // The heel thickens toward the back to carry the shell’s weight. At the open end the lip turns toward the viewer.
    const contact = Math.max(0, Math.min(1, (sole + 0.2 - outer * sin) / 0.3))
    const heel = contact ** 2 * (3 - 2 * contact)
    const bank = 0.05 + 0.21 * heel * v
    const lip = 0.19 * scale * t ** 8 * sweep
    const mid = 0.18 + radius * (0.07 * Math.cos(angle) - 0.09 * sin) - 0.32 * heel * v + lip
    const growth = rib(2 * chamber + 0.47 * arch - 0.28 * v)
    const front = mid + scale * (bank + 0.57 * arch - 1.13 * pocket * arch ** 2.4)
    const back = mid - scale * (bank + (0.71 + 0.115 * growth) * arch)
    // Roll each cut end around the exposed crescent of stone. The two surfaces meet in a single line at the nose of the round.
    const half = (front - back) / 2
    const theta = angle + Math.sin(bevel) * 0.14 * Math.tanh(half / (0.14 * radius))
    const middle = (front + back) / 2
    const rise = Math.max(0, radius * Math.sin(theta) - sole)
    return {
      x: radius * Math.cos(theta) - 0.26 - 0.16 * rise,
      y: 1.11 * rise,
      front: middle + half * Math.cos(bevel),
      back: middle - half * Math.cos(bevel),
    }
  })
}
/** The signed volume between the front and back triangles of three columns (area times mean thickness). */
function prism(a: Column, b: Column, c: Column) {
  return ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) * (a.front - a.back + b.front - b.back + c.front - c.back) / 6
}
/** Split at either foot of every septum, so no convex hull stretches from crest to crest across the hollow that separates them. */
function chamberHulls(rows: Array<Array<Column>>) {
  const cuts = [0]
  for (let i = steps / 4; i < last; i += steps / 2) {
    cuts.push(endSteps + i)
  }
  cuts.push(rows.length - 1)
  const hulls: Array<Hull> = []
  let total = 0
  for (let k = 1; k < cuts.length; k++) {
    const from = cuts[k - 1]
    const to = cuts[k]
    // The same radial chord covers less than a hand’s width in the eye but would bridge the spoon-shaped floor of a grown chamber.
    const inner = rows[to][0]
    const outer = rows[to][across]
    const span = Math.hypot(outer.x - inner.x, outer.y - inner.y)
    const bands = 2 * Math.ceil(span / 0.52) // aim for 26 cm strips, always split down the middle of the hollow
    const cut = (band: number) => Math.round(Math.acos(1 - 2 * band / bands) * across / Math.PI)
    for (let band = 0; band < bands; band++) {
      const left = cut(band)
      const right = cut(band + 1)
      const points: Array<number> = []
      let volume = 0
      for (let i = from; i <= to; i++) {
        const sample = (i - endSteps) % 2 === 0 || i === from || i === to
        for (let j = left; j <= right; j++) {
          const p = rows[i][j]
          if (sample && (j % 2 === 0 || j === left || j === right)) {
            points.push(p.x, p.y, p.back, p.x, p.y, p.front)
          }
          if (i === to || j === right) {
            continue
          }
          const next = rows[i + 1][j]
          const out = rows[i][j + 1]
          volume += prism(p, out, next) + prism(out, rows[i + 1][j + 1], next)
        }
      }
      hulls.push({
        points: new Float32Array(points),
        share: volume,
      })
      total += volume
    }
  }
  for (const hull of hulls) {
    hull.share /= total
  }
  return hulls
}

/** Suture is carved from one loosening spiral. Its chambers are deep relief on one face; the other keeps the ribs of the growing shell. */
export default class SutureGeometry extends BufferGeometry {
  readonly hulls: Array<Hull>
  constructor() {
    super()
    const rows = Array.from({length: last + 2 * endSteps + 1}, (_, i) => section(i - endSteps))
    const positions: Array<number> = []
    const indices: Array<number> = []
    const vertex = (x: number, y: number, z: number) => positions.push(x, y, z) / 3 - 1
    const mesh = rows.map((row, i) => row.map(({x, y, front, back}) => {
      const face = vertex(x, y, front)
      return [face, i === 0 || i === rows.length - 1 ? face : vertex(x, y, back)] as const
    }))
    // At each rounded end the front and back share a row; the last quad on either lip is just a triangle.
    const quad = (a: number, b: number, c: number, d: number) => {
      if (a !== b && a !== d) {
        indices.push(a, b, d)
      }
      if (b !== c && c !== d) {
        indices.push(b, c, d)
      }
    }
    for (let i = 1; i < mesh.length; i++) {
      const a = mesh[i - 1]
      const b = mesh[i]
      for (let j = 0; j < across; j++) {
        quad(a[j][0], a[j + 1][0], b[j + 1][0], b[j][0])
        quad(a[j][1], b[j][1], b[j + 1][1], a[j + 1][1])
      }
      quad(a[0][0], b[0][0], b[0][1], a[0][1])
      quad(a[across][1], b[across][1], b[across][0], a[across][0])
    }
    this.setIndex(indices)
    this.setAttribute('position', new Float32BufferAttribute(positions, 3))
    this.computeVertexNormals()
    this.hulls = chamberHulls(rows)
  }
}
