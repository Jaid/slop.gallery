import type {Node} from 'three/webgpu'

import {modelViewMatrix, normalLocal, normalViewGeometry, positionGeometry, positionViewDirection, tangentGeometry, varying, vec3, vec4, wgslFn} from 'three/tsl'

import KnotMaterial from '../../../../lib/KnotMaterial.ts'
import {proceduralNormal} from '../../../../lib/proceduralNormal.ts'

// Integrate the approximate solid angle of the *other* turns, weighted by
// the surface cosine. Evaluated at vertices, not per pixel or per light.
const aperture = wgslFn(/* wgsl */`
fn aperture(p: vec3f, n: vec3f) -> f32 {
  var occlusion = 0.0;
  for (var i = 0; i < 64; i++) {
    let a = 0.19634954085 * f32(i);
    let r = 0.225*(2.0+cos(1.5*a));
    let delta = vec3f(r*cos(a),r*sin(a),0.225*sin(1.5*a))-p;
    let inv = inverseSqrt(max(0.0001,dot(delta,delta)));
    let projection = max(0.0,dot(n,delta)*inv);
    occlusion += projection * inv*inv * length(vec2f(r,0.3375));
  }
  return exp(-0.020*occlusion);
}`)

/** Tangent frame of the undeformed tube. The shading normal may itself depend on this ray. */
export function tubeEye() {
  const n = normalViewGeometry
  const v = positionViewDirection
  // Use one geometry varying in both the normal and color stages. Reading
  // the mutable shading tangent here would evaluate the entire field twice.
  const t = varying(modelViewMatrix.mul(vec4(tangentGeometry.xyz, 0)).xyz)
  const b = n.cross(t).normalize()
  return vec3(v.dot(b.cross(n)), v.dot(b), v.dot(n).clamp())
}

/** Common physical response for the hand-authored WGSL fields in this series. */
export abstract class ReliefMaterial extends KnotMaterial {
  protected applyFinish(sample: Node) {
    // Native function return types and matrix indexing are not yet inferred by @types/three.
    const surface = (sample as Node<'mat4'>).toVar() as unknown as Record<0 | 1 | 2 | 3, Node<'vec4'>>
    const dye = surface[0]
    const light = surface[1]
    const detail = surface[2]
    const open = varying(aperture(positionGeometry, normalLocal) as Node<'float'>)
    this.colorNode = dye.rgb
    this.aoNode = open
    this.metalnessNode = dye.a
    this.emissiveNode = light.rgb.mul(open.mul(0.32).add(0.68))
    this.roughnessNode = light.a
    const normal = proceduralNormal(detail.x, 1)
    this.normalNode = normal
    this.clearcoatNode = detail.y
    this.clearcoatRoughnessNode = detail.z
    return {
      normal,
      extra: surface[3],
    }
  }
}
