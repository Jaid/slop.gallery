import type {Node} from 'three/webgpu'

import {clamp} from 'math'
import hsl from 'okhsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {abs, attribute, color, float, length, max, min, mix, mx_noise_float, normalView, positionViewDirection, select, time, uv, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial, Vector3} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, frameShapeAttribute, ornamentMember, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {footprintOf} from '../lib/materials/carving.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import FrameMetalMaterial, {satinSteel} from '../lib/materials/FrameMetalMaterial.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {pipe, turned} from '../lib/ornaments.ts'

type Float = Node<'float'>
type Vec2 = Node<'vec2'>

const imageDepth = -0.05
const aluminium = 0
const backplate = 1
const glass = 2
const fittings = 3
/** the tray the tubes stand in, sunk between a slim aluminium lip at the sight edge and another at the outer edge */
const tray = {
  from: 0.004,
  to: 0.108,
  z: -0.074,
}
const profile = FrameProfile.from([-0.004, imageDepth], aluminium)
  .line(-0.004, -0.046)
  .line(tray.from, -0.046)
  .line(tray.from, tray.z)
  .line(tray.to, tray.z, {material: backplate})
  .line(tray.to, -0.046, {material: aluminium})
  .line(0.118, -0.046)
  .line(0.118, frameBack)
  .line(-0.004, frameBack)
/** the two tubes: how far out past the opening each runs, how far its corners curve, and its color, the inner one argon blue, the outer one neon pink; their axis lies `z` in front of the frame’s middle */
const tubes = [{
  reach: 0.033,
  corner: 0.026,
  hue: [208, 100, 68],
}, {
  reach: 0.076,
  corner: 0.04,
  hue: [350, 100, 64],
}] as const
const tube = {
  radius: 0.0052,
  z: -0.0575,
  /** how far along the left member above the bottom left corner the tubes break off, where both their ends turn back into the tray through their electrodes */
  gap: [0.004, 0.056],
  /** how much of either end is painted black, as sign makers block out the electrodes’ glow */
  blockout: 0.028,
}
/** the tube supports: how far apart they stand at most and how many there are at most on a tube */
const supports = {
  spacing: 0.26,
  most: 24,
}
/** The tube’s course round an opening of `halfWidth` × `halfHeight`, `reach` out past it, corners curving `corner`: from the gap’s upper end on the left member up and round clockwise to its lower end, then both ends bending back into the tray. Points in meters, z toward the viewer. */
function course(halfWidth: number, halfHeight: number, {corner, reach}: typeof tubes[number], arcSteps: number) {
  const [a, b] = [halfWidth + reach - corner, halfHeight + reach - corner]
  const x = halfWidth + reach
  const points: Array<Vector3> = []
  const arc = (cx: number, cy: number, from: number) => {
    for (let step = 0; step <= arcSteps; step++) {
      const angle = from - step / arcSteps * Math.PI / 2
      points.push(new Vector3(cx + Math.cos(angle) * corner, cy + Math.sin(angle) * corner, tube.z))
    }
  }
  points.push(new Vector3(-x, -halfHeight + tube.gap[1], tube.z))
  arc(-a, b, Math.PI)
  arc(a, b, Math.PI / 2)
  arc(a, -b, 0)
  arc(-a, -b, -Math.PI / 2)
  points.push(new Vector3(-x, -halfHeight + tube.gap[0], tube.z))
  // Both ends bend back into the tray, through the electrodes’ boots.
  const bend = (end: Vector3, onward: Vector3) => [0.35, 0.75, 1].map(share => end.clone().addScaledVector(onward, 0.006 * Math.sin(share * Math.PI / 2)).setZ(tube.z - (tube.z - tray.z + 0.002) * (1 - Math.cos(share * Math.PI / 2))))
  const first = points[0]
  const last = points.at(-1)!
  return [...bend(first, new Vector3(0, -1, 0)).toReversed(), ...points, ...bend(last, new Vector3(0, 1, 0))]
}
/** How far the point lies from a tube’s course in the frame’s plane, round its corners and across its gap, in meters. */
function courseDistance(p: Vec2, opening: Vec2, {corner, reach}: typeof tubes[number]) {
  const inner = opening.add(reach - corner)
  const q = abs(p).sub(inner)
  const rounded = length(max(q, vec2(0))).add(min(max(q.x, q.y), 0)).sub(corner).abs()
  // Across the gap the nearest of the tube is an end.
  const x = opening.x.add(reach).negate()
  const [low, high] = [opening.y.negate().add(tube.gap[0]), opening.y.negate().add(tube.gap[1])]
  const inGap = p.y.greaterThan(low).and(p.y.lessThan(high)).and(p.x.lessThan(0)).and(abs(p.x.sub(x)).lessThan(corner))
  const ends = min(length(p.sub(vec2(x, low))), length(p.sub(vec2(x, high))))
  return select(inGap, ends, rounded)
}
/** How bright the tube of `index` burns now, 0 to 1: the blue one steady, the pink one now and then stuttering as if its transformer were failing. */
function burning(index: number): Float {
  if (index === 0) {
    return mx_noise_float(vec3(time.mul(1.7), 0.5, 0)).mul(0.03).add(0.97)
  }
  const cycle = time.div(9.5).fract()
  const failing = cycle.smoothstep(0.82, 0.83).mul(cycle.smoothstep(0.93, 0.92))
  const stutter = mx_noise_float(vec3(time.mul(22), 3.3, 0)).greaterThan(-0.05).select(float(1), float(0.08))
  return mix(float(1), stutter, failing)
}
const tint = (index: number) => color(hsl.integer(...tubes[index].hue))
/** A neon sign round the work: two glass tubes bent round it, blue inside and pink outside, standing off a black tray on acrylic supports, their ends blocked out and turned back into it through rubber boots. */
export default class NeonFrame extends PortraitFrame {
  override readonly description = 'Light, motion and impossible materials, as a sign maker bends them: two glass tubes run round the work, the inner one glowing argon blue, the outer one neon pink, standing off a tray of black powder-coated steel on frosted acrylic supports and throwing their colors onto it, between slim lips of brushed aluminium. Just above the lower left corner both tubes break off, their ends painted black, and turn back into the tray through black rubber boots, and every few seconds the pink one stutters as if its transformer were failing.'
  override readonly front = Math.max(profile.front, tube.z + tube.radius)
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'heavy'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(330, 90, 62)
  override readonly title = 'Neon sign'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    const glassParts = tubes.map((spec, index) => pipe(course(halfWidth, halfHeight, spec, 6 * detail).map(({x, y, z}) => [x, y, z] as const), tube.radius, 10 * detail, {
      kind: index + 1,
      fromEnds: true,
      cavity: 0,
    }))
    // A support under each tube on every member, more along the longer ones, clear of the corners and the gap.
    const support = turned([[0.0042, 0], [0.0042, 0.0095], [0.0062, 0.0122], [0, 0.0112]], 8 * detail, {kind: 3})
    const spots = tubes.flatMap(({corner, reach}) => [[halfWidth, halfHeight, [0, 1]], [halfHeight, halfWidth, [1, 0]], [halfWidth, halfHeight, [0, -1]], [halfHeight, halfWidth, [-1, 0]]].flatMap(([along, across, out]) => {
      const [half, side, [ox, oy]] = [along as number, across as number, out as Array<number>]
      const run = 2 * (half + reach - corner) - 0.02
      const count = clamp(Math.ceil(run / supports.spacing), 2, Math.ceil(supports.most / 4))
      return Array.from({length: count}, (_, index) => {
        const offset = -run / 2 + run * (index + 0.5) / count
        const [x, y] = ox === 0 ? [offset, oy * (side + reach)] : [ox * (side + reach), -offset]
        return {position: [x, y, tray.z] as const}
      }).filter(({position: [x, y]}) => !(x < 0 && Math.abs(x + halfWidth + reach) < 0.01 && y > -halfHeight - 0.01 && y < -halfHeight + tube.gap[1] + 0.012))
    }))
    // The boots where the ends go into the tray.
    const boot = turned([[0.0078, 0], [0.0078, 0.008], [0.0062, 0.012], [0, 0.012]], 10 * detail, {kind: 4})
    const bootSpots = tubes.flatMap(({reach}) => tube.gap.map(at => ({position: [-(halfWidth + reach), -halfHeight + at + (at === tube.gap[0] ? 0.004 : -0.004), tray.z] as const})))
    const glassGeometry = mergeGeometries(glassParts)
    for (const part of glassParts) {
      part.dispose()
    }
    // The tubes stand free of the tray but for their ends, which the tray swallows.
    return assembleFrame([
      ...sweepProfile(profile, halfWidth, halfHeight),
      [glass, glassGeometry],
      [fittings, place(support, spots)],
      [fittings, place(boot, bootSpots)],
    ])
  }

  protected override createMaterials() {
    return [
      new FrameMetalMaterial({metal: satinSteel}),
      new BackplateMaterial,
      new NeonTubeMaterial,
      new FittingMaterial,
    ]
  }
}
/** The tubes: glass glowing in their gas’ color, whitest along their middles, dark where their ends are blocked out with paint. */
class NeonTubeMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.08,
      envMap: frameStudio,
      envMapIntensity: 1.2,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
    })
    const kind = attribute<'vec4'>(frameShapeAttribute, 'vec4').x.sub(ornamentMember).round()
    const isOuter = kind.equal(2)
    const light = select(isOuter, tint(1), tint(0))
    const glow = select(isOuter, burning(1), burning(0))
    const fromEnd = uv().x
    const painted = fromEnd.smoothstep(tube.blockout + 0.002, tube.blockout - 0.002)
    const facing = normalView.dot(positionViewDirection).abs().clamp(0, 1)
    const core = facing.pow(3).mul(1.4).add(0.45)
    this.colorNode = mix(mix(light, vec3(1), 0.55), color(hsl.integer(0, 0, 4)), painted)
    this.roughnessNode = mix(float(0.08), float(0.55), painted)
    this.emissiveNode = mix(light, vec3(1), facing.pow(8).mul(0.3)).mul(core).mul(glow).mul(painted.oneMinus()).mul(3.4)
  }
}
/** The tray: black powder coat over steel, lit up beneath the tubes in their colors. */
class BackplateMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.62,
      envMap: frameStudio,
      envMapIntensity: 0.6,
    })
    const surface = frameSurface()
    const p = surface.position.xy
    const footprint = footprintOf(surface)
    const orange = mx_noise_float(surface.position.mul(900)).mul(0.5).add(0.5).mul(visibleDetail(footprint, 0.001))
    const spill = tubes.map((_, index) => {
      const distance = courseDistance(p, surface.opening, tubes[index])
      return tint(index).mul(distance.div(-0.008).exp().add(distance.div(-0.026).exp().mul(0.18))).mul(burning(index))
    }).reduce((sum, light) => sum.add(light))
    this.colorNode = color(hsl.integer(260, 4, 6)).mul(orange.mul(0.15).add(0.92))
    this.emissiveNode = spill.mul(0.24)
    this.normalNode = heightNormal(orange.mul(0.00002))
  }
}
/** The fittings: frosted acrylic supports cupping the tubes, black rubber boots over the electrodes. */
class FittingMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.35,
      envMap: frameStudio,
      envMapIntensity: 0.8,
      clearcoat: 0.5,
    })
    const kind = attribute<'vec4'>(frameShapeAttribute, 'vec4').x.sub(ornamentMember).round()
    const isBoot = kind.equal(4)
    this.colorNode = select(isBoot, color(hsl.integer(260, 3, 5)), color(hsl.integer(220, 6, 82)))
    this.roughnessNode = select(isBoot, float(0.7), float(0.3))
  }
}

