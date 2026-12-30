import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Panel, Wall} from './plan.ts'
import type {Material} from 'three/webgpu'

import {BufferGeometry, Color, Float32BufferAttribute, ShapeUtils, Vector2} from 'three/webgpu'

/** A position, optionally carrying a material’s four pattern coordinates. */
export type Vertex = readonly [...Vec3, number, number, number, number] | Vec3
type Tint = {brass: number} | number
/** An open section, each point giving the finish from there to the next point. */
type Section = ReadonlyArray<readonly [distance: number, drop: number, finish?: Tint]>

const same = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-5

/** A single indexed mesh per finish per room. Only exposed faces; the original slab behind the lining still seals the building, casts shadows and carries its collider. */
export class Surface {
  private readonly detail: Array<number> = []
  private readonly indices: Array<number> = []
  private readonly pigments: Array<number> = []
  private readonly positions: Array<number> = []

  constructor(readonly material: Material) {}

  /** Sweep the wall cap, joining at the actual turns of the wallpaper. Outer corners get a little level return beyond the end of a flight. */
  crown(walls: Array<Wall>, profile: Section) {
    const paths = walls.map(({start, end}) => {
      const dx = end[0] - start[0]
      const dz = end[2] - start[2]
      const length = Math.hypot(dx, dz)
      return {
        start,
        end,
        length,
        u: dx / length,
        v: dz / length,
      }
    })
    for (const {start, end, length, u, v} of paths) {
      const before = paths.find(path => same(path.end, start))
      const after = paths.find(path => same(path.start, end))
      const from = before ? v * before.u - u * before.v : 0
      const to = after ? u * after.v - v * after.u : 0
      const at = (along: number, miter: number, y: number) => profile.map(([reach, drop]): Vec3 => {
        const distance = along + miter * reach
        return [start[0] + distance * u - reach * v, y - drop, start[2] + distance * v + reach * u]
      })
      const strip = (a: Array<Vec3>, b: Array<Vec3>) => {
        for (let i = 1; i < profile.length; i++) {
          this.face(profile[i - 1][2]!, a[i - 1], b[i - 1], b[i], a[i])
        }
      }
      const a = at(0, Math.max(0, from), start[1])
      const b = at(length, -Math.max(0, to), end[1])
      strip(a, b)
      if (from < -0.5) {
        strip(at(0, from, start[1]), a)
      }
      if (to < -0.5) {
        strip(b, at(length, -to, end[1]))
      }
      // Square ends in the doorway of the solar hall.
      if (before && after) {
        continue
      }
      const section = profile.map(([reach, drop]) => new Vector2(reach, -drop))
      section.push(new Vector2(section[0].x, section.at(-1)!.y))
      const triangles = ShapeUtils.triangulateShape(section, [])
      for (const cap of [a, b]) {
        if (cap === a ? before : after) {
          continue
        }
        cap.push([cap[0][0], cap.at(-1)![1], cap[0][2]])
        for (const [i, j, k] of triangles) {
          this.face(profile[0][2]!, cap[i], cap[cap === a ? j : k], cap[cap === a ? k : j])
        }
      }
    }
  }

  /** Convex, clockwise looking down on a level face. The optional fourth through seventh coordinates are the pattern’s own. */
  face(tint: Tint, ...points: Array<Vertex>) {
    const offset = this.positions.length / 3
    const color = new Color(typeof tint === 'number' ? tint : tint.brass)
    for (const [x, y, z, u = 0, v = 0, w = 0, d = 0] of points) {
      this.positions.push(x, y, z)
      this.pigments.push(color.r, color.g, color.b, typeof tint === 'number' ? 0 : 1)
      this.detail.push(u, v, w, d)
    }
    for (let i = 2; i < points.length; i++) {
      this.indices.push(offset, offset + i - 1, offset + i)
    }
  }

  geometry() {
    const geometry = new BufferGeometry
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    if (this.pigments.some((value, i) => value !== (i % 4 === 3 ? 0 : 1))) {
      geometry.setAttribute('pigment', new Float32BufferAttribute(this.pigments, 4))
    }
    if (this.detail.some(Boolean)) {
      geometry.setAttribute('detail', new Float32BufferAttribute(this.detail, 4))
    }
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    return geometry
  }

  /** A fascia across the open end where the solar stair leaves its taller hall. */
  lintel({point, width}: Panel, drop: number, tint: Tint) {
    // Lap behind the end caps by half a centimeter, rather than sharing their plane.
    this.face(tint, point(0, 0.005, 0.045), point(width, 0.005, 0.045), point(width, 0.005, drop), point(0, 0.005, drop))
  }

  /** A mitered rectangular surround, working inward. */
  surround({width, depth, point}: Panel, profile: Section) {
    const at = (inset: number, drop: number) => [point(inset, inset, drop), point(width - inset, inset, drop), point(width - inset, depth - inset, drop), point(inset, depth - inset, drop)]
    let outer = at(profile[0][0], profile[0][1])
    for (let i = 1; i < profile.length; i++) {
      const inner = at(profile[i][0], profile[i][1])
      for (let j = 0; j < 4; j++) {
        const next = (j + 1) % 4
        this.face(profile[i - 1][2]!, outer[j], outer[next], inner[next], inner[j])
      }
      outer = inner
    }
  }

  /** Turn the shade or its seat, outside to inside. The flutes may change the radius of particular courses. */
  turn([x, y, z]: Vec3, sides: number, profile: Section, flute?: (radius: number, angle: number) => number) {
    const ring = ([radius, drop]: Section[number]) => Array.from({length: sides}, (_, i): Vertex => {
      const angle = (i + 0.5) * 2 * Math.PI / sides
      const r = flute?.(radius, angle) ?? radius
      return [x + r * Math.cos(angle), y - drop, z + r * Math.sin(angle), r / profile[0][0], 0, 0, 0]
    })
    let outer = ring(profile[0])
    for (let i = 1; i < profile.length; i++) {
      const inner = ring(profile[i])
      for (let j = 0; j < sides; j++) {
        const next = (j + 1) % sides
        this.face(profile[i - 1][2] ?? 0xFF_FF_FF, outer[j], outer[next], inner[next], ...profile[i][0] === 0 ? [] : [inner[j]])
      }
      outer = inner
    }
  }
}
