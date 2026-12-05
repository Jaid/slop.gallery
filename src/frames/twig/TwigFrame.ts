import type {Placement} from '../lib/frameGeometry.ts'

import hsl from 'okhsl'
import {color, float, max, mix, mx_fractal_noise_float, mx_noise_float, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, middles, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import FrameMetalMaterial, {blackIron} from '../lib/materials/FrameMetalMaterial.ts'
import {dome} from '../lib/ornaments.ts'
import {branch} from './branch.ts'

const imageDepth = -0.066
const birch = 0
const bark = 1
const grain = 2
const iron = 3
const backing = -0.069
const inset = 0.033
const root = -0.057
/** A narrow strip of birch bark behind the branches, its exposed edge rounded. */
const profile = FrameProfile.from([-0.005, imageDepth], birch)
  .line(-0.005, backing)
  .line(0.058, backing)
  .arc(0.064, -0.076, 0.32, {steps: 6})
  .line(0.064, frameBack)
  .line(-0.005, frameBack)
/** How far the branches run past their joints. */
const overhang = 0.074
/** A rail or stile with a short pruned shoot and, on the stiles, a nail driven through each joint. */
function twig(length: number, seed: number, detail: number, stile: boolean, placement: Placement) {
  const full = length + (inset + overhang) * 2
  const knots = (fromEnd: number) => (stile ? 0.022 * Math.exp(-(((fromEnd - overhang) / 0.064) ** 2)) : 0)
  const stem = branch(full, stile ? 0.0165 : 0.0175, seed, 20 * detail, Math.min(36, Math.max(14, Math.ceil(full / 0.047))) * detail, knots)
  // The shoot is seated deep in the branch, not perched on the bark. Its sawn wood echoes the larger ends.
  const t = 0.29 + seed % 2 * 0.21
  const [x, y, z] = stem.axis(t)
  const shoot = branch(0.047, 0.0061, seed + 7, 10 * detail, 5 * detail)
  const angle = seed % 2 < 1 ? 0.92 : 2.19
  for (const part of [shoot.bark, shoot.ends]) {
    part.rotateZ(angle).translate(x + 0.019 * Math.cos(angle), y + 0.019 * Math.sin(angle), z + 0.005)
  }
  const nails = stile ? place(dome(0.0045, 0.0025, {
    segments: 4,
    rings: 2,
  }), [overhang / full, 1 - overhang / full].map(share => {
    const [nx, ny, nz] = stem.surface(share, 0)
    return {
      position: [nx, ny, nz - 0.0008] as const,
      angle: Math.PI / 4,
    }
  })) : null
  return [
    [bark, place(stem.bark, [placement])],
    [bark, place(shoot.bark, [placement])],
    [grain, place(stem.ends, [placement])],
    [grain, place(shoot.ends, [placement])],
    [iron, nails && place(nails, [placement])],
  ] as const
}
/** The Lodge’s: an Adirondack frame of rough branches crossing at the corners, nailed over a panel of birch bark. */
export default class TwigFrame extends PortraitFrame {
  override readonly description = 'An Adirondack camp frame for the Lodge: crooked, lichen-spotted branches with pruned shoots and exposed end grain. The branches cross and run past their joints, held by hand-cut nails over a strip of peeling paper birch bark.'
  override readonly front = -0.002
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = 0.12
  override readonly tint = hsl.integer(68, 23, 40)
  override readonly title = 'Adirondack twig'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const detail = frameDetail(budget)
    const halfWidth = width / 2
    const halfHeight = height / 2
    const parts = middles(halfWidth, halfHeight, inset, root).flatMap((placement, index) => {
      const stile = index % 2 === 1
      return twig(stile ? height : width, [1.12, 4.1, 2.6, 5.7][index], detail, stile, placement)
    })
    return assembleFrame([...sweepProfile(profile, halfWidth, halfHeight), ...parts])
  }

  protected override createMaterials() {
    return [new BirchMaterial, new BarkMaterial, new EndGrainMaterial, new FrameMetalMaterial({metal: blackIron})]
  }
}
/**
 * Rough bark for the branches: furrowed along each branch, gray-brown over a reddish inner bark showing in the furrows, with lichen in patches. Its coordinates are the branch’s own, round it and along it.
 */
class BarkMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({roughness: 0.9})
    const surface = frameSurface()
    const p = surface.position
    const footprint = max(p.x.fwidth(), p.y.fwidth()).max(p.z.fwidth())
    // uv.x runs round the branch, uv.y along it.
    const round = surface.along.mul(Math.PI * 2)
    const along = surface.across
    const furrows = mx_noise_float(vec3(round.cos().mul(3), round.sin().mul(3), along.mul(6))).abs().smoothstep(0, 0.35).oneMinus()
    const flakes = mx_fractal_noise_float(p.mul(160), 3).mul(0.5).add(0.5)
    const lichen = mx_noise_float(p.mul(20)).mul(0.5).add(0.5).smoothstep(0.68, 0.8)
    const outer = mix(color(hsl.integer(61, 25, 30)), color(hsl.integer(76, 24, 55)), flakes)
    const barkColor = mix(mix(outer, color(hsl.integer(47, 51, 22)), furrows.mul(0.7)), color(hsl.integer(116, 35, 67)), lichen.mul(0.75))
    this.colorNode = barkColor
    this.roughnessNode = float(0.92).sub(lichen.mul(0.1))
    this.normalNode = heightNormal(furrows.mul(-0.0012).add(flakes.mul(0.0004)).mul(visibleDetail(footprint, 0.004).mul(0.7).add(0.3)))
  }
}
/** Paper birch bark: chalky white, banded by dark lenticels running along the members, peeling here and there to the tan bark under it. */
class BirchMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({roughness: 0.75})
    const surface = frameSurface()
    const p = surface.position
    const lenticels = mx_noise_float(vec3(surface.along.mul(18), surface.reach.mul(260), surface.member)).mul(0.5).add(0.5).smoothstep(0.78, 0.86)
    const peeling = mx_fractal_noise_float(vec3(surface.along.mul(6), surface.reach.mul(30), surface.member.add(4)), 3).mul(0.5).add(0.5).smoothstep(0.66, 0.7)
    const chalk = mx_noise_float(p.mul(90)).mul(0.5).add(0.5)
    const white = mix(color(hsl.integer(91, 18, 85)), color(hsl.integer(93, 26, 93)), chalk)
    this.colorNode = mix(mix(white, color(hsl.integer(56, 12, 16)), lenticels), color(hsl.integer(70, 44, 60)), peeling)
    this.normalNode = heightNormal(peeling.mul(-0.0003).sub(lenticels.mul(0.0001)))
  }
}
/** Pale torn sapwood, with off-center growth rings and a fine check running outward from the pith. */
class EndGrainMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({roughness: 0.83})
    const {along, across, position} = frameSurface()
    const p = vec2(along, across)
    const noise = mx_noise_float(vec3(p.mul(170), 1.3)).mul(0.5).add(0.5)
    const ring = p.length().mul(2900).add(noise.mul(2.5)).toVar('twigRing')
    const early = ring.sin().mul(0.5).add(0.5)
    const late = mix(early.pow(4), float(0.28), ring.fwidth().smoothstep(0.65, 2))
    const check = across.sub(along.mul(0.6)).add(noise.mul(0.0004)).abs().smoothstep(0.00055, 0.00016).mul(along.smoothstep(-0.001, 0.003)).mul(p.length().smoothstep(0.017, 0.004))
    const open = mix(color(hsl.integer(73, 47, 74)), color(hsl.integer(69, 48, 47)), late.mul(0.7).add(check.mul(0.3)))
    const fibers = mx_noise_float(position.mul(1300))
    this.colorNode = open.mul(noise.mul(0.16).add(0.92))
    this.normalNode = heightNormal(late.mul(-0.00005).sub(check.mul(0.00018)).add(fibers.mul(0.00006)))
  }
}
