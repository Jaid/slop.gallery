import type {Vector3} from 'three/webgpu'

import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import shellHulls from './hulls.ts'
import {carveShell} from './shell.ts'

/** The exposed face, the convex back and one rolled edge all the way around the cut, including both ends. */
export default class TideLedgerGeometry extends BufferGeometry {
  readonly hulls: ReturnType<typeof shellHulls>
  constructor() {
    super()
    const shell = carveShell()
    const {edge, rows} = shell
    const last = rows.length - 1
    const across = rows[0].length - 1
    const positions: Array<number> = []
    const indices: Array<number> = []
    const vertex = (p: Vector3) => positions.push(p.x, p.y, p.z) / 3 - 1
    const quad = (a: number, b: number, c: number, d: number) => indices.push(a, b, d, d, b, c)
    const backs = rows.map(row => row.map(({back}) => vertex(back)))
    const fronts = rows.map(row => row.map(({front}) => vertex(front)))
    for (let i = 0; i < last; i++) {
      for (let j = 0; j < across; j++) {
        quad(backs[i][j], backs[i + 1][j], backs[i + 1][j + 1], backs[i][j + 1])
        quad(fronts[i + 1][j], fronts[i][j], fronts[i][j + 1], fronts[i + 1][j + 1])
      }
    }
    let previous = edge.map(({i, j}) => backs[i][j])
    const bevelSteps = 6
    for (let n = 1; n <= bevelSteps; n++) {
      const angle = Math.PI * n / bevelSteps
      const ring = edge.map(({i, j, halfRound}) => {
        const {back, front} = rows[i][j]
        return n === bevelSteps ? fronts[i][j] : vertex(back.clone().lerp(front, (1 - Math.cos(angle)) / 2).addScaledVector(halfRound, Math.sin(angle)))
      })
      for (let k = 0; k < edge.length; k++) {
        const next = (k + 1) % edge.length
        quad(previous[next], previous[k], ring[k], ring[next])
      }
      previous = ring
    }
    this.setIndex(indices)
    this.setAttribute('position', new Float32BufferAttribute(positions, 3))
    this.computeVertexNormals()
    this.hulls = shellHulls(shell)
  }
}
