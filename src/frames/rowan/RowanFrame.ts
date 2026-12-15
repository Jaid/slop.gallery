import type {OrnamentPoint} from '../lib/ornaments.ts'
import type {BufferGeometry} from 'three/webgpu'

import hsl from 'okhsl'
import {atan, color, float, mix, mx_noise_float, normalLocal, vec2, vec3} from 'three/tsl'
import {DoubleSide, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, SphereGeometry} from 'three/webgpu'
import {cedar} from 'wood-materials/timbers.ts'

import {heightNormal, inside, line, visibleDetail} from '#src/lib/materials/filters.ts'
import {frostColors} from '#src/lib/materials/frostColors.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {along, assembleFrame, corners, ornament, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import FrameWoodMaterial from '../lib/materials/FrameWoodMaterial.ts'
import {pipe, sheet} from '../lib/ornaments.ts'

const wood = 0
const birch = 1
const twig = 2
const leaf = 3
const fruit = 4
const imageDepth = -0.06
const face = -0.028
const profile = FrameProfile.from([-0.005, imageDepth], wood)
  .line(-0.005, -0.037)
  .arc(0.005, -0.037, 0.44)
  .line(0.009, -0.048)
  .arc(0.084, -0.056, 0.28, {
    material: birch,
    steps: 14,
  })
  .line(0.084, -0.065)
  .line(0.077, -0.072, {material: wood})
  .line(0.077, frameBack)
  .line(-0.005, frameBack)
/** A frozen leaflet, folded down the midrib and curling back from its tip. Its own coordinates let the frost follow its veins. */
function leaflet(detail: number) {
  const steps = 5 * detail
  return sheet(steps, 4 * detail, (column, row) => {
    const t = column / steps
    const across = row / (2 * detail) - 1
    const width = column === steps ? 0 : Math.sin(t * Math.PI) ** 0.73
    return [t * 0.067, width * across * 0.016, Math.abs(across) * width * 0.006 + 0.009 * Math.sin(t * 4.1) + 0.016 * t]
  })
}
/** One fruiting spur. The two forks share the wood of the stem, the third pushes out toward the viewer behind the berries. */
function spray(detail: number) {
  const parts: Array<[number, BufferGeometry]> = []
  const stem: Array<OrnamentPoint> = [[-0.092, -0.042, -0.036], [-0.074, -0.025, 0], [-0.036, -0.011, 0.008], [0.006, -0.014, 0.01], [0.044, 0.002, 0.018], [0.083, 0.007, 0.019], [0.122, 0.028, 0.028]]
  parts.push([twig, pipe(stem, t => 0.008 * (1 - t ** 2), 5 * detail)])
  const joint = [-0.002, 0.021, 0.02] as const
  for (const fork of [[stem[2], [-0.031, 0.018, 0.016], [-0.057, 0.065, 0.021]], [stem[4], [0.066, 0.031, 0.02], [0.074, 0.062, 0.029]], [stem[3], joint, [-0.001, 0.046, 0.029]]] as const) {
    parts.push([twig, pipe(fork, t => 0.0045 * (1 - t), detail * 4)])
  }
  for (const sign of [-1, 1]) {
    parts.push([twig, pipe([[0.014 * sign, 0.004, 0.027], joint, [0.024 * sign, 0.03, 0.025]], 0.0023, detail * 3)])
  }
  const leaves = [
    {
      position: stem[1],
      angle: 1.3,
      scale: 0.91,
    },
    {
      position: stem[2],
      angle: -0.74,
      scale: 0.86,
    },
    {
      position: stem[4],
      angle: -0.56,
      scale: 1,
    },
    {
      position: stem[5],
      angle: 0.96,
      scale: 0.85,
    },
  ]
  parts.push([leaf, place(leaflet(detail), leaves)])
  const berries = [[-0.026, 0.029, 0.025, 0.94], [-0.001, 0.048, 0.027, 1], [0.025, 0.032, 0.028, 0.9], [0.013, 0.006, 0.029, 0.87], [-0.015, 0.002, 0.027, 0.84], [-0.002, 0.024, 0.042, 1.05]]
  const berry = new SphereGeometry(0.0165, 7 * detail, 4 * detail)
  parts.push([fruit, place(ornament(berry), berries.map(([x, y, z, scale]) => ({
    position: [x, y, z],
    scale,
  })))])
  return parts
}

/** Scarlet fruit against white bark. The frost settles on the upper side of every berry however its branch turns. */
export default class RowanFrame extends PortraitFrame {
  override readonly description = 'Sprays of scarlet rowan berries on a rail of silver birch. Frost picks out the little veins of the last leaves and caps the berries with sugar ice.'
  override readonly front = 0.033
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = 0.15
  override readonly tint = hsl.integer(28, 93, 53)
  override readonly title = 'Winter rowan'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    const sprigs = [
      ...corners(x, y, 0.034, face).map(({position, angle = 0}) => ({
        position,
        angle: angle - Math.PI / 4,
        scale: 0.96,
      })),
      ...along(x, y, 0.062, face, {
        inset: 0.219,
        spacing: 0.31,
        limit: 12,
      }).map(({position, angle = 0}, i) => {
        const scale = 0.94 + Math.sin(i * 3.8) * 0.08
        return {
          position,
          angle: angle + Math.cos(i * 4.6) * 0.09,
          scale: [i % 2 ? -scale : scale, scale, scale] as const,
        }
      }),
    ]
    const parts = spray(frameDetail(budget, 3)).map(([material, part]) => [material, place(part, sprigs)] as const)
    return assembleFrame([...sweepProfile(profile, x, y), ...parts])
  }

  protected override createMaterials() {
    return [new FrameWoodMaterial({timber: cedar}), new PaperBark, new RimedTwig, new SilverLeaf, new Berry]
  }
}

class PaperBark extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.78})
    const {along: length, across, position, cavity} = frameSurface()
    const peel = mx_noise_float(position.mul(64))
    const p = vec3(length.mul(137).add(peel.mul(0.44)), across.mul(23), 0.4)
    const stripes = mx_noise_float(p).add(mx_noise_float(p.mul(3.2)).mul(0.36))
    const lenticels = stripes.smoothstep(0.24, 0.52)
    const paper = mix(color(hsl.integer(237, 17, 74)), color(frostColors.snow), peel.add(0.55).clamp())
    this.colorNode = mix(paper, color(hsl.integer(38, 41, 18)), lenticels).mul(cavity.mul(-0.39).add(0.89))
    this.normalNode = heightNormal(lenticels.mul(-0.0016).add(peel.mul(0.001)))
  }
}
class RimedTwig extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.8})
    const {position} = frameSurface()
    const bark = mx_noise_float(position.mul(360))
    const rime = normalLocal.y.add(bark.mul(0.5)).smoothstep(0.22, 0.66)
    this.colorNode = mix(color(hsl.integer(23, 55, 24)), color(frostColors.snow), rime)
    this.normalNode = heightNormal(bark.mul(0.00028))
  }
}
class SilverLeaf extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      side: DoubleSide,
      roughness: 0.48,
    })
    const {along: length, across, position} = frameSurface()
    const side = across.sub(0.5).abs().mul(2)
    const veins = line(length.mul(8).sub(side.mul(0.84)).fract().sub(0.5), 0.044).mul(0.75)
    const ribs = veins.max(line(across.sub(0.5), 0.024))
    const dust = mx_noise_float(position.mul(330)).mul(0.34)
    const frozen = side.add(dust).smoothstep(0.47, 0.98).max(ribs)
    this.colorNode = mix(color(hsl.integer(186, 58, 31)), color(frostColors.snow), frozen)
    this.normalNode = heightNormal(frozen.mul(0.00052))
  }
}
class Berry extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      clearcoat: 0.83,
      clearcoatRoughness: 0.19,
    })
    const {position} = frameSurface()
    const grain = mx_noise_float(position.mul(623)).mul(visibleDetail(position.fwidth().length(), 0.004))
    const cap = normalLocal.y.add(grain.mul(0.54)).add(mx_noise_float(position.mul(86)).mul(0.37)).smoothstep(0.42, 0.68)
    const p = normalLocal.xy.add(vec2(0.08, 0.21))
    const calyx = inside(p.length().sub(atan(p.y, p.x).mul(5).cos().mul(0.048).add(0.115))).mul(normalLocal.z.smoothstep(0.5, 0.8))
    const pulp = mix(color(hsl.integer(18, 98, 36)), color(hsl.integer(35, 100, 60)), normalLocal.z.mul(0.45).add(0.5))
    this.colorNode = mix(mix(pulp, color(hsl.integer(38, 47, 11)), calyx), color(frostColors.snow), cap)
    this.roughnessNode = mix(float(0.23), float(0.84), cap.max(calyx))
    this.clearcoatNode = cap.oneMinus().mul(0.83)
    this.normalNode = heightNormal(cap.mul(grain.mul(0.00054).add(0.0012)).sub(calyx.mul(0.001)))
  }
}
