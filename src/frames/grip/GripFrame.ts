import type {OrnamentPoint} from '../lib/ornaments.ts'
import type {BufferGeometry} from 'three/webgpu'

import {clamp} from 'math'
import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, positionGeometry, time, vec2, vec3} from 'three/tsl'
import {DoubleSide, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, line, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {corners, joinFrame, middles, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import FrameMetalMaterial, {bronze} from '../lib/materials/FrameMetalMaterial.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {pipe, sheet, turned} from '../lib/ornaments.ts'

const stone = 0
const stud = 1
const skin = 2
const nail = 3
const imageDepth = -0.063
const profile = FrameProfile.from([-0.005, imageDepth], stone)
  .line(-0.005, -0.043)
  .line(0, -0.036)
  .line(0.005, -0.036, {material: stud})
  .line(0.013, -0.044, {material: stone})
  .line(0.02, -0.044)
  .line(0.025, -0.038)
  .line(0.062, -0.038)
  .line(0.068, -0.044)
  .line(0.071, -0.044, {material: stud})
  .line(0.077, -0.037, {material: stone})
  .line(0.085, -0.037)
  .line(0.089, -0.041)
  .line(0.089, frameBack)
  .line(-0.005, frameBack)
/** Sections from the wrist behind the slab up over its edge to the knuckles. The section turns a half turn over the stone. */
function palm(detail: number) {
  const rows = [
    [0.072, -0.068, 0.029, -0.004, -0.014],
    [0.101, -0.055, 0.035, 0.012, -0.016],
    [0.116, -0.03, 0.042, 0.021, -0.006],
    [0.115, -0.003, 0.046, 0.023, 0.009],
    [0.103, 0.011, 0.051, 0.012, 0.018],
    [0.085, 0.012, 0.052, 0.002, 0.016],
    [0.074, 0.009, 0.047, 0, 0.01],
    [0.074, 0.008, 0, 0, 0],
  ]
  const sides = 12 * detail
  return sheet(sides, rows.length - 1, (column, row) => {
    const [y, z, width, dy, dz] = rows[row]
    const a = column * Math.PI * 2 / sides
    const x = Math.cos(a)
    const sinew = Math.sin(a) * Math.sin(x * 13.7) ** 2 * (row > 3 && row < 7 ? 0.006 : 0)
    return [x * width, y + dy * Math.sin(a), z + dz * Math.sin(a) - 0.009 * x ** 2 + sinew]
  }, {
    wrap: true,
    asDrawn: true,
    cavity: () => 0,
  })
}
/** The fingers start buried in the palm. Each has two swollen joints, a slack pad and a separate, curling nail. The thumb ducks sideways around the rim. */
function digit(index: number, kind: number, detail: number) {
  const [base, spread, length, size] = [[-0.037, -0.033, 0.079, 0.87], [-0.013, -0.016, 0.104, 1], [0.012, 0.007, 0.119, 1.05], [0.037, 0.025, 0.099, 1], [0.04, 0.057, 0.055, 1.1]][index]
  const stations = [0, 0.14, 0.25, 0.42, 0.51, 0.59, 0.73, 0.81, 0.91, 0.966, 1]
  const radii = [0.009, 0.014, 0.011, 0.0095, 0.0121, 0.0094, 0.008, 0.0095, 0.0089, 0.006, 0]
  const curve = (t: number): OrnamentPoint => {
    const bent = index === 4 ? Math.sin(t * Math.PI) * 0.014 : (index - 1) * Math.sin(t * Math.PI * 1.5) * 0.003
    const z = 0.012 + 0.006 * Math.sin(Math.PI * t) + 0.005 * Math.cos(4 * Math.PI * t) - 0.03 * t ** 2
    return [base + spread * t + bent, 0.093 - t * length, z]
  }
  const finger = pipe(stations.map(curve), t => {
    const i = stations.findIndex(value => value >= t)
    if (i <= 0) {
      return radii[0] * size
    }
    const f = (t - stations[i - 1]) / (stations[i] - stations[i - 1])
    return size * (radii[i - 1] + f * (radii[i] - radii[i - 1]))
  }, detail * 6, {
    kind,
    cavity: (_, p) => clamp((0.093 - p.y) / length, 0, 1),
  })
  const [x, y, z] = curve(1)
  const tip = sheet(4 * detail, 5 * detail, (column, row) => {
    const across = column / (2 * detail) - 1
    const t = row / (5 * detail)
    const width = (1 - t) ** 0.58 * Math.min(1, t * 7) * size
    const rise = 0.019 - 0.03 * t ** 2 - 0.012 * (1 - t) ** 8
    return [x + 0.009 * across * width + (t - 0.42) * spread * 0.19, y + 0.014 - 0.036 * t, z + rise - 0.007 * across ** 2 * width]
  }, {
    kind,
    cavity: () => 1,
  })
  return [finger, tip] as const
}
/** Take the pad and nail up as one. The twitch starts at a different time in each hand and goes from the little finger to the thumb. */
function drumming() {
  const {member, cavity} = frameSurface()
  const finger = member.sub(4)
  const hand = finger.div(5).floor()
  const phase = time.mul(0.37).sub(finger.mod(5).mul(0.054)).add(hand.mul(0.39)).fract()
  const tap = phase.smoothstep(0, 0.103).mul(phase.smoothstep(0.16, 0.103)).mul(cavity.smoothstep(0.18, 0.8))
  const side = hand.div(2).floor().mul(Math.PI / 2)
  return positionGeometry.add(vec3(side.sin().mul(0.009), side.cos().mul(0.009), 0.026).mul(tap))
}

/** Not quite at rest. The hands clutch from the far side of the slab. */
export default class GripFrame extends PortraitFrame {
  override readonly description = 'Pale hands reach from behind a slab of weathered graveyard stone. Their long black nails drum on the edge in impatient little runs.'
  override readonly front = 0.055
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'heavy'
  override readonly reach = 0.15
  override readonly tint = hsl.integer(153, 18, 58)
  override readonly title = 'Death grip'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    const detail = frameDetail(budget, 3)
    const parts: Array<[number, BufferGeometry]> = []
    const bolt = turned([[0.016, -0.043], [0.019, -0.037], [0.015, -0.032], [0.012, -0.034], [0.011, -0.028], [0, -0.026]], 12 * detail)
    parts.push([stud, place(bolt, corners(x, y, 0.044, 0))])
    for (const [side, {angle = 0, position}] of middles(x, y, 0, 0).entries()) {
      const half = side % 2 ? y : x
      for (const sign of half > 0.235 ? [-1, 1] : [1]) {
        const hand = side * 2 + Number(sign > 0)
        const offset = half > 0.235 ? sign * (half - 0.1) * (0.64 + 0.23 * Math.sin(hand * 8.3)) : 0
        const scale = Math.min(half / 0.083, 0.945 + Math.cos(hand * 4.3) * 0.075)
        const fit = (part: BufferGeometry) => place(part, [{
          scale: [-sign * scale, scale, 1],
          angle: angle + Math.sin(hand * 4) * 0.12,
          position: [position[0] + offset * Math.cos(angle), position[1] + offset * Math.sin(angle), 0],
        }])
        parts.push([skin, fit(palm(detail))])
        for (let i = 0; i < 5; i++) {
          const [finger, tip] = digit(i, hand * 5 + i, detail)
          parts.push([skin, fit(finger)], [nail, fit(tip)])
        }
      }
    }
    return joinFrame([...sweepProfile(profile, x, y), ...parts])
  }

  protected override createMaterials() {
    return [new Headstone, new FrameMetalMaterial({metal: bronze}), new ColdSkin, new Fingernail]
  }
}

class ColdSkin extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.72})
    this.positionNode = drumming()
    const {cavity, position} = frameSurface()
    const stain = mx_noise_float(positionGeometry.mul(63))
    const pore = mx_noise_float(positionGeometry.mul(590)).mul(visibleDetail(position.fwidth().length(), 0.003))
    const vein = line(mx_noise_float(positionGeometry.mul(68)).add(pore.mul(0.123)), 0.044).mul(stain.smoothstep(-0.49, 0.37))
    const joints = cavity.sub(0.49).abs().min(cavity.sub(0.8).abs()).smoothstep(0.119, 0.027)
    const crease = cavity.mul(142).add(stain.mul(3)).sin().mul(joints)
    const bruise = stain.mul(0.59).add(joints.mul(0.43)).add(vein.mul(0.48)).add(cavity.smoothstep(0.8, 1)).clamp()
    const dead = mix(color(hsl.integer(167, 19, 77)), color(hsl.integer(323, 29, 34)), bruise)
    this.colorNode = dead.mul(crease.mul(0.11).add(pore.mul(0.17)).add(0.96))
    this.normalNode = heightNormal(pore.mul(0.00014).add(crease.mul(0.00023)).add(vein.mul(0.00021)))
  }
}
class Fingernail extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      side: DoubleSide,
      envMap: frameStudio,
      roughness: 0.29,
      clearcoat: 0.55,
    })
    this.positionNode = drumming()
    const {along, across} = frameSurface()
    const ridges = mx_noise_float(vec2(along.mul(27), across.mul(1.7)))
    this.colorNode = mix(color(hsl.integer(294, 28, 8)), color(hsl.integer(46, 60, 38)), across.add(ridges.mul(0.2)).smoothstep(0.5, 1))
    this.normalNode = heightNormal(ridges.mul(0.00012))
  }
}
class Headstone extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.85})
    const {position, cavity, along, reach} = frameSurface()
    const grain = mx_noise_float(position.mul(343))
    const blotch = mx_noise_float(position.mul(16)).add(mx_noise_float(position.mul(74)).mul(0.71))
    const green = blotch.add(grain.mul(0.52)).smoothstep(0.28, 0.82)
    const rock = mix(color(hsl.integer(229, 17, 26)), color(hsl.integer(107, 40, 43)), green)
    const lines = along.add(reach.mul(0.22)).add(blotch.mul(0.002))
    const scores = line(lines.mul(38).fract().sub(0.5), 0.045).mul(mx_noise_float(position.mul(28)).smoothstep(0.1, 0.47))
    this.colorNode = rock.mul(float(0.9).sub(cavity.mul(0.48)).add(grain.mul(0.28)).add(scores))
    this.normalNode = heightNormal(blotch.mul(0.0014).add(grain.mul(0.00084)).sub(scores.mul(0.0012)))
  }
}
