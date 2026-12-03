import type {GiltRelief} from '../lib/materials/GiltMaterial.ts'
import type {PlanePoint} from '../lib/ornaments.ts'
import type {BufferGeometry} from 'three/webgpu'

import hsl from 'okhsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {array, color, float, max, mix, mx_noise_float, normalView, positionViewDirection, select, smoothstep, time, uv, vec3} from 'three/tsl'
import {DoubleSide, Matrix4, MeshPhysicalNodeMaterial, Quaternion, Vector3} from 'three/webgpu'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'
import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, sweepProfile, unburied} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {fittedPeriod, frameSurface} from '../lib/materials/frameAttributes.ts'
import FramePaintMaterial from '../lib/materials/FramePaintMaterial.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {dome, sheet, triangles, tube} from '../lib/ornaments.ts'

const imageDepth = -0.058
const gilt = 0
const lacquer = 1
const fir = 2
const holly = 3
const berry = 4
const bulb = 5
const ribbon = 6
/** how far in front of the frame’s middle the lacquered field lies, which the garland rests on */
const field = -0.05
/** a gilt round at the sight edge, a broad field of red lacquer the garland lies on, and a gilt round over the outer edge, both cut into beads */
const profile = FrameProfile.from([-0.005, imageDepth], gilt)
  .line(-0.005, -0.051)
  .arc(0.011, -0.051, 0.42, {steps: 6})
  .line(0.011, field, {material: lacquer})
  .line(0.097, field)
  .line(0.097, -0.051, {material: gilt})
  .arc(0.113, -0.066, 0.42, {steps: 6})
  .line(0.113, frameBack)
  .line(-0.005, frameBack)
/** the rope of fir the needles grow out of: how far out past the opening its middle runs, how thick it is, how far round the corners it curves, and how far apart the points along it lie at most, and how many there are at most */
const rope = {
  out: 0.054,
  radius: 0.007,
  corner: 0.03,
  spacing: 0.12,
  limit: 160,
} as const
/** how far in front of the frame’s middle the rope’s axis runs, sunk into the field so only a low ridge of it shows between the fronds */
const ropeAxis = field - rope.radius * 0.2
/**
 * The fronds of fir the garland is bound from, each a spray of needles on a stem springing from the rope, which the shader cuts out of a gently arched card: how many spring from each meter of the rope at most, how long they are, how wide their spray of needles and how far they turn out from along the rope to either side at most, in radians.
 */
const fronds = {
  perMeter: 340,
  shortest: 0.034,
  longest: 0.054,
  width: 0.036,
  spread: 1.05,
  /** how far a frond arches back toward the lacquer along its length */
  droop: 0.006,
  /** how many pieces along each frond */
  columns: 2,
  /** how much larger the fronds grow at most where the budget spreads them thinner than {@link perMeter}, round a large work, so they still cover the band */
  growth: 1.5,
} as const
/** how far out past the opening the fronds reach at the least and most: no further in than the gilt round at the sight edge, no further out than the gilt round over the outer edge */
const frondBounds = {
  inner: 0.012,
  outer: 0.112,
} as const
/** the fairy lights on the garland: how far apart they hang at least and how many there are at most, the radius and length of each bulb, and the colors they take in turn */
const bulbs = {
  spacing: 0.09,
  limit: 40,
  radius: 0.0068,
  length: 0.014,
  colors: [christmasColors.warm, christmasColors.red, christmasColors.warm, christmasColors.green, christmasColors.amber, christmasColors.warm, christmasColors.blue],
} as const
/** the holly at each corner: how long its leaves are, how wide, how many pieces along and across each, and its berries’ radius */
const hollyLeaf = {
  length: 0.066,
  width: 0.022,
  columns: 12,
  /** how far in front of the frame’s middle the leaves are tucked into the garland */
  z: -0.012,
  berry: 0.0085,
} as const
/** the satin bow on top: how far its loops reach out to either side and how deep they are, folded, front to back, how wide the ribbon is, how long its tails hang, how far in front of the frame’s middle its knot sits, and how many pieces round each loop */
const bow = {
  loop: 0.078,
  rise: 0.018,
  width: 0.032,
  tail: 0.05,
  z: -0.008,
  columns: 18,
} as const
/** deterministic pseudo-random fractions */
const hash = (index: number, seed: number) => {
  const value = Math.sin(index * 127.1 + seed * 311.7) * 43_758.5453
  return value - Math.floor(value)
}
/** a point along the rope: where it is, which way it runs, and which way is out, away from the opening, both in the frame’s plane */
type RopePoint = {
  out: readonly [number, number]
  position: PlanePoint
  tangent: readonly [number, number]
}
/** The rope’s path round an opening of `halfWidth` × `halfHeight`, clockwise from the middle of the top left corner’s curve back to it, with points along the members no further apart than {@link rope} allows, and what each lies along it, in meters. */
function ropePath(halfWidth: number, halfHeight: number) {
  const [a, b] = [halfWidth + rope.out - rope.corner, halfHeight + rope.out - rope.corner]
  const centers = [[-a, b], [a, b], [a, -b], [-a, -b]] as const
  const memberLengths = [a * 2, b * 2, a * 2, b * 2]
  const perimeter = memberLengths.reduce((sum, length) => sum + length, 0)
  const pieces = memberLengths.map(length => Math.max(1, Math.ceil(length / Math.max(rope.spacing, perimeter / (rope.limit - 24)))))
  const points: Array<PlanePoint> = []
  for (const [index, [cx, cy]] of centers.entries()) {
    // the corner’s curve from its middle to the next member, then along the member to the next corner, the curve’s second half
    const start = Math.PI * (0.75 - index * 0.5)
    const arc = (from: number, to: number, steps: number) => Array.from({length: steps}, (_, step) => {
      const angle = from + (to - from) * step / steps
      return [cx + Math.cos(angle) * rope.corner, cy + Math.sin(angle) * rope.corner] as const
    })
    points.push(...arc(start, start - Math.PI / 4, 3))
    const [nx, ny] = centers[(index + 1) % 4]
    const [ox, oy] = [Math.cos(start - Math.PI / 4) * rope.corner, Math.sin(start - Math.PI / 4) * rope.corner]
    for (let piece = 0; piece < pieces[index]; piece++) {
      const t = piece / pieces[index]
      points.push([cx + ox + (nx - cx) * t, cy + oy + (ny - cy) * t])
    }
    points.push(...arc(start - Math.PI / 4, start - Math.PI / 2, 3).map(([x, y]) => [x + nx - cx, y + ny - cy] as const))
  }
  points.push(points[0])
  const lengths = [0]
  for (let index = 1; index < points.length; index++) {
    lengths.push(lengths[index - 1] + Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]))
  }
  /** The point `distance` meters along the rope. */
  const at = (distance: number): RopePoint => {
    const wrapped = (distance % lengths.at(-1)! + lengths.at(-1)!) % lengths.at(-1)!
    const index = Math.max(1, lengths.findIndex(length => length >= wrapped))
    const [p, q] = [points[index - 1], points[index]]
    const span = lengths[index] - lengths[index - 1]
    const t = span > 0 ? (wrapped - lengths[index - 1]) / span : 0
    const tangent = [(q[0] - p[0]) / (span || 1), (q[1] - p[1]) / (span || 1)] as const
    return {
      position: [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t],
      tangent,
      // Clockwise, out lies to the left of the way it runs.
      out: [-tangent[1], tangent[0]],
    }
  }
  return {
    points,
    length: lengths.at(-1)!,
    at,
  }
}
/** The vector across the rope at the turn `angle` round it from its front, toward the outside for positive angles. */
const roundRope = ({out}: RopePoint, angle: number) => new Vector3(out[0] * Math.sin(angle), out[1] * Math.sin(angle), Math.cos(angle))
/** The fronds along the rope, `count` of them, each a card springing from near the middle of the band, lying along it and angled out to a side, arched back toward the lacquer and face-on to the viewer, a little twisted. Their `uv` run from 0 at the root to 1 at the tip and from edge to edge. */
function frondCards(path: ReturnType<typeof ropePath>, count: number, halfWidth: number, halfHeight: number) {
  // As many fronds as the rope’s length calls for cover the band; fewer grow larger, as far as they may.
  const scale = Math.min(fronds.growth, Math.sqrt(path.length * fronds.perMeter / Math.max(1, count)))
  const [innerX, innerY] = [halfWidth + frondBounds.inner, halfHeight + frondBounds.inner]
  /** The point kept on the field of lacquer: pushed out past the gilt round at the sight edge across whichever side of the opening it lies nearer, and in from past the outer one. */
  const onField = (x: number, y: number): readonly [number, number] => {
    let [px, py] = [x, y]
    if (Math.abs(px) < innerX && Math.abs(py) < innerY) {
      if (innerX - Math.abs(px) < innerY - Math.abs(py)) {
        px = Math.sign(px || 1) * innerX
      } else {
        py = Math.sign(py || 1) * innerY
      }
    }
    return [Math.sign(px) * Math.min(Math.abs(px), halfWidth + frondBounds.outer), Math.sign(py) * Math.min(Math.abs(py), halfHeight + frondBounds.outer)]
  }
  const axis = new Vector3
  const side = new Vector3
  const face = new Vector3
  const parts = Array.from({length: count}, (_, index) => {
    const distance = (index + hash(index, 1) * 0.9) / count * path.length
    const point = path.at(distance)
    // Each frond springs from near the middle of the band and lies along it, angled out to one side or the other, a little lifted toward the viewer at its root, so the fronds overlap each other like the sprigs a garland is bound from.
    const sideways = (hash(index, 2) * 2 - 1) * fronds.spread
    const offset = (hash(index, 9) - 0.5) * rope.radius * 2
    const lean = hash(index, 3) < 0.8 ? 1 : -1
    axis.set(point.tangent[0] * lean * Math.cos(sideways) + point.out[0] * Math.sin(sideways), point.tangent[1] * lean * Math.cos(sideways) + point.out[1] * Math.sin(sideways), 0.18).normalize()
    const length = (fronds.shortest + (fronds.longest - fronds.shortest) * hash(index, 4)) * scale
    // face-on to the viewer, twisted a little about its length
    side.set(0, 0, 1).cross(axis).normalize()
    face.crossVectors(axis, side)
    const twist = (hash(index, 5) - 0.5) * 0.6
    const turned = side.clone().multiplyScalar(Math.cos(twist)).addScaledVector(face, Math.sin(twist))
    const normal = axis.clone().cross(turned).normalize()
    // the later fronds a hair nearer the viewer, so they lie over the earlier ones instead of fighting them
    const layer = field + 0.004 + hash(index, 10) * 0.005
    const root = new Vector3(point.position[0] + point.out[0] * offset, point.position[1] + point.out[1] * offset, layer)
    const width = fronds.width * (0.8 + hash(index, 6) * 0.4) * scale
    return sheet(fronds.columns, 1, (column, row) => {
      const t = column / fronds.columns
      const spot = root.clone().addScaledVector(axis, t * length).addScaledVector(turned, (row - 0.5) * width).addScaledVector(normal, -fronds.droop * t * t)
      // Sunk back toward the lacquer the further out it reaches, never through it, and never reaching in over the gilt round at the sight edge or out past the outer one.
      const [x, y] = onField(spot.x, spot.y)
      return [x, y, Math.max(field + 0.002, spot.z - t * t * 0.006)]
    }, {
      kind: 1,
      cavity: () => 0,
    })
  })
  return merge(parts)
}
/** The fairy lights along the garland, each a bulb standing out of the needles, round the rope this way and that. Their `uv` hold the index of their color in {@link bulbs}. */
function fairyBulbs(path: ReturnType<typeof ropePath>) {
  const count = Math.min(bulbs.limit, Math.floor(path.length / bulbs.spacing))
  const template = dome(bulbs.radius, bulbs.length, {segments: 10})
  const parts = Array.from({length: count}, (_, index) => index).filter(index => {
    // none under the bow
    const {position: [x, y]} = path.at((index + 0.5) / count * path.length)
    return !(y > 0 && Math.abs(x) < bow.loop * 1.4)
  }).map(index => {
    const point = path.at((index + 0.5) / count * path.length)
    const across = roundRope(point, (index % 2 ? 0.75 : -0.55) + (hash(index, 7) - 0.5) * 0.3)
    const part = template.clone()
    const turn = new Quaternion
    turn.setFromUnitVectors(new Vector3(0, 0, 1), across)
    const base = new Vector3(point.position[0], point.position[1], field + 0.006)
    base.addScaledVector(across, rope.radius)
    const placement = new Matrix4
    placement.compose(base, turn, new Vector3(1, 1, 1))
    part.applyMatrix4(placement)
    const shade = part.getAttribute('uv')
    for (let vertex = 0; vertex < shade.count; vertex++) {
      shade.setXY(vertex, index % bulbs.colors.length, 0)
    }
    return part
  })
  template.dispose()
  return merge(parts)
}
/** Merges the parts into one, disposing of them. */
function merge(parts: ReadonlyArray<BufferGeometry>) {
  const merged = mergeGeometries([...parts])
  for (const part of parts) {
    part.dispose()
  }
  return merged
}
/** A holly leaf along +x from its stalk at the origin, its edge drawn out into spines, its blade folded up along the midrib and arched, `columns` pieces along it. */
function hollyBlade(seed: number) {
  const {columns, length, width} = hollyLeaf
  return sheet(columns, 2, (column, row) => {
    const t = column / columns
    // Spines stand out where the edge peaks, five along each side.
    const spine = Math.abs(Math.sin(t * Math.PI * 5 + seed)) ** 3
    const half = width / 2 * Math.sin(Math.PI * t) ** 0.65 * (0.75 + spine * 0.45)
    const across = (row - 1) * half
    // Folded up along the midrib, the spines curling up and down in turn, the whole leaf arching up from its stalk.
    const fold = Math.abs(across) * 0.5
    const curl = row === 1 ? 0 : spine * 0.004 * (column % 2 ? 1 : -1)
    const arch = Math.sin(Math.PI * t) * 0.008
    return [t * length, across, arch - fold + curl]
  }, {
    kind: 0,
    cavity: (_, row) => (row === 1 ? 0.4 : -0.3),
  })
}
/** The holly at a corner of the rope, three leaves fanning out of the garland and a cluster of berries on them, facing out along the corner’s diagonal. */
function hollySprig(corner: readonly [number, number], outward: number, index: number) {
  const leaves = [-0.95, 0.05, 1.05].map((spread, leaf) => {
    const blade = hollyBlade(index * 3 + leaf)
    const angle = outward + spread
    // tipped down toward the garland at its tip
    blade.rotateY(0.22)
    blade.rotateZ(angle)
    blade.translate(corner[0], corner[1], hollyLeaf.z)
    return blade
  })
  const berries = [[0, 0], [0.011, 0.005], [0.004, -0.011]].map(([dx, dy]) => {
    const part = dome(hollyLeaf.berry, hollyLeaf.berry * 1.2, {
      segments: 7,
      rings: 2,
      kind: 1,
    })
    const [cosine, sine] = [Math.cos(outward + Math.PI), Math.sin(outward + Math.PI)]
    part.translate(corner[0] + dx * cosine - dy * sine, corner[1] + dx * sine + dy * cosine, hollyLeaf.z + 0.003)
    return part
  })
  return {
    leaves: merge(leaves),
    berries: merge(berries),
  }
}
/** The satin bow tied on top of the garland at `center`: two loops, each the ribbon folded back on itself, standing out to one side and tilting up, two tails hanging down and out with their ends cut in a V, and the knot between them. */
function satinBow(center: readonly [number, number]) {
  const {columns, loop, rise, tail, width, z} = bow
  // Each loop is the ribbon folded back on itself: out from the knot in front and back behind, its width standing up across the loop, opening a little in the middle, the whole loop tilted up and its front leaning down a touch so the inside of the fold shows.
  const loops = [-1, 1].map(side => sheet(columns, 1, (column, row) => {
    const turn = column / columns * Math.PI * 2
    const out = loop / 2 * (1 - Math.cos(turn))
    // in front of the knot on the way out, behind it on the way back, the loop rounder toward its far end
    const fold = Math.sin(turn) * rise / 2 * Math.sin(Math.PI * Math.min(1, out / loop)) ** 0.5
    const pinch = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, out / loop * 1.1)) ** 0.6
    const across = (row - 0.5) * width * pinch
    return [center[0] + side * out, center[1] + out * 0.32 + across - fold * 0.35, z + 0.008 + fold]
  }, {
    kind: 0,
    wrap: true,
    cavity: () => 0,
  }))
  const tails = [-1, 1].map(side => sheet(6, 1, (column, row) => {
    const t = column / 6
    // cut in a V at its end, the middle of the ribbon shorter than its edges
    const cut = column === 6 ? (row === 0 ? 0 : -0.25) * 0.02 : 0
    const along = t * tail + cut
    const across = (row - 0.5) * width * 0.85
    const [dx, dy] = [side * 0.74, -0.67]
    // a twist down the tail, as satin falls
    const wave = Math.sin(t * Math.PI * 1.5) * 0.004
    return [center[0] + dx * along - dy * across * side, center[1] + dy * along + dx * across * side, z - 0.002 - t * 0.008 + wave]
  }, {
    kind: 1,
    cavity: () => 0,
  }))
  const knot = sheet(8, 4, (column, row) => {
    // a band of ribbon wrapped round the middle, a squashed ring seen from the front
    const angle = column / 8 * Math.PI * 2
    const t = row / 4 - 0.5
    return [center[0] + Math.cos(angle) * 0.011 * (1 - Math.abs(t) * 0.3), center[1] + t * 0.024, z + 0.006 + Math.sin(angle) * 0.007]
  }, {
    kind: 2,
    wrap: true,
    cavity: () => -0.2,
  })
  return merge([...loops, ...tails, knot])
}
/** the beads cut into both gilt rounds, as carving in the gilding’s shading: how far apart they lie along the members, fitted to meet in the miters, and how high they stand */
const beading: GiltRelief = {
  depth: 0.0008,
  height: surface => {
    const period = fittedPeriod(surface.openingHalf, 0.0075, 0.006, true)
    const bead = surface.along.div(period).fract().sub(0.5).abs().mul(2)
    // only on the rounds, not on the flat back or the lacquer’s edge
    const onRound = surface.reach.lessThan(0.012).or(surface.reach.greaterThan(0.096).and(surface.reach.lessThan(0.1125))).and(surface.isOrnament.lessThan(0.5)).and(surface.position.z.greaterThan(-0.07))
    return select(onRound, float(1).sub(bead.mul(bead)).sqrt().mul(0.0008), float(0.0008))
  },
}
/** The Christmas Orb’s: a moulding of red lacquer between beaded gilt rounds, wound with a garland of fir fronds strung with fairy lights, holly and berries tucked into it at the corners and a gold satin bow tied on top. */
export default class GarlandFrame extends PortraitFrame {
  override readonly description = 'Dressed for Christmas: a field of deep red lacquer between beaded gilt rounds, wound all round with a garland of fir fronds, their needles frosted at their tips and strung with glowing fairy lights in warm white, red, green and blue. Sprigs of glossy holly with clusters of red berries are tucked into it at the corners, and a gold satin bow is tied on top.'
  /** the far ends of the bow’s loops, tilted toward the viewer, the nearest the frame reaches */
  override readonly front = bow.z + 0.008 + bow.rise / 2
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  /** a little past the gilt bead round the outer edge, which the outermost needles brush over */
  override readonly reach = 0.12
  override readonly tint = hsl.integer(140, 60, 30)
  override readonly title = 'Christmas garland'

  /** The frame round a work of `width` × `height` meters, the same within every graphics mode’s `budget`: its fronds fill the fast and heavy budget, and a larger one adds or moves none. */
  override createGeometry(width: number, height: number, _budget?: number) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const path = ropePath(halfWidth, halfHeight)
    const moulding = sweepProfile(profile, halfWidth, halfHeight)
    // The rope’s sides end sunk in the lacquer, which buries them: left out before the fronds count what is left.
    const ropeTube = unburied(tube(path.points, () => rope.radius, () => ropeAxis, {
      sides: 4,
      foot: () => field - 0.001,
      kind: 0,
    }), moulding.values())
    const lights = fairyBulbs(path)
    const [a, b] = [halfWidth + rope.out - rope.corner * 0.3, halfHeight + rope.out - rope.corner * 0.3]
    const sprigs = ([[-a, b], [a, b], [a, -b], [-a, -b]] as const).map(([x, y], index) => hollySprig([x, y], Math.atan2(y, x), index))
    const knot = satinBow([0, halfHeight + rope.out + 0.004])
    // The fronds take whatever the budget leaves, the same in every graphics mode, so no mode adds or moves one.
    const others = [...moulding.values(), ropeTube, lights, knot, ...sprigs.flatMap(({berries, leaves}) => [berries, leaves])].reduce((sum, part) => sum + triangles(part), 0)
    const count = Math.min(Math.round(path.length * fronds.perMeter), Math.floor((frameTriangleBudget - others) / (fronds.columns * 2)))
    return assembleFrame([
      ...moulding,
      [fir, ropeTube],
      [fir, frondCards(path, count, halfWidth, halfHeight)],
      ...sprigs.flatMap(({berries, leaves}) => [[holly, leaves], [berry, berries]] as const),
      [bulb, lights],
      [ribbon, knot],
    ])
  }

  protected override createMaterials() {
    return [
      new GiltMaterial({
        burnishedReflections: true,
        grime: 0.3,
        relief: beading,
      }),
      new FramePaintMaterial({
        color: hsl.integer(24, 88, 30),
        clearcoat: 0.5,
        roughness: 0.42,
        grime: 0.2,
      }),
      new FirNeedleMaterial,
      new HollyMaterial,
      new BerryMaterial,
      new BulbMaterial,
      new SatinMaterial,
    ]
  }
}

/**
 * The fronds of fir and the rope they spring from: each frond cut out of its card as a stem with needles fanning out of it to either side, angled toward its tip, dark green at the stem and fresh toward the needles’ tips, frosted where they face up. Where a pixel spans several needles, they blend into a soft spray instead of breaking up into noise.
 */
class FirNeedleMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.6,
      sheen: 0.4,
      sheenColor: christmasColors.firLight,
      side: DoubleSide,
      alphaTest: 0.5,
    })
    this.alphaToCoverage = true
    const surface = frameSurface()
    const isFrond = surface.member.greaterThan(4.5)
    // along the frond from its root and across it from its stem, -1 to 1
    const along = uv().x
    const across = uv().y.mul(2).sub(1)
    // the spray narrows to a point at the tip and springs from the stem near the root
    const outline = float(1).sub(along.pow(1.6)).mul(smoothstep(0, 0.12, along).mul(0.7).add(0.3))
    // needles fan out of the stem toward the tip, about 14 to a side
    const slant = across.abs().mul(0.55)
    const rows = along.sub(slant).mul(14)
    const width = rows.fwidth().max(1e-4)
    const needle = smoothstep(float(0.5), float(0.5).sub(width.mul(1.2).max(0.12)), rows.fract().sub(0.5).abs())
    // Once a pixel spans the needles, they blend into their share of the spray.
    const resolved = smoothstep(0.7, 0.25, width)
    const needles = mix(float(0.55), needle, resolved)
    const stem = smoothstep(0.1, 0.04, across.abs())
    const inside = smoothstep(0, across.fwidth().mul(1.5).max(0.02), outline.sub(across.abs()))
    const coverage = needles.max(stem).mul(inside)
    this.opacityNode = select(isFrond, coverage, float(1))
    const tip = across.abs().div(outline.max(0.05)).clamp()
    const tone = mx_noise_float(surface.position.mul(60)).mul(0.5).add(0.5)
    const green = mix(color(christmasColors.fir).mul(0.4), mix(color(christmasColors.fir), color(christmasColors.firLight), tone.mul(0.7)), select(isFrond, tip.mul(0.7).add(along.mul(0.3)), float(0)))
    // Frost on the needles’ tips where they face up.
    const frost = select(isFrond, tip.smoothstep(0.6, 1).mul(normalView.y.abs().smoothstep(0.1, 0.7)).mul(tone.smoothstep(0.4, 0.7)).mul(0.65), float(0))
    this.colorNode = mix(green, color(christmasColors.snow), frost)
    this.roughnessNode = select(isFrond, mix(float(0.55), float(0.8), frost), float(0.95))
  }
}
/** Holly leaves: glossy, dark green, paler along the midrib and toward the edge, as if waxed. */
class HollyMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.38,
      clearcoat: 0.6,
      clearcoatRoughness: 0.22,
    })
    // `sheet` maps the leaf from its stalk to its tip along u and from edge to edge across v.
    const fromRib = uv().y.sub(0.5).abs().mul(2)
    const rib = smoothstep(0.08, 0.02, fromRib)
    const veins = mx_noise_float(vec3(uv().x.mul(18), fromRib.mul(5), 1.3)).abs().smoothstep(0, 0.12).oneMinus().mul(0.25)
    this.colorNode = mix(mix(color(hsl.integer(150, 75, 18)), color(hsl.integer(135, 55, 30)), fromRib.mul(0.4).add(veins)), color(hsl.integer(95, 50, 60)), rib.mul(0.7))
    this.normalNode = heightNormal(rib.mul(-0.0002).add(veins.mul(0.00006)))
  }
}
/** Holly berries: glossy red, like lacquered glass. */
class BerryMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      color: christmasColors.red,
      roughness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    })
  }
}
/** The fairy lights’ bulbs: tinted glass glowing in their own color, each twinkling at its own pace. */
class BulbMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.15,
      clearcoat: 1,
    })
    const tints = array(bulbs.colors.map(tint => color(tint)))
    const index = uv().x
    const tint = tints.element(index.toInt())
    const surface = frameSurface()
    // Each bulb twinkles at its own pace, by where it hangs.
    const seed = mx_noise_float(surface.position.mul(23)).mul(0.5).add(0.5)
    const twinkle = time.mul(seed.mul(1.4).add(0.8)).add(seed.mul(40)).sin().mul(0.25).add(0.75)
    // brightest through the middle of the glass, where the filament shows
    const facing = normalView.dot(positionViewDirection).clamp(0, 1)
    this.colorNode = tint.mul(0.6)
    this.emissiveNode = tint.mul(facing.mul(0.6).add(0.4)).mul(twinkle).mul(6)
  }
}
/** Gold satin ribbon: a warm sheen that runs along it as it turns, deeper gold in its folds, shot through with metal thread. */
class SatinMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.3,
      metalness: 0.55,
      envMap: frameStudio,
      sheen: 1,
      sheenRoughness: 0.3,
      sheenColor: christmasColors.warm,
      side: DoubleSide,
    })
    const surface = frameSurface()
    const p = surface.position
    const footprint = max(p.x.fwidth(), p.y.fwidth()).max(p.z.fwidth())
    // the fine weave of the satin, faded to its average once a pixel spans it
    const weave = mx_noise_float(vec3(surface.along.mul(900), surface.across.mul(120), 2.2)).mul(visibleDetail(footprint, 0.001))
    this.colorNode = mix(color(christmasColors.goldDeep), color(christmasColors.gold), normalView.z.abs().smoothstep(0.1, 0.9).mul(0.7).add(0.3))
    this.normalNode = heightNormal(weave.mul(0.00001))
  }
}
