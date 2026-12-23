import type {Node} from 'three/webgpu'

import {bitangentLocal, cameraPosition, modelWorldMatrixInverse, negateOnBackSide, normalGeometry, positionGeometry, tangentLocal, transformNormalToView, uv, varying, vec2, vec3, vec4} from 'three/tsl'

import {knotCurve} from '../../../lib/knotCurve.ts'
import {TAU} from '../../../lib/TAU.ts'
import {knotTubeRadius, tubeMetric} from './tubeMetric.ts'

const step = 0.02
export type TubeFrame = ReturnType<typeof tubeFrame>
/**
 * Orthonormal object-space frame of the undeformed tube, aligned with tubeMetric: `along` follows the centerline, `around` follows the circumference and `normal` points outward.
 *
 * Unlike the mesh tangents, which shear by up to 28° against the tube, the frame keeps patterns, parallax and engraved normals in one common coordinate system measured in object-space units.
 */
export function tubeFrame() {
  const tube = uv()
  const angle = tube.x.mul(TAU * 2)
  const center = knotCurve(angle)
  const forward = knotCurve(angle.add(step)).sub(center)
  const backward = center.sub(knotCurve(angle.sub(step)))
  const chord = forward.add(backward)
  const curvature = varying(forward.normalize().sub(backward.normalize()).div(chord.length().mul(0.5)))
  const axis = varying(chord.normalize())
  const normal = normalGeometry.normalize().toVar()
  const along = axis.sub(normal.mul(axis.dot(normal))).normalize().toVar()
  const around = normal.cross(along).toVar()
  /** Surface length per unit of centerline length: below 1 inside a bend, above 1 outside. */
  const stretch = curvature.dot(normal).mul(knotTubeRadius).oneMinus().clamp(0.4, 1.8).toVar()
  const view = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz.sub(positionGeometry).normalize().toVar()
  const facing = view.dot(normal).clamp().toVar()
  const slant = vec2(view.dot(along).div(stretch), view.dot(around)).toVar()
  /** Metric offset of the view ray per unit of depth below the surface, through a medium of the given IOR. Glancing rays stay bounded because refraction bends them inward. */
  const ray = (ior: number) => slant.div(view.dot(normal).pow2().oneMinus().div(ior * ior).oneMinus().sqrt().mul(ior))
  const bendLocal = (gradient: Node<'vec2'>) => normal.sub(along.mul(gradient.x.div(stretch))).sub(around.mul(gradient.y)).normalize()
  /** View-space normal of a height field with the given metric gradient. */
  const bend = (gradient: Node<'vec2'>) => negateOnBackSide(transformNormalToView(bendLocal(gradient)))
  /** Object-space direction of a metric direction. */
  const lift = (direction: Node<'vec2'>) => along.mul(direction.x).add(around.mul(direction.y))
  /** Express a metric direction in the mesh’s own tangent basis, as anisotropyNode expects it. */
  const toTangent = (direction: Node<'vec2'>) => {
    const lifted = lift(direction)
    return vec2(lifted.dot(tangentLocal), lifted.dot(vec3(bitangentLocal as unknown as Node<'vec3'>)))
  }
  return {
    along,
    around,
    bend,
    bendLocal,
    facing,
    lift,
    metric: tubeMetric(tube),
    normal,
    ray,
    slant,
    stretch,
    toTangent,
    view,
  }
}
