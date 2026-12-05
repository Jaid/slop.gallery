import hsl from 'okhsl'
import {color, float, max, mix, mx_fractal_noise_float, mx_noise_float, select, smoothstep, vec2, vec3} from 'three/tsl'
import {BufferGeometry, Float32BufferAttribute, MeshPhysicalNodeMaterial, Vector3} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, ornament, ornamentMember, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import {triangles} from '../lib/ornaments.ts'

const imageDepth = -0.066
const birch = 0
const bark = 1
/** a flat panel of birch bark the branches are nailed onto, its edge rounded */
const profile = FrameProfile.from([-0.005, imageDepth], birch)
  .line(-0.005, -0.068)
  .line(0.07, -0.068)
  .arc(0.076, -0.076, 0.4, {steps: 3})
  .line(0.076, frameBack)
  .line(-0.005, frameBack)
/** how far the branches run on past the corners where they cross */
const overhang = 0.075
/** how far out past the opening the branches lie, how thick the rails are and how high the stiles cross over them */
const branches = {
  inner: 0.032,
  radius: 0.015,
  stile: 0.92,
  lift: 2.6,
}
/** the ornaments’ kinds, which the bark material goes by */
const kinds = {
  bark: 1,
  endGrain: 2,
} as const
/** how many pieces round a branch within {@link frameTriangleBudget}, and how close its rings lie at most, in meters */
const around = 12
const finestRing = 0.012
/** the knots along a branch, as shares of its length, which way round they swell and how far; and the stubs of cut side branches, where along, which way they point between outward, 0, and toward the viewer, 1, and how long they are */
const knots = [[0.2, 0.4, 0.3], [0.47, 2.1, 0.22], [0.71, 1.2, 0.34], [0.88, 4.4, 0.2]] as const
const stubs = [[0.33, 0.25, 1.4], [0.62, 0.8, 1], [0.79, 0.45, 1.25]] as const
/** A pseudo-random number from 0 to 1 for the number, the same on every run. */
const scatter = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43_758.5453
  return value - Math.floor(value)
}
type Ring = {
  /** how far along the limb, in meters */
  along: number
  center: Vector3
  /** how far out the bark lies from the center, by the angle round */
  radius: (angle: number) => number
  /** the two directions across the limb, which the angle turns from the first toward the second */
  u: Vector3
  v: Vector3
}
/**
 * A limb of bark through its rings, `pieces` round, its ends cut square and showing their end grain, which caps it unless `open` says which end stays open, sunk in what it grows out of: the bark’s `uv` run round it as a share of a turn and along it in meters from `seed`, the end grain’s from its middle to the bark as shares of its radius.
 */
function limb(rings: ReadonlyArray<Ring>, pieces: number, seed: number, open?: 'start') {
  const position: Array<number> = []
  const uv: Array<number> = []
  for (const {along, center, radius, u, v} of rings) {
    for (let piece = 0; piece <= pieces; piece++) {
      const angle = piece / pieces * Math.PI * 2
      const out = radius(angle)
      position.push(...center.clone().addScaledVector(u, Math.cos(angle) * out).addScaledVector(v, Math.sin(angle) * out))
      uv.push(piece / pieces, along + seed)
    }
  }
  const vertex = (ring: number, piece: number) => ring * (pieces + 1) + piece
  const index: Array<number> = []
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let piece = 0; piece < pieces; piece++) {
      // The angle turns from u toward v, which with the limb running along u × v faces the triangles out.
      const [a, b, c, d] = [vertex(ring, piece), vertex(ring + 1, piece), vertex(ring + 1, piece + 1), vertex(ring, piece + 1)]
      index.push(a, c, b, a, d, c)
    }
  }
  const side = new BufferGeometry
  side.setAttribute('position', new Float32BufferAttribute(position, 3))
  side.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  side.setIndex(index)
  side.computeVertexNormals()
  // The seam’s two columns lie on each other and share one normal.
  const normal = side.getAttribute('normal')
  for (let ring = 0; ring < rings.length; ring++) {
    const [first, last] = [vertex(ring, 0), vertex(ring, pieces)]
    const shared = new Vector3(normal.getX(first) + normal.getX(last), normal.getY(first) + normal.getY(last), normal.getZ(first) + normal.getZ(last))
    shared.normalize()
    normal.setXYZ(first, shared.x, shared.y, shared.z)
    normal.setXYZ(last, shared.x, shared.y, shared.z)
  }
  const parts = [ornament(side, {
    kind: kinds.bark,
    ownUv: true,
    cavity: 0,
  })]
  for (const [at, facing] of [[0, -1], [rings.length - 1, 1]] as const) {
    if (open === 'start' && at === 0) {
      continue
    }
    const {center, radius, u, v} = rings[at]
    const capPosition: Array<number> = []
    const capUv: Array<number> = []
    for (let piece = 0; piece < pieces; piece++) {
      // Every triangle runs from the middle to the bark, turned to face out of the end.
      const corners = facing > 0 ? [piece, piece + 1] : [piece + 1, piece]
      capPosition.push(...center)
      capUv.push(0, 0)
      for (const corner of corners) {
        const angle = corner / pieces * Math.PI * 2
        const out = radius(angle)
        capPosition.push(...center.clone().addScaledVector(u, Math.cos(angle) * out).addScaledVector(v, Math.sin(angle) * out))
        capUv.push(Math.cos(angle), Math.sin(angle))
      }
    }
    const cap = new BufferGeometry
    cap.setAttribute('position', new Float32BufferAttribute(capPosition, 3))
    cap.setAttribute('uv', new Float32BufferAttribute(capUv, 2))
    cap.computeVertexNormals()
    parts.push(ornament(cap, {
      kind: kinds.endGrain,
      ownUv: true,
      cavity: 0,
    }))
  }
  return parts
}
/** where the middle of a branch `length` long lies `x` meters along it from its middle: a gentle bow and a wander of its own, measured in meters, so long branches are as crooked as short ones */
function branchCenter(x: number, length: number, radius: number, seed: number) {
  return new Vector3(x, Math.sin(Math.PI * (x / length + 0.5)) * radius * 0.5 + radius * (0.22 * Math.sin(x / 0.55 * Math.PI * 2 + seed) + 0.09 * Math.sin(x / 0.21 * Math.PI * 2 + seed * 2.3)), radius * (0.2 * Math.sin(x / 0.47 * Math.PI * 2 + seed * 1.7) + 0.07 * Math.sin(x / 0.17 * Math.PI * 2 + seed * 3.1)))
}
/** how far out the bark of a branch lies `x` meters along it from its middle, at the angle round from outward toward the viewer: thinning toward one end, lumpy, swelling over its knots */
function branchRadius(x: number, angle: number, length: number, radius: number, seed: number) {
  const t = x / length + 0.5
  const lumps = 1 + 0.05 * Math.sin(x / 0.09 * Math.PI * 2 + seed) + 0.035 * Math.sin(angle * 3 + x / 0.13 * Math.PI * 2 + seed * 1.3)
  const swelling = knots.reduce((sum, [at, toward, size]) => sum + size * Math.exp(-(((t - at) * length / 0.022) ** 2)) * (0.35 + 0.65 * Math.max(0, Math.cos(angle - toward - seed))), 0)
  return radius * (1 - 0.18 * t) * lumps * (1 + swelling)
}
/** where a branch’s rings lie along it from its middle: as evenly as the triangles `rings` allow, at most `finest` apart, and three more over every knot, so its swelling keeps its shape however long the branch is */
function ringsAlong(length: number, rings: number, finest: number) {
  const count = Math.max(2, Math.min(rings, Math.ceil(length / finest)))
  const even = Array.from({length: count + 1}, (_, ring) => -length / 2 + length * ring / count)
  const overKnots = knots.flatMap(([at]) => [-0.012, 0, 0.012].map(offset => (at - 0.5) * length + offset))
  return [...new Set([...even, ...overKnots])].toSorted((a, b) => a - b)
}
/**
 * A branch along x of `length`, thicker at one end, bowing gently and wandering, lumpy and swelling over its knots, the stubs of cut side branches pointing out of it, its ends sawn off square: `rings` rings along it at most, `pieces` round.
 */
function branch(length: number, radius: number, seed: number, rings: number, pieces: number) {
  const along = ringsAlong(length, rings, finestRing * around / pieces)
  const u = new Vector3(0, 1, 0)
  const v = new Vector3(0, 0, 1)
  const parts = limb(along.map(x => ({
    along: x + length / 2,
    center: branchCenter(x, length, radius, seed),
    radius: angle => branchRadius(x, angle, length, radius, seed),
    u,
    v,
  })), pieces, seed)
  for (const [index, [at, toward, size]] of stubs.entries()) {
    const x = (at - 0.5) * length
    const angle = toward * Math.PI / 2
    // Out of the branch, leaning a little along it, from deep inside it to where it was cut off.
    const direction = new Vector3((scatter(seed + index) - 0.5) * 0.8, Math.cos(angle), Math.sin(angle))
    direction.normalize()
    const across = new Vector3(1, 0, 0)
    across.cross(direction).normalize()
    const up = direction.clone().cross(across).normalize()
    const base = branchCenter(x, length, radius, seed)
    const stubRadius = radius * 0.42
    const reach = branchRadius(x, angle, length, radius, seed) + radius * size
    const stubRings = [0.45, 0.8, 1].map(share => share * reach)
    parts.push(...limb(stubRings.map((distance, ring) => ({
      along: distance,
      center: base.clone().addScaledVector(direction, distance),
      radius: () => stubRadius * (1.15 - 0.25 * ring / (stubRings.length - 1)),
      u: across,
      v: up,
    })), Math.max(6, pieces * 2 / 3), seed + index * 7, 'start'))
  }
  return parts
}
/** How many triangles the stubs, the caps and the knots’ extra rings of a branch take, made with `pieces` round. */
function branchExtras(pieces: number) {
  const stubPieces = Math.max(6, pieces * 2 / 3)
  return 2 * pieces + stubs.length * stubPieces * (2 * 2 + 1) + knots.length * 3 * pieces * 2
}

/** One of the Forge’s: an Adirondack frame of rough branches crossing at the corners, nailed over a panel of birch bark. */
export default class TwigFrame extends PortraitFrame {
  override readonly description = 'An Adirondack camp frame for the Lodge: rough, crooked branches still in their furrowed, lichen-spotted bark, knotted and stubbed where side branches were lopped off, crossing at the corners and running on past them to sawn-off ends, nailed over a panel of paper birch bark banded with dark lenticels and peeling here and there.'
  override readonly front = -0.068 + branches.radius * branches.stile * (branches.lift + 2.4)
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = 0.12
  override readonly tint = hsl.integer(68, 23, 40)
  override readonly title = 'Adirondack twig'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const {inner, radius, stile, lift} = branches
    const pieces = around * frameDetail(budget)
    const moulding = sweepProfile(profile, halfWidth, halfHeight)
    const lengths = [width, width, height, height].map(side => side + (inner + overhang) * 2)
    // The rings the triangles left allow, shared out by length.
    const left = budget - moulding.values().reduce((sum, part) => sum + triangles(part), 0) - 4 * branchExtras(pieces)
    const perMeter = left / (2 * pieces) / lengths.reduce((sum, length) => sum + length, 0)
    const [top, bottom, right, leftSide] = lengths.map((length, index) => branch(length, radius * (index < 2 ? 1 : stile), [1, 2.6, 4.1, 5.7][index], Math.floor(length * perMeter), pieces))
    // The rails lie on the panel; the stiles cross over them in front.
    return assembleFrame([
      ...moulding,
      ...top.map(part => [bark, place(part, [{position: [0, halfHeight + inner, -0.068 + radius]}])] as const),
      ...bottom.map(part => [bark, place(part, [{
        position: [0, -halfHeight - inner, -0.068 + radius],
        angle: Math.PI,
      }])] as const),
      ...right.map(part => [bark, place(part, [{
        position: [halfWidth + inner, 0, -0.068 + radius * lift],
        angle: -Math.PI / 2,
      }])] as const),
      ...leftSide.map(part => [bark, place(part, [{
        position: [-halfWidth - inner, 0, -0.068 + radius * lift],
        angle: Math.PI / 2,
      }])] as const),
    ])
  }

  protected override createMaterials() {
    return [new BirchMaterial, new BarkMaterial]
  }
}
/**
 * Rough bark for the branches: furrowed along each branch, gray-brown over a reddish inner bark showing in the furrows, with lichen in patches. Its coordinates are the branch’s own, round it and along it. Where a branch or a stub was sawn off, its end grain shows: pale sapwood ringed with growth rings round a dark pith, checked by a crack or two and rimmed by the bark.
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
    // The end grain’s uv run from its middle to the bark as shares of its radius.
    const isEnd = surface.member.sub(ornamentMember + kinds.endGrain).abs().lessThan(0.5)
    const fromPith = vec2(surface.along, surface.across).length()
    const growth = fromPith.mul(9).add(mx_noise_float(vec3(surface.along.mul(4), surface.across.mul(4), 2.7)).mul(0.6)).fract().smoothstep(0.75, 0.95)
    const check = smoothstep(0.035, 0, mx_noise_float(vec3(surface.along.mul(2), surface.across.mul(2), p.x.add(p.y).mul(40))).abs()).mul(fromPith.smoothstep(0.15, 0.4))
    const sapwood = mix(color(hsl.integer(78, 38, 74)), color(hsl.integer(70, 42, 58)), growth.mul(0.6).add(fromPith.smoothstep(0.1, 0).mul(0.6)))
    const endGrain = mix(mix(sapwood, color(hsl.integer(52, 30, 22)), check.mul(0.8)), barkColor, fromPith.smoothstep(0.84, 0.9))
    this.colorNode = select(isEnd, endGrain, barkColor)
    this.roughnessNode = select(isEnd, float(0.8), float(0.92).sub(lichen.mul(0.1)))
    this.normalNode = heightNormal(select(isEnd, growth.mul(-0.0002).sub(check.mul(0.0005)), furrows.mul(-0.0012).add(flakes.mul(0.0004))).mul(visibleDetail(footprint, 0.004).mul(0.7).add(0.3)))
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
