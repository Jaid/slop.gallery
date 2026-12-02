import {Box3, BufferAttribute, BufferGeometry, Matrix4, Vector3} from 'three/webgpu'

import {lipPoint, mouth, septa, shellPoint} from './shell.ts'
import shellHulls from './shellHulls.ts'

const sides = 64
/** One closed surface, from the solid seed over the cut and uncut flanks, around the lip and back down the throat. */
export default class TideLedgerGeometry extends BufferGeometry {
  readonly hulls: ReturnType<typeof shellHulls>
  constructor() {
    super()
    const vertices: Array<Vector3> = []
    const indices: Array<number> = []
    const vertex = (p: Vector3) => vertices.push(p) - 1
    const face = (a: number, b: number, c: number) => {
      if (a !== b && b !== c && c !== a) {
        indices.push(a, b, c)
      }
    }
    const join = (a: Array<number>, b: Array<number>) => {
      for (let j = 0; j <= sides; j++) {
        const k = (j + 1) % a.length
        face(a[j], b[j], b[k])
        face(a[j], b[k], a[k])
      }
    }
    const ring = (sample: (s: number) => Vector3) => {
      const row = Array.from({length: sides}, (_, j) => vertex(sample(j / sides)))
      const back = sample(1)
      // One shared seam except where a strip of flat stone separates its edges under the foot.
      row.push(back.equals(vertices[row[0]]) ? row[0] : vertex(back))
      return row
    }
    const sweep = (bore: boolean) => {
      let t = bore ? septa : 0
      const tip = vertex(shellPoint(t, 0, bore))
      let last = Array.from({length: sides + 1}, () => tip)
      while (t < mouth) {
        // Spend the finer sampling on the large outer chambers and the slanted lip, not the tiny inner curl.
        t += t < 8 ? 1 / 8 : 1 / 16
        const next = ring(s => shellPoint(t, s, bore))
        if (bore) {
          join(next, last)
        } else {
          join(last, next)
        }
        last = next
      }
      return last
    }
    let last = sweep(false)
    const throat = sweep(true)
    for (let k = 1; k <= 6; k++) {
      const next = k === 6 ? throat : ring(s => lipPoint(s, Math.PI * k / 6))
      join(last, next)
      last = next
    }
    const foot = new Box3
    for (const p of vertices) {
      if (p.y === 0) {
        foot.expandByPoint(p)
      }
    }
    const center = foot.getCenter(new Vector3)
    const placement = new Matrix4
    placement.makeRotationY(-0.3) // turn the cut flank slightly toward the Salon entrance
    placement.setPosition(center.negate().applyMatrix4(placement))
    const positions = new Float32Array(vertices.length * 3)
    for (const [i, p] of vertices.entries()) {
      p.applyMatrix4(placement).toArray(positions, i * 3)
    }
    this.setIndex(indices)
    this.setAttribute('position', new BufferAttribute(positions, 3))
    this.computeVertexNormals()
    this.hulls = shellHulls(placement)
  }
}
