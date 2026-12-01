import type {OrnamentOptions} from './frameGeometry.ts'

import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {cavityAttribute, ornament} from './frameGeometry.ts'

/** A corner of a cut or joined ornament, with optional grain coordinates and cavity shading. */
export type FacetVertex = readonly [x: number, y: number, z: number, u?: number, v?: number, cavity?: number]

/** Builds hard-edged ornaments whose faces need separate normals, grain directions or cavity values. */
export default class FacetedOrnament {
  readonly #cavities: Array<number> = []
  readonly #positions: Array<number> = []
  readonly #uvs: Array<number> = []

  geometry(options?: Omit<OrnamentOptions, 'cavity' | 'ownUv'>) {
    const geometry = new BufferGeometry
    geometry.setAttribute('position', new Float32BufferAttribute(this.#positions, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(this.#uvs, 2))
    geometry.setAttribute(cavityAttribute, new Float32BufferAttribute(this.#cavities, 1))
    return ornament(geometry, {
      ...options,
      ownUv: true,
    })
  }

  quad(a: FacetVertex, b: FacetVertex, c: FacetVertex, d: FacetVertex) {
    this.triangle(a, b, c)
    this.triangle(a, c, d)
  }

  /** A counterclockwise face as seen from outside the solid. */
  triangle(a: FacetVertex, b: FacetVertex, c: FacetVertex) {
    for (const [x, y, z, u = x, v = y, cavity = 0] of [a, b, c]) {
      this.#positions.push(x, y, z)
      this.#uvs.push(u, v)
      this.#cavities.push(cavity)
    }
  }
}
