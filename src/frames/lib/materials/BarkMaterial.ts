import type {FrameSurface} from './frameAttributes.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, mx_worley_noise_float, normalLocal, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, riseNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {ornamentMember} from '../frameGeometry.ts'
import {acrossPixel, footprintOf} from './carving.ts'
import {frameSurface} from './frameAttributes.ts'
import frameStudio from './frameStudio.ts'

export type BarkOptions = {
  /** the plates of the bark, the inner bark in the cracks between them and the gray the weather turns it */
  bark?: number
  crack?: number
  /** the kinds of ornaments that show their sawn ends instead */
  ends?: number
  /** how deep the bark is furrowed, 0 for young, smooth wood to 1 */
  furrows?: number
  gray?: number
  /** how much lichen and moss has settled on it, 0 to 1 */
  lichen?: number
}

type Float = Node<'float'>

/**
 * The bark of a branch or a log whose `uv` run round it as a share and along it in meters, as `branch` lays them: long plates parted by wandering cracks, cross checks, crusts of lichen and moss where the rain stands. Pieces of the kind `ends` show the rings of a sawn end, their `uv` in meters from the pith.
 */
export default class BarkMaterial extends MeshPhysicalNodeMaterial {
  constructor({bark = hsl.integer(62, 24, 45), crack = hsl.integer(50, 34, 14), ends = 2, furrows = 1, gray = hsl.integer(76, 10, 68), lichen = 0.6}: BarkOptions = {}) {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.35,
    })
    const surface = frameSurface()
    const {across: run, along: share, member, plane, position: p} = surface
    const pixel = footprintOf(surface)
    const sawn = member.sub(ornamentMember + ends).abs().lessThan(0.5)
    const turn = share.mul(Math.PI * 2)
    // Round the branch and along it, stretched the way bark tears.
    const skin = (round: number, along: number, seed: number) => mx_noise_float(vec3(turn.cos().mul(round), turn.sin().mul(round), run.mul(along).add(seed)))
    const wander = skin(1.1, 7, 3).mul(0.55).toVar('barkWander')
    const platesAt = ({across: length, along: round}: Pick<FrameSurface, 'across' | 'along'>) => mx_noise_float(vec3(round.mul(Math.PI * 2).cos().mul(3.1).add(wander), round.mul(Math.PI * 2).sin().mul(3.1).add(wander), length.mul(13)))
    const plates = platesAt(surface).toVar('barkPlates')
    const seam = plates.abs().smoothstep(0.16, 0.015).toVar('barkSeam')
    const checks = skin(2.2, 88, 5).abs().smoothstep(0.09, 0.01).mul(plates.smoothstep(-0.1, 0.4)).mul(visibleDetail(pixel, 0.004))
    const flakes = mx_noise_float(p.mul(vec3(260, 260, 260))).mul(0.5).add(0.5)
    const tone = skin(1.4, 5, 11).mul(0.5).add(0.5)
    const plate = mix(color(bark).mul(0.8), color(gray), tone.mul(0.75).add(flakes.mul(0.3)).smoothstep(0.25, 0.95))
    const cut = seam.max(checks.mul(0.7)).mul(furrows)
    let skinned: Node<'vec3'> = mix(plate, color(crack), cut.mul(0.8))
    const crust = mx_noise_float(p.mul(27).add(3.7)).smoothstep(0.24, 0.42).mul(mx_worley_noise_float(p.mul(430)).smoothstep(0.75, 0.25)).mul(lichen)
    const upward: Float = normalLocal.y.add(mx_noise_float(p.mul(48)).mul(0.9))
    const moss = upward.smoothstep(0.62, 1.05).mul(mx_noise_float(p.mul(16)).smoothstep(-0.15, 0.3)).mul(lichen)
    skinned = mix(skinned, mix(color(hsl.integer(119, 22, 63)), color(hsl.integer(97, 46, 66)), tone.smoothstep(0.45, 0.6)), crust.mul(0.85))
    skinned = mix(skinned, mix(color(hsl.integer(122, 56, 24)), color(hsl.integer(116, 62, 45)), flakes), moss.mul(0.9))
    // The ends: rings a little off center, checked from the pith.
    const pith = plane.length()
    const rings = pith.mul(2300).add(mx_noise_float(vec3(plane.mul(130), 2)).mul(3)).sin().mul(0.5).add(0.5).mul(visibleDetail(pixel, 0.0027)).add(visibleDetail(pixel, 0.0027).oneMinus().mul(0.5))
    const ray = mx_noise_float(vec3(plane.y.atan(plane.x).mul(3), 1.7, 4)).smoothstep(0.42, 0.55).mul(pith.smoothstep(0.02, 0.004))
    const wood = mix(color(hsl.integer(73, 49, 74)), color(hsl.integer(66, 50, 50)), rings.mul(0.75)).mul(ray.mul(-0.55).add(1)).mul(flakes.mul(0.25).add(0.8))
    this.colorNode = sawn.select(wood, skinned)
    this.roughnessNode = sawn.select(float(0.78), float(0.9).sub(crust.mul(0.05)))
    // From a few steps away the plates are as narrow as the pixels and still steep. They alone are sampled all across each; the rest fades.
    const {rise} = acrossPixel(point => platesAt(point).abs().smoothstep(0, 0.32).mul(0.0016 * furrows))
    const fine = visibleDetail(pixel, 0.004)
    const rest = checks.mul(-0.0006 * furrows).add(flakes.mul(0.0003).add(crust.mul(0.0005)).add(moss.mul(flakes).mul(0.0016)).mul(fine))
    this.normalNode = riseNormal(sawn.select(vec2(0), rise), heightNormal(sawn.select(rings.mul(-0.00006).sub(ray.mul(0.0004)), rest)))
  }
}
