import type {BufferGeometry} from 'three/webgpu'

import {color, float, mix, mx_noise_float, normalGeometry, positionGeometry, vec3} from 'three/tsl'
import {Color, Float32BufferAttribute, MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import {studioEnvironment} from '#src/lib/materials/metal.ts'

/** A whole piece in a batch shaded with vertex colors. The recipes use local meters rather than UVs. */
export function tint(geometry: BufferGeometry, pigment: number) {
  geometry.deleteAttribute('uv')
  const linear = new Color(pigment)
  const rgb = linear.toArray()
  const colors = new Float32Array(geometry.getAttribute('position').count * 3)
  for (let i = 0; i < colors.length; i += 3) {
    colors.set(rgb, i)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

/** Larger islands of browning over little crisp blisters, on both the basted skin and the egg-washed pastry. */
export function ovenGlaze(gold: number, toast: number, roughness: number) {
  const material = new MeshPhysicalNodeMaterial({
    vertexColors: true,
    clearcoat: 0.42,
    clearcoatRoughness: 0.17,
    envMap: studioEnvironment,
    envMapIntensity: 0.85,
  })
  const p = positionGeometry
  const patch = mx_noise_float(p.mul(vec3(29, 21, 16)))
  const footprint = p.fwidth()
  const blisters = mx_noise_float(p.mul(410)).mul(visibleDetail(footprint.x.max(footprint.y).max(footprint.z), 0.003))
  const browned = normalGeometry.y.smoothstep(-0.25, 0.9).mul(0.48).add(0.14).add(patch.mul(0.33)).add(blisters.mul(0.06)).clamp(0, 1)
  material.colorNode = mix(color(gold), color(toast), browned)
  material.roughnessNode = float(roughness).add(browned.mul(0.09)).add(blisters.mul(0.05))
  material.normalNode = heightNormal(patch.mul(0.00055).add(blisters.mul(0.00035)))
  material.clearcoatNormalNode = material.normalNode
  return material
}
