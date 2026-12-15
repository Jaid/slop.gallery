import type {PlanePoint, RestingSurface} from '../lib/ornaments.ts'
import type {BufferGeometry} from 'three/webgpu'

import hsl from 'okhsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {color, float, mix, mx_noise_float, mx_worley_noise_float, uv, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'
import {cedar} from 'wood-materials/timbers.ts'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, ornamentMember, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {footprintOf} from '../lib/materials/carving.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import FrameWoodMaterial from '../lib/materials/FrameWoodMaterial.ts'
import {smoothPath, tube} from '../lib/ornaments.ts'

const imageDepth = -0.055
const sawn = 0
const bark = 1
const antler = 2
const hide = 3
/** a sawn fillet of cedar at the sight edge, then a split cedar log, its bark left on, rounding over to the wall */
const profile = FrameProfile.from([-0.004, imageDepth], sawn)
  .line(-0.004, -0.046)
  .line(0.012, -0.046)
  .arc(0.112, -0.06, 0.27, {
    steps: 16,
    material: bark,
  })
  .line(0.112, frameBack)
  .line(-0.004, frameBack)
/**
 * A shed antler as it lies round the top right corner, in meters from the corner of the opening, x along the top member toward the corner and on down the right one, y out past the top member: its beam from the burr round the corner to its tip, and its tines, each springing from the beam and reaching out and up toward the viewer.
 */
const beamPoints: ReadonlyArray<PlanePoint> = [[-0.17, 0.058], [-0.12, 0.062], [-0.07, 0.066], [-0.025, 0.068], [0.016, 0.066], [0.049, 0.053], [0.065, 0.02], [0.068, -0.03], [0.065, -0.08], [0.059, -0.122]]
const tines = [
  {
    at: 0.06,
    direction: [0.55, 0.83],
    length: 0.052,
    bend: 0.3,
  },
  {
    at: 0.28,
    direction: [0.5, 0.87],
    length: 0.08,
    bend: -0.35,
  },
  {
    at: 0.55,
    direction: [0.8, 0.6],
    length: 0.074,
    bend: 0.3,
  },
  {
    at: 0.78,
    direction: [0.87, -0.5],
    length: 0.06,
    bend: -0.3,
  },
] as const
/** the beam’s radius at its burr, how far the tines rise toward the viewer for every meter they reach out, and how thick they start */
const antlerSize = {
  beam: 0.0145,
  rise: 0.3,
  tine: 0.0102,
}
/** the beam, smoothed, and its length along the way */
const beam = (() => {
  const points = smoothPath(beamPoints, 3)
  const lengths = [0]
  for (let index = 1; index < points.length; index++) {
    lengths.push(lengths[index - 1] + Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]))
  }
  /** The point a share `t` along the beam, and which way it runs there. */
  const at = (t: number) => {
    const distance = t * lengths.at(-1)!
    const index = Math.max(1, lengths.findIndex(length => length >= distance))
    const [a, b] = [points[index - 1], points[index]]
    const span = lengths[index] - lengths[index - 1] || 1
    const share = (distance - lengths[index - 1]) / span
    return {
      point: [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share] as PlanePoint,
      tangent: [(b[0] - a[0]) / span, (b[1] - a[1]) / span] as const,
    }
  }
  return {
    points,
    at,
  }
})()
/** the burr round the beam’s root, a ring of knobs, as the share of the beam it takes */
const burr = 0.045
/** The beam’s radius a share `t` along it: flaring into the burr at its root, which closes it, and tapering to its tip. */
const beamRadius = (t: number) => antlerSize.beam * Math.sqrt(Math.min(1, t / 0.008)) * (1 + 0.45 * Math.exp(-(((t - 0.022) / 0.016) ** 2))) * (1 - 0.6 * t ** 1.4)
/** a tine’s points, in the top right corner’s space, from where it springs out of the beam to its tip, bowing a little to one side */
const tinePath = ({at, direction, length, bend}: typeof tines[number]): Array<PlanePoint> => {
  const {point: [x, y]} = beam.at(at)
  const [dx, dy] = direction
  const control: Array<PlanePoint> = [0, 0.35, 0.7, 1].map(share => {
    const sway = Math.sin(share * Math.PI) * bend * length * 0.25
    return [x + dx * length * share - dy * sway, y + dy * length * share + dx * sway]
  })
  return smoothPath(control, 4)
}
/** how far out past the opening the frame reaches at most, at the tip of the furthest tine */
const tineReach = Math.max(...tines.map(tine => {
  const [x, y] = tinePath(tine).at(-1)!
  return Math.max(x, y)
}))
function merge(parts: ReadonlyArray<BufferGeometry>) {
  const merged = mergeGeometries([...parts])
  for (const part of parts) {
    part.dispose()
  }
  return merged
}
/** A lodge frame: a split cedar log with its bark on, a shed antler lying round every corner, lashed to it with rawhide. */
export default class AntlerFrame extends PortraitFrame {
  override readonly description = 'Weathered stone, warm timber and what the woods leave behind: a split cedar log round the work, sawn clean along the sight edge, its gray bark left on, deeply furrowed and crusted with lichen, and a shed antler lying round every corner, its beam pearled brown, its burr knobbed, its tines reaching out and worn white at their tips, lashed to the log with rawhide.'
  override readonly front = profile.front + antlerSize.beam * 2 + Math.max(...tines.map(tine => tine.length)) * antlerSize.rise
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = Math.max(profile.reach, tineReach + 0.002)
  override readonly tint = hsl.integer(62, 20, 40)
  override readonly title = 'Antler lodge'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    const log: RestingSurface = (x, y) => profile.heightAt(Math.max(Math.abs(x) - halfWidth, Math.abs(y) - halfHeight))
    const lying: RestingSurface = (x, y) => log(x, y) + 0.0012
    const antlers: Array<BufferGeometry> = []
    const thongs: Array<BufferGeometry> = []
    // Every corner has its own antler, the top right one’s mirrored to it.
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const) {
      const toFrame = ([x, y]: PlanePoint): PlanePoint => [sx * (halfWidth + x), sy * (halfHeight + y)]
      antlers.push(tube(beam.points.map(toFrame), beamRadius, lying, {
        sides: 6 * detail,
        flatten: 0.9,
        kind: 1,
      }))
      for (const tine of tines) {
        const path = tinePath(tine).map(toFrame)
        const [root, next] = path
        const toward = [next[0] - root[0], next[1] - root[1]]
        const reach = Math.hypot(...toward)
        const rootZ = log(...root) + beamRadius(tine.at) * 0.9
        // Rising toward the viewer as it reaches out from the beam.
        const rising: RestingSurface = (x, y) => rootZ + Math.max(0, ((x - root[0]) * toward[0] + (y - root[1]) * toward[1]) / reach) * antlerSize.rise
        antlers.push(tube(path, t => antlerSize.tine * (1 - t) ** 0.55 * (t < 0.05 ? 0.85 + t * 3 : 1), rising, {
          sides: 5 * detail,
          kind: 2,
        }))
      }
      // Two lashings of three thongs, binding the beam to the log.
      for (const share of [0.2, 0.82]) {
        const {point, tangent} = beam.at(share)
        const radius = beamRadius(share)
        const normal = [-tangent[1], tangent[0]] as const
        for (let thong = -1; thong <= 1; thong++) {
          const middle = [point[0] + tangent[0] * thong * 0.0034, point[1] + tangent[1] * thong * 0.0034] as const
          const path = Array.from({length: 7}, (_, index): PlanePoint => {
            const across = (index / 6 - 0.5) * radius * 3.4
            return toFrame([middle[0] + normal[0] * across, middle[1] + normal[1] * across])
          })
          const [ax, ay] = toFrame(middle)
          const [nx, ny] = [sx * normal[0], sy * normal[1]]
          const over: RestingSurface = (x, y) => {
            const across = Math.abs((x - ax) * nx + (y - ay) * ny)
            return log(x, y) + 0.0012 + radius * 2 * Math.sqrt(Math.max(0, 1 - (across / (radius * 1.12)) ** 2))
          }
          thongs.push(tube(path, () => 0.0014, over, {
            sides: 3,
            flatten: 0.5,
            kind: 3,
          }))
        }
      }
    }
    return assembleFrame([
      ...sweepProfile(profile, halfWidth, halfHeight),
      [antler, merge(antlers)],
      [hide, merge(thongs)],
    ])
  }

  protected override createMaterials() {
    return [
      new FrameWoodMaterial({
        timber: cedar,
        roughness: 0.65,
        grime: 0.55,
        stain: hsl.integer(70, 20, 82),
      }),
      new BarkMaterial,
      new AntlerMaterial,
      new RawhideMaterial,
    ]
  }
}
/** The bark of a split cedar log: long fibrous strips running along the member, the shallow fissures between them wandering, merging and parting, a strip broken off here and there, gray where it weathers and reddish brown where it has peeled, crusted with lichen in places. */
class BarkMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.92,
      envMap: frameStudio,
      envMapIntensity: 0.25,
    })
    const surface = frameSurface()
    const footprint = footprintOf(surface)
    const p = surface.position
    // Fissures about every centimeter round the log, wandering widely as they run along it.
    const along = surface.along.add(surface.member.mul(3.7))
    const wander = mx_noise_float(vec3(along.mul(2.2), surface.across.mul(6), 0.3)).mul(3).add(mx_noise_float(vec3(along.mul(9), surface.across.mul(20), 1.9)).mul(0.6))
    const strip = surface.across.mul(78).add(wander)
    const ridge = strip.fract().sub(0.5).abs().mul(2).oneMinus()
    // Fissures deep in some places and barely there in others, and strips broken off across.
    const depth = mx_noise_float(vec3(along.mul(14), strip.floor().mul(2.3), 4.4)).mul(0.5).add(0.5)
    const broken = mx_noise_float(vec3(along.mul(26), strip.floor().mul(5.1), 8.8)).smoothstep(0.55, 0.62)
    const crest = ridge.smoothstep(0.05, depth.mul(0.35).add(0.2)).mul(broken.mul(-0.7).add(1)).toVar('barkCrest')
    const fibers = mx_noise_float(vec3(along.mul(160), surface.across.mul(2600), 0.7)).mul(0.5).add(0.5).mul(visibleDetail(footprint, 0.0012))
    const tone = mx_noise_float(vec3(along.mul(5), strip.floor().mul(0.7), 3.1)).mul(0.5).add(0.5)
    const peeled = tone.smoothstep(0.68, 0.8).mul(crest)
    const lichen = mx_noise_float(p.mul(34).add(7.1)).smoothstep(0.52, 0.68).mul(mx_worley_noise_float(p.mul(700)).smoothstep(0.65, 0.2).mul(0.6).add(0.4)).mul(crest).mul(surface.isOrnament.oneMinus())
    const weathered = mix(color(hsl.integer(62, 9, 38)), color(hsl.integer(70, 8, 56)), tone.mul(0.5).add(fibers.mul(0.5)))
    const fresh = mix(color(hsl.integer(42, 42, 32)), color(hsl.integer(48, 40, 44)), fibers)
    const fissure = color(hsl.integer(48, 26, 14))
    this.colorNode = mix(mix(fissure, mix(weathered, fresh, peeled), crest.mul(0.85).add(0.15)), color(hsl.integer(118, 16, 64)), lichen.mul(0.75))
    this.normalNode = heightNormal(crest.mul(0.0016).add(fibers.mul(0.00012)).add(lichen.mul(0.0002)))
  }
}
/** Antler: a brown beam pearled with knobs and grooved along its length, the burr round its root knobbed and darker, every tine worn white and smooth toward its tip. */
class AntlerMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.5,
      clearcoat: 0.12,
      clearcoatRoughness: 0.4,
    })
    const surface = frameSurface()
    const p = surface.position
    const footprint = footprintOf(surface)
    // `tube` runs its uv from the root, 0, to the tip, 1, and round from one side to the other.
    const along = uv().x
    const isBeam = surface.member.round().equal(ornamentMember + 1)
    const tip = along.smoothstep(isBeam.select(float(0.82), float(0.55)), 1)
    // Grooves running along the beam and the tines, and the pearling, knobs standing on the beam toward its root.
    const round = uv().y
    const grooves = round.mul(Math.PI * 2 * 7).add(mx_noise_float(p.mul(160)).mul(2.4)).sin().abs().smoothstep(0.1, 0.6)
    const pearls = mx_worley_noise_float(p.mul(620)).smoothstep(0.5, 0.15).mul(visibleDetail(footprint, 0.0012)).mul(isBeam.select(along.smoothstep(0.45, 0.1), float(0.25)))
    const coronet = isBeam.select(along.smoothstep(burr * 1.4, burr * 0.6), float(0))
    const knobs = pearls.mul(tip.oneMinus()).max(coronet.mul(pearls.mul(0.6).add(0.4)))
    const body = mix(color(hsl.integer(55, 30, 36)), color(hsl.integer(68, 28, 58)), grooves.mul(0.55).add(knobs.mul(0.45)))
    this.colorNode = mix(body.mul(coronet.mul(-0.3).add(1)), color(hsl.integer(86, 30, 90)), tip)
    this.roughnessNode = mix(float(0.7), float(0.28), tip)
    this.normalNode = heightNormal(knobs.mul(0.00035).add(grooves.mul(0.00018)))
  }
}
/** Rawhide thongs: pale, translucent where they are stretched thin, fibrous. */
class RawhideMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.55,
      sheen: 0.4,
      sheenColor: hsl.integer(80, 40, 80),
    })
    const p = frameSurface().position
    const fibers = mx_noise_float(p.mul(600).add(4.4)).mul(0.5).add(0.5)
    this.colorNode = mix(color(hsl.integer(72, 40, 56)), color(hsl.integer(80, 36, 72)), fibers)
    this.normalNode = heightNormal(fibers.mul(0.00004))
  }
}
