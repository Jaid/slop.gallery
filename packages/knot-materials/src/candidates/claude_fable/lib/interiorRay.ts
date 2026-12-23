import type {Node} from 'three/webgpu'

import {normalLocal, refract, tangentLocal, vec2} from 'three/tsl'

import {toFloat} from './toFloat.ts'
import {knotLength, tubeCircumference} from './tubeCoordinates.ts'
import {viewerFrame} from './viewerFrame.ts'

/**
 * The viewer's line of sight refracted into the surface, in object space.
 * Sampling 3D fields at `at(depth)` gives interior layers true parallax: they slide against the surface as the viewer moves,
 * and foreshorten at grazing angles the way things do under real glass, ice or resin.
 */
export function interiorRay(ior: number, normal: Node<'vec3'> = normalLocal.normalize()) {
  const {view, p} = viewerFrame()
  const incident = view.negate()
  const refracted = refract(incident, normal, 1 / ior).normalize()
// Cosine of the refracted angle; the ray always points into the surface.
  const cosRefracted = refracted.dot(normal).negate().clamp(0.08, 1)
  const at = (depth: Node<'float'> | number) => p.add(refracted.mul(toFloat(depth).div(cosRefracted)))
  const tangent = tangentLocal.xyz.normalize()
  const around = normal.cross(tangent).normalize()
// Sliding of a layer at unit depth, in tube-UV units (raw `uv()` along, `uv()` around); useful for patterned interiors.
  const slide = refracted.div(cosRefracted)
  const uvSlide = vec2(slide.dot(tangent).div(knotLength), slide.dot(around).div(tubeCircumference))
  return {
    refracted,
    cosRefracted,
    at,
    uvSlide,
    uvAt: (base: Node<'vec2'>, depth: Node<'float'> | number) => base.add(uvSlide.mul(depth)),
  }
}
/** Schlick's approximation of dielectric reflectance from the cosine between view and normal. */
export function fresnel(cosTheta: Node<'float'>, f0: number) {
  return cosTheta.clamp().oneMinus().pow(5).mul(1 - f0).add(f0)
}
