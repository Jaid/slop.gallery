import {BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, Vector3} from 'three/webgpu'

/** Dimensions at the bench are in millimeters, angles from the front toward the wearer’s left in degrees. */
export const point = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
export const sin = (a: number) => Math.sin(a * Math.PI / 180)
export const cos = (a: number) => Math.cos(a * Math.PI / 180)
export const range = (start: number, end: number, n: number) => Array.from({length: n + 1}, (_, i) => start + (end - start) * i / n)
export const circle = (n: number) => range(-180, 180, n).slice(0, -1)
export const swell = (x: number) => Math.exp(-x * x)
export const ridge = (angle: number, halfSpan: number) => Math.max(0, 1 - Math.abs(angle) / halfSpan)
export type Surface = (u: number, v: number) => Vector3
export type Curve = (t: number) => Vector3

/** Positive wear marks the burnished ridges, negative wear the protected hollows and iron scale. */
export type SurfaceFinish = {
  color: number
  metal: number
  rough: number
  wear: number
}
/** A section of a raised plate: height, half breadth, front and rear reach, then center line. */
type Section = [height: number, width: number, front: number, back: number, x?: number, z?: number]

/** Interpolate sections from top to bottom. Extra iron is measured radially, for lapping or embossing. */
export function form(...sections: Array<Section>) {
  return (angle: number, y: number, extra = 0) => {
    const i = Math.max(1, sections.findIndex(row => row[0] <= y))
    const last = y < sections.at(-1)![0] ? sections.length - 1 : i
    const a = sections[last - 1]
    const b = sections[last]
    const t = Math.min(1, Math.max(0, (a[0] - y) / (a[0] - b[0])))
    const mix = (k: number) => (a[k] ?? 0) * (1 - t) + (b[k] ?? 0) * t
    return point(mix(4) + (mix(1) + extra) * sin(angle), y, mix(5) + (mix(cos(angle) > 0 ? 2 : 3) + extra) * cos(angle))
  }
}
/** The normal of a plate sampled rightward and downward as seen from outside. */
export function facing(at: Surface, u: number, v: number) {
  const across = at(u + 0.001, v).sub(at(u - 0.001, v))
  return at(u, v + 0.001).sub(at(u, v - 0.001)).cross(across).normalize()
}

export function proud(at: Surface, u: number, v: number, height: number) {
  return at(u, v).addScaledVector(facing(at, u, v), height)
}
export const finish = (color: number, rough = 0.33, metal = 0.92, wear = 0): SurfaceFinish => ({
  color,
  rough,
  metal,
  wear,
})
export const wear = (base: SurfaceFinish, amount: number): SurfaceFinish => ({
  ...base,
  wear: amount,
})
export const voidBlack = finish(0x10_09_08, 0.9, 0)
export const hide = finish(0x37_1D_11, 0.68, 0)
export const welt = finish(0x70_38_1F, 0.58, 0)
export const scale = finish(0x34_30_2C, 0.56, 0.62, -0.5)
export const brass = finish(0xD4_91_40, 0.29, 0.84, 0.12)
// A negative metal weight distinguishes mail, which has its own ring coordinates.
const mail = finish(0x75_70_69, 0.45, -0.8)
export type Palette = {
  /** body of the plates */
  field: SurfaceFinish
  /** raised or contrasting metal */
  highlight: SurfaceFinish
  leather: SurfaceFinish
  lining: SurfaceFinish
  /** rolled perimeter */
  roll: SurfaceFinish
  stud: SurfaceFinish
}
type Paint = ((u: number, v: number) => SurfaceFinish) | SurfaceFinish
type Ends = {
  bottom?: boolean
  /** circumference of the mail in links */
  links?: number
  loop?: boolean
  top?: SurfaceFinish | boolean
}

/** Both suit and loose helmet use one indexed draw apiece, with the same two packed attributes. */
export class Inlay {
  private readonly colors = new Map<number, Color>
  private readonly face: Array<number> = []
  private readonly treatment: Array<number> = []

  add({color, rough, metal, wear: age}: SurfaceFinish, across = 0, down = 0) {
    let linear = this.colors.get(color)
    if (!linear) {
      linear = new Color(color)
      this.colors.set(color, linear)
    }
    this.face.push(linear.r, linear.g, linear.b, rough)
    this.treatment.push(metal, age, across, down)
  }

  apply(geometry: BufferGeometry) {
    geometry.setAttribute('alloy', new BufferAttribute(Uint8Array.from(this.face, x => Math.round(x * 255)), 4, true))
    geometry.setAttribute('treatment', new Float32BufferAttribute(this.treatment, 4))
  }
}

/** Lay out a plate once, in its own coordinates; fit its rolls, straps and rivets to that same surface. */
export class Smith {
  side = 1
  private readonly indices: Array<number> = []
  private readonly inlay = new Inlay
  private readonly normals: Array<number> = []
  private readonly positions: Array<number> = []

  constructor(readonly palette: Palette) {}

  build() {
    const geometry = new BufferGeometry
    geometry.setIndex(this.indices)
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
    this.inlay.apply(geometry)
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    return geometry
  }

  mail(at: Surface, heights: Array<number>, links: number) {
    // Duplicate the seam for the texture, not the metal plates.
    this.sheet(at, range(-180, 180, 20), heights, mail, {links})
  }

  /** A low headed rivet, the dark washer and the peened head sharing the outer ring. */
  pin(center: Vector3, normal: Vector3, radius = 5.2, paint = this.palette.stud) {
    const up = Math.abs(normal.y) > 0.9 ? point(0, 0, 1) : point(0, 1)
    const x = up.cross(normal).normalize()
    const y = normal.clone().cross(x)
    const pole = this.positions.length / 3
    const count = radius > 7 ? 10 : (radius > 4 ? 7 : 6)
    this.vertex(center.clone().addScaledVector(normal, radius * 0.62), normal, wear(paint, 0.4))
    for (let i = 0; i < count; i++) {
      const a = i * 360 / count
      const tangent = x.clone().multiplyScalar(cos(a)).addScaledVector(y, sin(a))
      const head = tangent.clone().addScaledVector(normal, 0.66).normalize()
      this.vertex(center.clone().addScaledVector(tangent, radius * 0.86).addScaledVector(normal, radius * 0.21), head, paint)
      this.vertex(center.clone().addScaledVector(tangent, radius * 1.18).addScaledVector(normal, -radius * 0.39), tangent, scale)
      const b = pole + 1 + 2 * i
      const c = pole + 1 + 2 * ((i + 1) % count)
      this.triangle(pole, b, c)
      this.triangle(b, b + 1, c)
      this.triangle(c, b + 1, c + 1)
    }
  }

  rivet(at: Surface, u: number, v: number, radius?: number, paint?: SurfaceFinish) {
    this.pin(at(u, v), facing(at, u, v), radius, paint)
  }

  /** A sheet, optionally joined round its axis. Chord normals keep a tiny bevel from borrowing a whole plate’s normal. */
  sheet(at: Surface, us: Array<number>, vs: Array<number>, paint: Paint, {loop, top, bottom, links}: Ends = {}) {
    const rows = vs.map(v => us.map(u => at(u, v)))
    const width = us.length
    const last = vs.length - 1
    const start = this.positions.length / 3
    const across = point()
    const along = point()
    const index = (i: number, j: number) => start + j * width + i % width
    for (const [j, row] of rows.entries()) {
      for (const [i, p] of row.entries()) {
        const u = us[i]
        const v = vs[j]
        const left = loop ? (i + width - 1) % width : Math.max(0, i - 1)
        const right = loop ? (i + 1) % width : Math.min(width - 1, i + 1)
        across.subVectors(row[right], row[left])
        along.subVectors(rows[Math.min(last, j + 1)][i], rows[Math.max(0, j - 1)][i])
        const normal = along.cross(across).normalize()
        const coating = typeof paint === 'function' ? paint(u, v) : paint
        this.vertex(p, normal, coating, links && u / 360 * links, links && -p.y / 10)
        if (!(j < last && (loop || i < width - 1))) {
          continue
        }
        this.triangle(index(i, j), index(i, j + 1), index(i + 1, j))
        this.triangle(index(i + 1, j), index(i, j + 1), index(i + 1, j + 1))
      }
    }
    const cap = (j: number) => {
      const center = rows[j].reduce((sum, p) => sum.add(p), point()).multiplyScalar(1 / width)
      const pole = this.positions.length / 3
      const normal = point()
      for (let i = 0; i < width; i++) {
        const a = rows[j][i].clone().sub(center)
        const b = rows[j][(i + 1) % width].clone().sub(center)
        normal.add(a.cross(b))
      }
      this.vertex(center, normal.normalize().multiplyScalar(j ? -1 : 1), !j && typeof top === 'object' ? top : voidBlack)
      for (let i = 0; i < width; i++) {
        const a = index(i, j)
        const b = index(i + 1, j)
        this.triangle(pole, j ? b : a, j ? a : b)
      }
    }
    if (top) {
      cap(0)
    }
    if (bottom) {
      cap(last)
    }
  }

  /** Raised on a vertical last; the rows are actual heights rather than fractions. */
  shell(at: Surface, heights: Array<number>, paint: Paint, steps = 20, ends: Ends = {}) {
    this.sheet(at, circle(steps), heights, paint, {
      loop: true,
      ...ends,
    })
  }

  /** Draw wire along a path with a parallel-transported cross section. */
  wire(path: Array<Vector3>, radius: number, paint = this.palette.roll, closed = false, facets = 6) {
    const end = path.length - 1
    let axis = point()
    const frames = path.map((p, i) => {
      const tangent = (path[i + 1] ?? (closed ? path[0] : p)).clone().sub(path[i - 1] ?? (closed ? path[end] : p)).normalize()
      if (!i) {
        axis = Math.abs(tangent.y) < 0.8 ? point(0, 1) : point(1)
      }
      const across = axis.clone().cross(tangent).normalize()
      axis = tangent.cross(across).normalize()
      return {
        p,
        axis,
        across,
      }
    })
    if (closed) {
      frames.push(frames[0])
    }
    this.sheet((a, i) => {
      const frame = frames[i]
      return frame.p.clone().addScaledVector(frame.axis, cos(a) * radius).addScaledVector(frame.across, sin(a) * radius)
    }, circle(facets), frames.map((_, i) => i), paint, {loop: true})
  }

  private triangle(a: number, b: number, c: number) {
    if (this.side > 0) {
      this.indices.push(a, b, c)
    } else {
      this.indices.push(a, c, b)
    }
  }

  private vertex(p: Vector3, normal: Vector3, coating: SurfaceFinish, u?: number, v?: number) {
    this.positions.push(this.side * p.x / 1000, p.y / 1000, p.z / 1000)
    this.normals.push(this.side * normal.x, normal.y, normal.z)
    this.inlay.add(coating, u, v)
  }
}
