import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, luminance, mix, mx_noise_float, positionLocal, uv, vec2, vec3} from 'three/tsl'

import imagePatch from '../lib/imagePatch.ts'

/**
 * A spirit photograph on silvered glass: the image toned toward the silver’s gray under a smoky plate, with a second, latent exposure of it lying behind the glass, which slips out of register by parallax as the viewer moves and glows phosphorescent where its highlights clear the darker ink. As the poured emulsion recedes from the edges, a tide mark of bare silver shows through.
 */
export default function paintSpiritPlate(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
  const {fine, image, luminance: tone, position, view} = surface
  // Snell’s law: the tangent of the refracted ray is bounded even edge-on. The second exposure is slightly out of register even head-on.
  const underGlass = view.xy.mul(-0.034).div(float(1.48 ** 2).sub(view.xy.dot(view.xy)).sqrt())
  const mist = mx_noise_float(position.mul(vec2(8, 3.2)))
  const shift = underGlass.add(vec2(mist.mul(0.012).add(0.009), 0.006))
  const latent = luminance(imagePatch(surface, 0.004)(uv().add(shift.mul(surface.uvPerMeter)))).sqrt()
  const inset = surface.halfExtent.sub(positionLocal.xy.abs())
  // As the poured emulsion recedes, a tide mark of bare silver shows through the smoky plate.
  const shore = inset.x.min(inset.y).add(mist.mul(0.042)).add(mx_noise_float(position.mul(46)).mul(0.0038))
  const tide = shore.sub(0.012).abs().smoothstep(0, 0.0019).oneMinus().mul(fine(0.0045))
  const rim = shore.smoothstep(0.005, 0.027).oneMinus()
  const apparition = latent.sub(tone.sqrt().mul(0.93)).max(0).mul(mist.mul(0.36).add(0.86))
  const silver = tone.sqrt().oneMinus().mul(mist.mul(0.24).add(0.5)).clamp()
  const grains = mx_noise_float(position.mul(290)).mul(fine(0.0035))
  const phosphor = color(hsl.integer(165, 52, 83))
  material.colorNode = mix(image, tone.mul(vec3(0.68, 0.87, 0.79)), 0.75).add(phosphor.mul(apparition).mul(0.37)).add(vec3(0.19, 0.22, 0.205).mul(rim.mul(0.6).add(tide.mul(0.46))))
  material.emissiveNode = phosphor.mul(apparition).mul(0.69)
  material.metalnessNode = mix(silver, float(0.85), rim)
  material.roughnessNode = silver.mul(-0.22).add(grains.mul(0.085)).add(0.46)
  material.clearcoat = 0.52
  material.clearcoatRoughness = 0.16
}
