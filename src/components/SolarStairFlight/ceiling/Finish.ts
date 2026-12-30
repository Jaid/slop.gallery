import type {LightingModelDirectInput, Node, NodeBuilder} from 'three/webgpu'

import {attribute, float, mix, mx_noise_float, positionWorld, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial, PhysicalLightingModel} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import {studioEnvironment} from '#src/lib/materials/studio.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

/** A flush mount has an opaque back and a diffusing bowl. Roll off the very strong direct light on the soffit as if screened by that bowl, not on the wallpaper or the way below it. */
export class ScreenedLight extends PhysicalLightingModel {
  override direct(input: LightingModelDirectInput, builder: NodeBuilder) {
    const light = input.lightColor as Node<'vec3'>
    super.direct({
      ...input,
      lightColor: light.div(light.r.mul(0.235).add(1)),
    }, builder)
  }
}

export const detail = () => attribute<'vec4'>('detail', 'vec4')
export const pigment = () => attribute<'vec4'>('pigment', 'vec4')

/** Dressed profiles, with brass where the section calls for it. */
export function trim() {
  const material = new Finish('Cornice and fittings')
  const paint = pigment()
  const p = positionWorld
  const fine = visibleDetail(p.fwidth().length(), 0.012)
  const tooth = mx_noise_float(p.mul(115)).mul(fine)
  const wear = mx_noise_float(p.mul(14)).mul(0.1).add(tooth.mul(0.075))
  const tint = paint.rgb.mul(wear.add(1))
  material.envMap = studioEnvironment
  material.envMapIntensity = 0.22
  material.colorNode = tint
  material.emissiveNode = tint.mul(0.062)
  material.metalnessNode = paint.a.mul(0.65)
  material.roughnessNode = mix(float(0.77), float(0.45), paint.a).add(wear)
  material.normalNode = heightNormal(tooth.mul(0.00016))
  return material
}

/** The light itself is still the room’s point light. Only its shade glows, honey at the lip where more glass is in the way. */
export function opal() {
  const material = new Finish('Opal glass')
  const at = detail()
  const cloudy = mx_noise_float(positionWorld.mul(35)).mul(0.05).add(mx_noise_float(positionWorld.mul(92)).mul(0.018))
  const thickness = at.x.smoothstep(0.26, 1).mul(0.66).add(at.x.smoothstep(0.86, 1).mul(0.34))
  material.roughness = 0.54
  material.colorNode = vec3(0.022)
  material.emissiveNode = mix(vec3(2.1, 1.86, 1.46), vec3(0.72, 0.38, 0.13), thickness).mul(cloudy.add(1))
  return material
}

export class Finish extends MeshStandardNodeMaterial {
  constructor(name: string) {
    super()
    this.name = name
    lightIndoors(this)
    // These are tiny slivers of metal and distressed leaf. Keep their direct glints and soft environment reflection, not a second mirror image of the lamp from the screen-space ray pass.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, 1)})
  }

  override setupLightingModel() {
    return new ScreenedLight
  }
}
