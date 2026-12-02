import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {luminance as luma, mix, mx_noise_float, texture, uv, vec2, vec3} from 'three/tsl'

import CanvasMaterial from '../base/CanvasMaterial.ts'

export default class SpiritPlateCanvasMaterial extends CanvasMaterial {
  override readonly description = 'A spirit photograph on smoked silver. Move past it and a second, phosphorescent exposure of the subject slips out of register behind the glass.'
  override readonly strength = 0.68
  override readonly title = 'Spirit plate'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: 'the phantom exposure shifts against the silver as the viewing angle changes',
      },
      {
        base: 'distance',
        description: 'fine developer streaks disappear with distance',
      },
      {
        base: 'light',
        description: 'silver mirrors the lamps through smoky glass, but the afterimage gives off its own pale light',
      },
      {
        base: 'texture',
        description: 'the first exposure retains the picture; a displaced second exposure leaves a green echo on the dark side of its contours',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, luminance, map, position, uvPerMeter, view}: CanvasSurface) {
    const run = mx_noise_float(position.mul(vec2(19, 2.8)))
    const gap = run.mul(0.012).add(0.043)
    const offset = view.xy.div(view.z.max(0.38)).mul(gap).add(vec2(0.009, -0.006))
    const at = uv().sub(offset.mul(uvPerMeter))
    // Where parallax exposes the edge of the second plate, there is no latent image beyond it. Do not drag a clamped border texel into a luminous streak.
    const margin = at.min(at.oneMinus()).div(uvPerMeter)
    const present = margin.x.min(margin.y).smoothstep(0, 0.004)
    const diffusion = uvPerMeter.mul(0.004).max(uv().fwidth())
    const ghost = luma(texture(map, at.clamp()).grad(vec2(diffusion.x, 0), vec2(0, diffusion.y)).rgb).sqrt()
    const silver = luminance.sqrt()
    const echo = ghost.sub(silver).max(0).mul(present)
    const streak = mx_noise_float(position.mul(vec2(370, 16))).mul(fine(0.0035))
    material.colorNode = mix(image, vec3(0.67, 0.93, 0.86).mul(luminance), 0.48).mul(streak.mul(0.08).add(0.84))
    material.emissiveNode = vec3(0.27, 1, 0.68).mul(echo.mul(1.18).add(run.smoothstep(0.03, 0.62).mul(0.028)))
    material.metalnessNode = silver.oneMinus().mul(0.34)
    material.roughnessNode = run.mul(0.13).add(0.37)
    material.clearcoat = 0.35
    material.clearcoatRoughness = 0.22
  }
}
