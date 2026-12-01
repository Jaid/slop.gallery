import hsl from 'okhsl'
import {color, float, max, mix, mx_fractal_noise_float, mx_noise_float, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial, Vector3} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import FrameMetalMaterial, {blackIron} from '../lib/materials/FrameMetalMaterial.ts'
import {block} from '../lib/ornaments.ts'
import {branchPoint, cutBranch, nominalRadius} from './branch.ts'

const imageDepth = -0.066
const birch = 0
const bark = 1
const wood = 2
const ironwork = 3
/** a flat panel of birch bark the branches are nailed onto, its edge rounded */
const profile = FrameProfile.from([-0.005, imageDepth], birch)
  .line(-0.005, -0.068)
  .line(0.05, -0.068)
  .arc(0.058, -0.076, 0.4, {steps: 3})
  .line(0.058, frameBack)
  .line(-0.005, frameBack)
/** How far the ends run on past the crossing, and the distance of each rail or stile from the image. */
const overhang = 0.075
const offset = 0.032
const bed = -0.068
/** An Adirondack frame of rough branches crossing at the corners, nailed over a panel of birch bark. */
export default class TwigFrame extends PortraitFrame {
  override readonly description = 'An Adirondack camp frame for the Lodge: rough branches still in their furrowed, lichen-spotted bark, crossing at the corners and running on past them, nailed over a panel of paper birch bark banded with dark lenticels and peeling here and there. Short offshoots break the silhouette, pale end grain shows at the saw cuts and forged nails pin the crossings.'
  override readonly front = -0.015
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = 0.12
  override readonly tint = hsl.integer(68, 23, 40)
  override readonly title = 'Adirondack twig'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    const rails = width + (offset + overhang) * 2
    const stiles = height + (offset + overhang) * 2
    // The rails lie on the panel; the stiles cross over them in front.
    const railZ = bed + nominalRadius * 0.45
    const stileZ = bed + nominalRadius * 2.03
    const members = [
      {
        length: rails,
        r: nominalRadius,
        seed: 1,
        position: [0, halfHeight + offset, railZ],
        angle: 0,
      },
      {
        length: stiles,
        r: nominalRadius * 0.92,
        seed: 4.1,
        position: [halfWidth + offset, 0, stileZ],
        angle: -Math.PI / 2,
      },
      {
        length: rails,
        r: nominalRadius,
        seed: 2.6,
        position: [0, -halfHeight - offset, railZ],
        angle: Math.PI,
      },
      {
        length: stiles,
        r: nominalRadius * 0.92,
        seed: 5.7,
        position: [-halfWidth - offset, 0, stileZ],
        angle: Math.PI / 2,
      },
    ] as const
    const offshoots = [
      [0, -0.16, 0.071, 2.15],
      [1, 0.21, 0.059, 0.88],
      [2, -0.26, 0.057, 1.37],
    ].map(([index, t, length, direction]) => {
      const {r, seed, length: parentLength, position, angle} = members[index]
      const root = branchPoint(parentLength, r, seed, t, Math.PI / 2, new Vector3)
      // Sink its root into the parent’s bark and offset its center toward the exposed end.
      const x = root.x + Math.cos(direction) * length * 0.3
      const y = root.y + Math.sin(direction) * length * 0.3
      return {
        length,
        r: r * 0.48,
        seed: seed + 9.3,
        angle: angle + direction,
        position: [position[0] + x * Math.cos(angle) - y * Math.sin(angle), position[1] + x * Math.sin(angle) + y * Math.cos(angle), position[2] + root.z - r * 0.63] as const,
      }
    })
    return assembleFrame([
      ...sweepProfile(profile, halfWidth, halfHeight),
      ...[...members, ...offshoots].flatMap(({length, r, seed, position, angle}) => {
        const [shell, caps] = cutBranch(length, r, seed, detail)
        return [[bark, place(shell, [{
          position,
          angle,
        }])], [wood, place(caps, [{
          position,
          angle,
        }])]] as const
      }),
      [ironwork, place(block(0.0075, 0.0067, 0.003), [members[1], members[3]].flatMap(({r, seed, position, angle}) => [-1, 1].map(sign => {
        const t = sign * (halfHeight + offset) / stiles
        const top = branchPoint(stiles, r, seed, t, Math.PI / 2, new Vector3)
        return {
          position: [position[0] - top.y * Math.sign(angle), top.x * Math.sign(angle), position[2] + top.z - 0.0014] as const,
          angle: sign * seed,
        }
      })))],
    ])
  }

  protected override createMaterials() {
    return [new BirchMaterial, new BarkMaterial, new EndGrainMaterial, new FrameMetalMaterial({metal: {
      ...blackIron,
      bright: hsl.integer(68, 7, 48),
    }})]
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
    const outer = mix(color(hsl.integer(67, 19, 34)), color(hsl.integer(72, 19, 48)), flakes)
    const barkColor = mix(mix(outer, color(hsl.integer(47, 51, 22)), furrows.mul(0.7)), color(hsl.integer(119, 38, 61)), lichen.mul(0.6))
    this.colorNode = barkColor
    this.roughnessNode = float(0.92).sub(lichen.mul(0.1))
    this.normalNode = heightNormal(furrows.mul(-0.0012).add(flakes.mul(0.0004)).mul(visibleDetail(footprint, 0.004).mul(0.7).add(0.3)))
  }
}
/** Freshly exposed growth rings and a few checks running out from the pith. */
class EndGrainMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({roughness: 0.87})
    const {plane: p} = frameSurface()
    const footprint = max(p.x.fwidth(), p.y.fwidth())
    const rings = p.length().add(mx_noise_float(vec3(p.mul(150), 2)).mul(0.001)).mul(4000).sin().smoothstep(0.3, 0.8)
    const angle = p.y.atan(p.x)
    const checks = angle.mul(2.5).sin().add(angle.cos().mul(0.27)).abs().smoothstep(0.12, 0.015).mul(p.length().smoothstep(0.005, 0.009))
    const worn = visibleDetail(footprint, 0.002)
    this.colorNode = mix(color(hsl.integer(76, 56, 76)), color(hsl.integer(62, 46, 35)), rings.mul(0.4).max(checks.mul(0.85)).mul(worn).add(0.15))
    this.normalNode = heightNormal(rings.mul(-0.00005).sub(checks.mul(0.0003)).mul(worn))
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
    this.colorNode = mix(mix(white, color(hsl.integer(56, 12, 16)), lenticels), color(hsl.integer(73, 35, 67)), peeling)
    this.normalNode = heightNormal(peeling.mul(-0.0003).sub(lenticels.mul(0.0001)))
  }
}
