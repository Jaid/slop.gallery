import type {GalleryMetalFinish} from '#src/lib/materials/metals.ts'
import type {Vec3} from 'math'
import type {Material} from 'three/webgpu'

import {cameraProjectionMatrix, positionView, screenSize, vec3, vec4} from 'three/tsl'
import {BufferGeometry, Color, Float32BufferAttribute, MeshBasicNodeMaterial, Vector3} from 'three/webgpu'

import {planarMetalOutputs} from '#src/lib/materials/floors/planarMetalOutputs.ts'
import {createMetal} from '#src/lib/materials/metals.ts'

/** A strip may be shaded along its section (for example down into a quirk), or carry the linear colors of a diffuser. Grain runs along the first coordinate, in meters. */
type Corner = {
  grain?: readonly [number, number]
  point: Vec3
  tone?: Color | number
}

export const range = (segments: number, span = 1) => Array.from({length: segments + 1}, (_, i) => i * span / segments)
export function glow(hex: number, strength = 1) {
  const tint = new Color(hex)
  return tint.multiplyScalar(strength)
}

/** The one material of all the light sources themselves, from the lamp over the bend down to the last step. */
export function diffusers() {
  const material = new MeshBasicNodeMaterial({
    name: 'Stair lights',
    toneMapped: false,
    vertexColors: true,
  })
  // Lose the hot center of narrow strips before they shrink to a pixel across the hall, especially without temporal antialiasing. A zoom brings it back.
  const pixel = positionView.z.mul(-2).div(screenSize.y.mul(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.abs()))
  material.colorNode = vec3(pixel.smoothstep(0.009, 0.032).mul(-0.94).add(1))
  return new Batch(material)
}

/** One indexed mesh per finish. A patch shares normals within the patch but not with the next, e.g. around a bullnose but not across a chamfer. */
export default class Batch {
  private readonly colors: Array<number> = []
  private readonly grain: Array<number> = []
  private readonly indices: Array<number> = []
  private readonly normals: Array<number> = []
  private piece = 0
  private readonly positions: Array<number> = []

  constructor(readonly material: Material, private readonly timber = false) {}

  build() {
    const geometry = new BufferGeometry
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    if (this.colors.length) {
      geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    }
    if (this.grain.length) {
      geometry.setAttribute('woodGrain', new Float32BufferAttribute(this.grain, 3))
    }
    geometry.setIndex(this.indices)
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
    geometry.normalizeNormals()
    return {
      geometry,
      material: this.material,
    }
  }

  /** Columns crossed with rows give the outward normal. Closed sections wrap from the last column to the first, with no lighting seam. */
  patch<U, V>(columns: ReadonlyArray<U>, rows: ReadonlyArray<V>, corner: (u: U, v: V) => Corner, {flip = false, loop = false} = {}) {
    const width = columns.length
    const piece = ++this.piece
    const base = this.positions.length / 3
    for (const v of rows) {
      for (const u of columns) {
        const {point, tone = 1, grain} = corner(u, v)
        this.positions.push(...point)
        this.normals.push(0, 0, 0)
        if (this.material.vertexColors) {
          if (typeof tone === 'number') {
            this.colors.push(tone, tone, tone)
          } else {
            this.colors.push(tone.r, tone.g, tone.b)
          }
        }
        if (this.timber) {
          this.grain.push(...grain ?? [point[0], point[2]], piece)
        }
      }
    }
    // Average the unit normals of adjacent quads, not the areas of their triangles. A long straight run must not pull the small facets of a bend flat. Collapse the quads at turned poles to fans.
    const ab = new Vector3
    const ad = new Vector3
    const diagonal = new Vector3
    const normal = new Vector3
    const edge = (out: Vector3, from: number, to: number) => out.fromArray(this.positions, 3 * to).sub(diagonal.fromArray(this.positions, 3 * from))
    const shade = (v: number) => {
      this.normals[3 * v] += normal.x
      this.normals[3 * v + 1] += normal.y
      this.normals[3 * v + 2] += normal.z
    }
    for (let j = 0; j < rows.length - 1; j++) {
      const start = base + j * width
      for (let i = 0; i < (loop ? width : width - 1); i++) {
        const a = start + i
        const b = start + (i + 1) % width
        const c = b + width
        const d = a + width
        edge(ab, a, b)
        edge(ad, a, d)
        normal.crossVectors(ab, ad)
        if (normal.lengthSq() > 1e-18) {
          this.indices.push(a, flip ? d : b, flip ? b : d)
        }
        edge(ab, c, d)
        edge(ad, c, b)
        ab.cross(ad)
        if (ab.lengthSq() > 1e-18) {
          this.indices.push(c, flip ? b : d, flip ? d : b)
        }
        normal.add(ab).normalize()
        if (flip) {
          normal.negate()
        }
        shade(a)
        shade(b)
        shade(c)
        shade(d)
      }
    }
  }
}

/** The small fittings keep the studio highlights of the shared metals. Skip tracing the room again in each of the thin, closely spaced strips: glints from the next luminous nose crawl across them in motion. */
let outputs: ReturnType<typeof planarMetalOutputs> | undefined
export function fitting(finish: GalleryMetalFinish) {
  const material = createMetal(finish)
  outputs ??= planarMetalOutputs()
  material.mrtNode = outputs
  return new Batch(material)
}
