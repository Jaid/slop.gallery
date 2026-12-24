import type {FrameSurface} from './frameAttributes.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, mx_worley_noise_float, normalLocal} from 'three/tsl'

import {visibleDetail} from '#src/lib/materials/filters.ts'

import {footprintOf} from './carving.ts'

/** What a baked dough looks like: its crumb and its crust. */
export type Dough = {
  crumb: number
  crust: number
  glaze?: number
}

type Float = Node<'float'>
export const lebkuchenDough: Dough = {
  crumb: hsl.integer(62, 66, 47),
  crust: hsl.integer(50, 66, 25),
}
/**
 * Something that has been in an oven: a soft top that has risen and cracked a little, pores where bubbles burst, darker toward every edge, flecks of spice, and flour that never quite brushed off. `browned` adds to how dark it got.
 */
export function baked(surface: FrameSurface, {crumb, crust}: Dough, browned: Float = float(0)) {
  const {cavity, position: p} = surface
  const pixel = footprintOf(surface)
  const swell = mx_noise_float(p.mul(38)).toVar('doughSwell')
  const grain = mx_noise_float(p.mul(310)).toVar('doughGrain')
  const pores = mx_worley_noise_float(p.mul(260)).smoothstep(0.17, 0.05).mul(mx_noise_float(p.mul(55)).smoothstep(-0.25, 0.4)).mul(visibleDetail(pixel, 0.0022))
  const cracks = mx_noise_float(p.mul(62).add(swell.mul(0.5))).abs().smoothstep(0.035, 0.004).mul(mx_noise_float(p.mul(17).add(9)).smoothstep(0.3, 0.52)).mul(visibleDetail(pixel, 0.002)).mul(0.6)
  const spice = mx_worley_noise_float(p.mul(520).add(3)).smoothstep(0.13, 0.05).mul(visibleDetail(pixel, 0.0014))
  const brown = cavity.negate().smoothstep(0.05, 0.75).mul(0.62).add(browned).add(swell.mul(0.2)).add(normalLocal.z.smoothstep(0.85, 0.2).mul(0.55)).clamp().toVar('doughBrown')
  const flour = mx_noise_float(p.mul(27).add(5)).smoothstep(0.2, 0.62).mul(grain.mul(0.5).add(0.5)).mul(0.13)
  const dough = mix(color(crumb), color(crust), brown).mul(grain.mul(0.12).add(1))
  return {
    color: mix(dough.mul(pores.mul(-0.42).add(1)).mul(cracks.mul(-0.5).add(1)).mul(spice.mul(-0.5).add(1)), color(hsl.integer(86, 22, 94)), flour),
    height: swell.mul(0.0011).add(grain.mul(0.00022)).sub(pores.mul(0.0009)).sub(cracks.mul(0.0009)),
    pixel,
  }
}

/** Icing sugar beaten with egg white: matte white with a soft blue shade, a few bubbles, thicker where the bag paused. */
export function royalIcing(surface: FrameSurface) {
  const {cavity, position: p} = surface
  const lumps = mx_noise_float(p.mul(110)).mul(0.5).add(0.5)
  return {
    color: mix(color(hsl.integer(84, 14, 98)), color(hsl.integer(258, 26, 83)), cavity.max(0).mul(0.55).add(lumps.mul(0.1)).add(normalLocal.y.negate().max(0).mul(0.25)).clamp()),
    height: lumps.mul(0.0004),
  }
}

/** Coarse sugar on something soft: crystals that glint one at a time over a color showing through. */
export function sugared(surface: FrameSurface, tone: Node<'vec3'>) {
  const {position: p} = surface
  const pixel = footprintOf(surface)
  const crystals = mx_worley_noise_float(p.mul(640))
  const grain = crystals.smoothstep(0.62, 0.12).mul(visibleDetail(pixel, 0.0013))
  return {
    color: mix(tone, mix(tone, color(0xFF_FF_FF), 0.72), grain.mul(0.6).add(0.12)),
    height: grain.mul(0.00042),
    grain,
  }
}
