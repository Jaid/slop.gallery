import type {Material, Node} from 'three/webgpu'

import {cameraPosition, positionWorld, texture, uniform, vec3} from 'three/tsl'
import {BufferGeometry, Float32BufferAttribute} from 'three/webgpu'

import {lightingPresets, useLighting} from '#src/lib/gallery/lighting.ts'

import rippleMap from './rippleMap.ts'

export type Float = Node<'float'>
export type Pair = Node<'vec2'>
export type Vector = Node<'vec3'>

export const gravity = 9.81
export const tau = 2 * Math.PI
export const eye = cameraPosition.sub(positionWorld).normalize()
// The fill seen through the vault opening falls off at night, unlike the light of the lantern by the drain.
export const fillLight = uniform(1).onFrameUpdate(() => {
  const {ambient, hemisphere} = lightingPresets[useLighting.getState().preset]
  return (hemisphere.intensity + ambient.intensity) ** 1.65
})
export const peak = (x: Float, width: number) => x.div(width).pow2().negate().exp()

// Average a highlight over the footprint of its reflected ray at glancing angles.
const streak = (d: Float, width: number) => {
  const spread = d.fwidth().mul(0.48).add(width)
  return d.div(spread).pow2().negate().exp().mul(width).div(spread)
}

// A small reflection environment particular to the cistern: cool light broken by the ribs
// overhead and a narrow warm return from the passage. The real lantern lights the water too.
export function vault(normal: Vector) {
  const facing = normal.dot(eye).abs().clamp()
  const fresnel = facing.oneMinus().pow(4)
  const ray = normal.mul(normal.dot(eye).mul(2)).sub(eye)
  const sky = ray.y.smoothstep(-0.2, 0.85)
  const window = ray.x.add(ray.y.mul(0.28)).sub(ray.z.mul(0.36))
  const ribs = ray.z.add(ray.x.mul(0.7)).add(ray.y.mul(0.24))
  const white = streak(window, 0.14).mul(0.42).add(streak(ribs.sub(0.29), 0.077)).mul(sky.mul(0.67).add(0.33))
  const amber = streak(window.add(0.64), 0.088).mul(ray.y.smoothstep(-0.8, 0.35))
  return vec3(0.13, 0.18, 0.22).mul(sky.mul(0.7).add(0.3)).mul(fresnel.add(0.09))
    .add(vec3(0.68, 0.87, 1).mul(white).add(vec3(1, 0.66, 0.32).mul(amber.mul(0.67))).mul(fresnel.mul(0.49).add(0.156)))
}

/** A quadrilateral net, with as many or few attributes per vertex as the shader needs. */
export function net(rows: number, columns: number, at: (u: number, v: number, row: number) => Record<string, Array<number>>) {
  const mesh = new BufferGeometry
  const indices: Array<number> = []
  const attributes: Record<string, {
    size: number
    values: Array<number>
  }> = {}
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const point = at(column / columns, row / rows, row)
      for (const [name, values] of Object.entries(point)) {
        attributes[name] ??= {
          size: values.length,
          values: [],
        }
        attributes[name].values.push(...values)
      }
      if (row === rows || column === columns) {
        continue
      }
      const a = row * (columns + 1) + column
      const b = a + columns + 1
      indices.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  for (const [name, {size, values}] of Object.entries(attributes)) {
    mesh.setAttribute(name, new Float32BufferAttribute(values, size))
  }
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  return mesh
}

/** Owns its geometry and one small filtered texture. All motion runs on the GPU. */
export default class Water {
  readonly parts: Array<{
    geometry: BufferGeometry
    material: Material
    name: string
    raycast?: () => void
    renderOrder: number
  }> = []

  private readonly tile = rippleMap()

  add(name: string, geometry: BufferGeometry, material: Material, renderOrder = 0) {
    material.name = name
    this.parts.push({
      name,
      geometry,
      material,
      renderOrder,
      // Neither a camera-facing particle nor a pool of reflected light on the flags is a surface to aim at.
      ...renderOrder < 0 || renderOrder > 1 ? {raycast() {}} : {},
    })
  }

  dispose() {
    this.tile.dispose()
    for (const {geometry, material} of this.parts) {
      geometry.dispose()
      material.dispose()
    }
  }

  sample(at: Pair) {
    const value = texture(this.tile, at)
    return {
      slope: value.rg.sub(0.5).mul(2),
      wave: value.b.sub(0.5).mul(2),
      bubbles: value.a,
    }
  }
}
