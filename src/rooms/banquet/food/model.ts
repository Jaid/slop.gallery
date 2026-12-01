import type {Vec3} from '#src/lib/gallery/types.ts'
import type {Color} from 'three/webgpu'

import {BufferGeometry, Float32BufferAttribute, MeshStandardNodeMaterial} from 'three/webgpu'

import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'
import {studioEnvironment} from '#src/lib/materials/metal.ts'

/** A skin through closed sections, with one fan closing each end. The section centers need not lie on a straight axis. */
export function loft<Section>(sections: ReadonlyArray<Section>, sides: number, at: (section: Section, angle: number) => Vec3) {
  const rings = sections.map(section => Array.from({length: sides}, (_, i) => ({position: at(section, i * Math.PI * 2 / sides)})))
  const center = (ring: typeof rings[number]) => ({position: ring.reduce<Vec3>(([x, y, z], {position: [px, py, pz]}) => [x + px / sides, y + py / sides, z + pz / sides], [0, 0, 0])})
  return latticeGeometry(rings, {
    start: center(rings[0]),
    end: center(rings.at(-1)!),
  })
}

/** A closed interval sampled from end to end. */
export const interval = (segments: number) => Array.from({length: segments + 1}, (_, i) => i / segments)

/** Color before placing or merging ingredients, so that each keeps its own markings. Three expects linear RGB at the vertices. */
export function tinted(geometry: BufferGeometry, tint: ((x: number, y: number, z: number, i: number) => Color) | Color) {
  const p = geometry.getAttribute('position')
  const colors = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const value = typeof tint === 'function' ? tint(p.getX(i), p.getY(i), p.getZ(i), i) : tint
    value.toArray(colors, 3 * i)
  }
  geometry.deleteAttribute('uv')
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

/** Cut-face coordinates, retained when a slice is tilted or several are batched together. */
export function planarUV(geometry: BufferGeometry, rx: number, rz: number) {
  const p = geometry.getAttribute('position')
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    uv.set([p.getX(i) / rx, p.getZ(i) / rz], i * 2)
  }
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return geometry
}

/** Softbox reflections keep the glazes readable even with the Banquet’s LED panes switched off. */
export const finish = (roughness: number, vertexColors = false) => new MeshStandardNodeMaterial({
  envMap: studioEnvironment,
  envMapIntensity: 0.48,
  roughness,
  vertexColors,
})

/** A thin folded surface, wound with the v × u normal. Both faces of a leaf take the same pigment. */
export function sheet(along: number, across: number, at: (u: number, v: number) => Vec3) {
  const positions: Array<number> = []
  const indices: Array<number> = []
  for (let i = 0; i <= along; i++) {
    for (let j = 0; j <= across; j++) {
      positions.push(...at(i / along, j / across))
      if (i === along || j === across) {
        continue
      }
      const a = i * (across + 1) + j
      const b = a + across + 1
      indices.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
