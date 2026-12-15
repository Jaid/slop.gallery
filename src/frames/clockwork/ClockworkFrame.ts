import type {Metal} from '../lib/materials/FrameMetalMaterial.ts'
import type {Gear} from './gears.ts'
import type {BufferGeometry, Node} from 'three/webgpu'

import hsl from 'okhsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {array, atan, attribute, color, float, Fn, mix, normalGeometry, normalLocal, positionLocal, select, smoothstep, time, uv, vec2, vec3} from 'three/tsl'
import {Matrix4, MeshPhysicalNodeMaterial, Path, Vector2} from 'three/webgpu'

import {visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {frameShapeAttribute, joinFrame, ornament, ornamentMember, sweepProfile, unburied} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {footprintOf} from '../lib/materials/carving.ts'
import FrameMetalMaterial from '../lib/materials/FrameMetalMaterial.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {triangles, turned} from '../lib/ornaments.ts'
import {discWheel, gearWheel, meshing, pitchRadius, plate, spiralStrip, tipRadius} from './gears.ts'

type Float = Node<'float'>
type Spot = readonly [number, number]

const imageDepth = -0.054
const bezel = 0
const plateMaterial = 1
const wheels = 2
const trainWheels = 3
const bridges = 4
const jewels = 5
const blued = 6
/** the plate the movement is built on, sunk between the two bezels */
const plateZ = -0.058
/** the middle of the channel the movement runs in, out past the opening */
const middle = 0.057
/** a polished gold bezel at the sight edge, the frosted plate sunk deep between, and a polished gold bezel at the outer edge */
const profile = FrameProfile.from([-0.004, imageDepth], bezel)
  .line(-0.004, -0.041)
  .arc(0.009, -0.038, 0.32, {steps: 8})
  .line(0.011, -0.042)
  .line(0.011, plateZ)
  .line(0.103, plateZ, {material: plateMaterial})
  .line(0.103, -0.042, {material: bezel})
  .arc(0.116, -0.038, 0.32, {steps: 8})
  .line(0.118, -0.046)
  .line(0.118, frameBack)
  .line(-0.004, frameBack)
/** the heights the parts of the movement stand at over the plate: the wheels, the escapement and the barrel’s ratchet over them, and the bridges over those */
const levels = [plateZ + 0.0035, plateZ + 0.0075, plateZ + 0.0112] as const
const thickness = 0.0022
const module = 0.0031
/** the great wheel over every miter, which drives a train along either member */
const great: Gear = {
  teeth: 26,
  module,
  spokes: 4,
}
/** the wheels of the trains, a spoked wheel and a pinion taking turns all along the members */
const trainWheel: Gear = {
  teeth: 16,
  module,
  spokes: 4,
}
const trainPinion: Gear = {
  teeth: 8,
  module,
}
const escapeWheel: Gear = {
  teeth: 15,
  module: 0.0016,
  spokes: 3,
  tooth: 'club',
}
const barrel: Gear = {
  teeth: 36,
  module: 0.0023,
}
const ratchet: Gear = {
  teeth: 18,
  module: 0.0018,
  tooth: 'ratchet',
}
/** the escapement in the middle of the top member: the balance’s radius and rim and where it, its pallet fork and its escape wheel stand from the member’s middle */
const balance = {
  radius: 0.0195,
  rim: 0.0026,
  x: 0.022,
  pallet: -0.005,
  escape: -0.027,
}
/** how many sides the cheap wheels of the trains have */
const discSides = 14
/** what a bridge costs at most, with its screws and its ruby, which the trains leave room for */
const bridgeCost = 160
/**
 * How every moving part turns, by its kind among the ornaments: the trains advance a beat at a time as the escapement lets them, the barrel creeps on, the balance swings to and fro and the pallet fork rocks with it.
 * `rate` is in radians per beat for a train, radians per second for the barrel and the swing’s amplitude in radians for the balance and the fork.
 */
const motions = {
  great: {
    kind: 1,
    mode: 0,
    rate: 0.045,
  },
  wheel: {
    kind: 2,
    mode: 0,
    rate: -0.045 * great.teeth / trainWheel.teeth,
  },
  pinion: {
    kind: 3,
    mode: 0,
    rate: 0.045 * great.teeth / trainPinion.teeth,
  },
  escape: {
    kind: 4,
    mode: 0,
    rate: Math.PI / escapeWheel.teeth,
  },
  balance: {
    kind: 5,
    mode: 2,
    rate: 1.4,
  },
  pallet: {
    kind: 6,
    mode: 3,
    rate: 0.14,
  },
  barrel: {
    kind: 7,
    mode: 1,
    rate: -0.02,
  },
} as const
/** the kinds of the parts that stand still */
const still = {
  jewel: 8,
  screw: 9,
  hairspring: 10,
  cock: 11,
  ratchet: 12,
  bridge: 13,
} as const
/** beats a second, a swing of the balance each */
const beats = 3
/** frosted ruthenium for the plate, a dark anthracite that the gilt wheels stand out on, matte but for its stripes */
const ruthenium: Metal = {
  bright: hsl.integer(255, 4, 26),
  dull: hsl.integer(255, 4, 15),
  roughness: 0.55,
}
/** the gilt brass of the wheels */
const giltBrass: Metal = {
  bright: hsl.integer(84, 74, 82),
  dull: hsl.integer(78, 66, 58),
  roughness: 0.16,
}
/** polished rhodium bridges */
const rhodium: Metal = {
  bright: hsl.integer(240, 3, 90),
  dull: hsl.integer(240, 3, 72),
  roughness: 0.16,
}
/** screws and the hairspring, blued in the flame */
const bluedSteel: Metal = {
  bright: hsl.integer(262, 75, 46),
  dull: hsl.integer(266, 70, 24),
  roughness: 0.18,
}

/** a part placed in the frame: where its middle lies in the frame’s plane, how far it is turned and how high it stands */
type Seat = {
  angle: number
  x: number
  y: number
  z: number
}
/** a train along a member: where it starts, the great wheel’s turn it is driven by, which way it runs and how far it may run before the middle’s piece needs the room */
type Train = {
  direction: Spot
  greatAngle: number
  room: number
  start: Spot
}
/** A copy of the part moved into place; a moving one also tells every one of its points where its arbor stands, which the shader turns it round, in the `frameShape` of an ornament, whose y and w are free. */
function seat(part: BufferGeometry, {angle, x, y, z}: Seat, arbor = true) {
  const copy = part.clone()
  const matrix = new Matrix4
  matrix.makeRotationZ(angle).setPosition(x, y, z)
  copy.applyMatrix4(matrix)
  if (arbor) {
    const shape = copy.getAttribute(frameShapeAttribute)
    for (let index = 0; index < shape.count; index++) {
      shape.setY(index, x)
      shape.setW(index, y)
    }
  }
  return copy
}
/** The turn of a gear meshing with `driver`, which is turned `driverAngle` round its middle at `from`, its own middle at `to`, so a gap of its teeth takes the driver’s tooth where they meet. */
function meshed(driver: Gear, driverAngle: number, from: Spot, gear: Gear, to: Spot) {
  const toward = Math.atan2(to[1] - from[1], to[0] - from[0])
  const driverPitch = Math.PI * 2 / driver.teeth
  const ownPitch = Math.PI * 2 / gear.teeth
  // How far, in teeth, the driver’s tooth nearest the line of centers lies from it; the gear’s own must lie half a tooth off.
  const phase = (toward - driverAngle) / driverPitch
  return toward + Math.PI - ownPitch * (0.5 - phase)
}
function merge(parts: ReadonlyArray<BufferGeometry>) {
  if (parts.length === 0) {
    return
  }
  const merged = mergeGeometries([...parts])
  for (const part of parts) {
    part.dispose()
  }
  return merged
}
/** Points round a circle of `radius`, counterclockwise. */
function circlePoints(radius: number, count: number) {
  return Array.from({length: count}, (_, index) => {
    const angle = index / count * Math.PI * 2
    return new Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius)
  })
}
/** A window between the balance’s three spokes, from its hub out to its rim, round the angle `center`. */
function spokeWindow(rim: number, hub: number, center: number, steps: number) {
  const half = Math.PI / 3 - 0.0014 / ((rim + hub) / 2)
  const arc = (radius: number, from: number, to: number) => Array.from({length: steps + 1}, (_, index) => {
    const angle = from + (to - from) * index / steps
    return new Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius)
  })
  return new Path([...arc(rim, center - half, center + half), ...arc(hub, center + half, center - half)])
}
/** A bridge `length` long and `width` wide along x round the origin, its ends rounded and its waist drawn in a little, counterclockwise. */
function bridgeOutline(length: number, width: number) {
  const steps = 8
  const half = length / 2
  const radius = width / 2
  const points: Array<Vector2> = []
  for (const end of [1, -1]) {
    const center = end * (half - radius)
    for (let step = 0; step <= steps; step++) {
      const angle = -Math.PI / 2 + step / steps * Math.PI + (end < 0 ? Math.PI : 0)
      points.push(new Vector2(center + Math.cos(angle) * radius, Math.sin(angle) * radius))
    }
    points.push(new Vector2(end * (half - radius) * 0.4, end * radius * 0.8), new Vector2(-end * (half - radius) * 0.4, end * radius * 0.8))
  }
  return points
}
/** The wheels of a train in turn, as many as `count`, each meshing the one before, starting with a spoked wheel on the great wheel: where each stands, how it is turned and which gear it is. */
function trainOf({direction, greatAngle, start}: Train, count: number) {
  const placed: Array<{
    angle: number
    gear: Gear
    spot: Spot
  }> = []
  let driver = {
    gear: great,
    spot: start,
    angle: greatAngle,
  }
  for (let index = 0; index < count; index++) {
    const gear = index % 2 === 0 ? trainWheel : trainPinion
    const distance = meshing(driver.gear, gear)
    const spot = [driver.spot[0] + direction[0] * distance, driver.spot[1] + direction[1] * distance] as const
    const angle = meshed(driver.gear, driver.angle, driver.spot, gear, spot)
    placed.push({
      spot,
      angle,
      gear,
    })
    driver = {
      gear,
      spot,
      angle,
    }
  }
  return placed
}
/** How many wheels a train fits into `room` meters from the great wheel’s middle, its last wheel’s teeth reaching no further. */
function trainFits(room: number) {
  let reach = 0
  let previous = great
  for (let count = 0; ; count++) {
    const gear = count % 2 === 0 ? trainWheel : trainPinion
    const next = reach + meshing(previous, gear)
    if (next + tipRadius(gear) > room) {
      return count
    }
    reach = next
    previous = gear
  }
}
/** The parts every movement has, whatever the size of its work: the great wheels on the corners, the escapement and the barrel, with their jewels and screws, laid out round an opening of `halfWidth` × `halfHeight`. */
function movementParts(halfWidth: number, halfHeight: number, detail: number) {
  const moving: Array<BufferGeometry> = []
  const fixed: Record<'blued' | 'bridges' | 'case' | 'jewels', Array<BufferGeometry>> = {
    blued: [],
    bridges: [],
    case: [],
    jewels: [],
  }
  const jewel = turned([[0.0032, 0], [0.0032, 0.0008], [0.0019, 0.0011], [0, 0.0018]], 8 * detail, {kind: still.jewel})
  const screw = turned([[0.0022, 0], [0.0022, 0.0005], [0, 0.0012]], 8 * detail, {kind: still.screw})
  const jewelAt = (x: number, y: number, z: number) => fixed.jewels.push(seat(jewel, {
    x,
    y,
    z,
    angle: 0,
  }, false))
  const screwAt = (x: number, y: number, z: number, angle = 0) => fixed.blued.push(seat(screw, {
    x,
    y,
    z,
    angle,
  }, false))
  const greatPart = gearWheel(great, thickness, {
    detail,
    kind: motions.great.kind,
  })
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([sx, sy], corner) => {
    const center = [sx * (halfWidth + middle), sy * (halfHeight + middle)] as const
    const greatAngle = corner * 0.37
    moving.push(seat(greatPart, {
      x: center[0],
      y: center[1],
      z: levels[0],
      angle: greatAngle,
    }))
    jewelAt(center[0], center[1], levels[0] + thickness)
    return {
      center,
      greatAngle,
      sx,
      sy,
    }
  })
  greatPart.dispose()
  // The escapement in the middle of the top member: escape wheel, pallet fork and balance, with the balance cock over it.
  const top = halfHeight + middle
  const escapePart = gearWheel(escapeWheel, thickness, {
    detail,
    kind: motions.escape.kind,
  })
  moving.push(seat(escapePart, {
    x: balance.escape,
    y: top,
    z: levels[1],
    angle: 0,
  }))
  escapePart.dispose()
  jewelAt(balance.escape, top, levels[1] + thickness)
  // The pallet fork: two arms reaching round the escape wheel’s teeth, a lever reaching to the balance’s roller.
  const fork = plate([[-0.0078, -0.0094], [-0.0046, -0.0106], [0.0015, -0.003], [0.024, -0.0008], [0.024, 0.0008], [0.0015, 0.003], [-0.0046, 0.0106], [-0.0078, 0.0094], [-0.0036, 0.0042], [-0.002, 0], [-0.0036, -0.0042]].map(([x, y]) => new Vector2(x, y)), thickness * 0.8, {kind: motions.pallet.kind})
  moving.push(seat(fork, {
    x: balance.pallet,
    y: top,
    z: levels[1] + 0.0003,
    angle: 0,
  }))
  fork.dispose()
  const wheel = plate(circlePoints(balance.radius, 28 * detail), thickness * 0.9, {
    holes: [0, 1, 2].map(index => spokeWindow(balance.radius - balance.rim, 0.0026, (index + 0.5) / 3 * Math.PI * 2, 4 * detail)),
    kind: motions.balance.kind,
  })
  moving.push(seat(wheel, {
    x: balance.x,
    y: top,
    z: levels[1] + 0.0004,
    angle: 0,
  }))
  wheel.dispose()
  const hairspring = ornament(spiralStrip(0.0028, 0.0125, 6, 0.0006, 90 * detail), {kind: still.hairspring})
  fixed.blued.push(seat(hairspring, {
    x: balance.x,
    y: top,
    z: levels[2] + 0.0002,
    angle: 0,
  }, false))
  hairspring.dispose()
  // The balance cock: an arm from the outer bezel reaching over the balance to hold its upper jewel.
  const cock = plate([[-0.007, 0.018], [0.007, 0.018], [0.0062, 0.004], [0.0038, -0.001], [0, -0.0035], [-0.0038, -0.001], [-0.0062, 0.004]].map(([x, y]) => new Vector2(x, y)), 0.0016, {kind: still.cock})
  fixed.bridges.push(seat(cock, {
    x: balance.x,
    y: top + 0.0005,
    z: levels[2] + 0.0004,
    angle: 0,
  }, false))
  cock.dispose()
  jewelAt(balance.x, top, levels[2] + 0.002)
  screwAt(balance.x, top + 0.0145, levels[2] + 0.002)
  // The mainspring barrel in the middle of the bottom member, its ratchet wheel over it.
  const bottom = -(halfHeight + middle)
  const barrelPart = gearWheel(barrel, thickness * 1.6, {
    detail,
    kind: motions.barrel.kind,
  })
  moving.push(seat(barrelPart, {
    x: 0,
    y: bottom,
    z: levels[0],
    angle: 0,
  }))
  barrelPart.dispose()
  const ratchetPart = gearWheel(ratchet, thickness, {
    detail,
    kind: still.ratchet,
  })
  fixed.case.push(seat(ratchetPart, {
    x: 0,
    y: bottom,
    z: levels[1] + 0.001,
    angle: 0,
  }, false))
  ratchetPart.dispose()
  screwAt(0, bottom, levels[1] + 0.001 + thickness, 0.6)
  return {
    corners,
    moving,
    fixed,
    jewel,
    screw,
    jewelAt,
    screwAt,
  }
}
let plainCost: number | undefined
/** What the frame’s parts other than its trains and bridges take of its own budget, the same for every size. */
function fixedCost() {
  if (plainCost === undefined) {
    const parts = movementParts(0.5, 0.5, 1)
    const moulding = sweepProfile(profile, 0.5, 0.5)
    plainCost = [...moulding.values(), ...parts.moving, ...Object.values(parts.fixed).flat()].reduce((sum, part) => sum + triangles(part), 0)
    for (const part of [...moulding.values(), ...parts.moving, ...Object.values(parts.fixed).flat(), parts.jewel, parts.screw]) {
      part.dispose()
    }
  }
  return plainCost
}
/**
 * The movement turning, a vertex stage for every moving part: each turns round its own arbor, which its points know, by the motion of its kind.
 */
function movement() {
  const kinds = Object.values(motions).toSorted((a, b) => a.kind - b.kind)
  const table = array([vec2(0, 0), ...kinds.map(({mode, rate}) => vec2(mode, rate))])
  return Fn(() => {
    const shape = attribute<'vec4'>(frameShapeAttribute, 'vec4')
    const kind = shape.x.sub(ornamentMember).round().clamp(0, kinds.length).toInt()
    const motion = table.element(kind)
    const beat = time.mul(beats)
    // The trains jump forward at every beat and rest until the next, as the escapement lets go of a tooth at a time.
    const advanced = beat.floor().add(beat.fract().smoothstep(0, 0.2))
    const swing = time.mul(Math.PI * beats).sin()
    const angle = select(motion.x.equal(0), advanced.mul(motion.y), select(motion.x.equal(1), time.mul(motion.y), select(motion.x.equal(2), swing.mul(motion.y), swing.mul(4).clamp(-1, 1).mul(motion.y)))).toVar('clockworkAngle')
    const turn = (x: Float, y: Float) => vec2(x.mul(angle.cos()).sub(y.mul(angle.sin())), x.mul(angle.sin()).add(y.mul(angle.cos())))
    const pivot = vec2(shape.y, shape.w)
    const offset = positionLocal.xy.sub(pivot)
    normalLocal.assign(vec3(turn(normalLocal.x, normalLocal.y), normalLocal.z))
    return vec3(turn(offset.x, offset.y).add(pivot), positionLocal.z)
  })()
}
/** The cut of a train’s cheap wheel at its own coordinates `local`: how much of it is metal, its teeth round its rim and spokes between windows, and where a ruby sits in a gold chaton on its arbor. */
function wheelCut(local: Node<'vec2'>, gear: Gear, footprint: Float) {
  const rho = local.length()
  const angle = atan(local.y, local.x)
  const pitch = Math.PI * 2 / gear.teeth
  const root = pitchRadius(gear) - gear.module * 1.25
  const tip = tipRadius(gear)
  const phase = angle.div(pitch).add(0.5).fract().sub(0.5).abs()
  // Straight flanks narrowing from the root to the flat tip.
  const flank = mix(float(0.29), float(0.15), rho.sub(root).div(tip - root).clamp(0, 1))
  const edge = footprint.max(0.00005)
  const tooth = smoothstep(0, edge.div(rho.mul(pitch)), flank.sub(phase)).mul(smoothstep(0, edge, float(tip).sub(rho)))
  const body = smoothstep(0, edge, float(root).sub(rho))
  let solid: Float = body.max(tooth)
  if (gear.spokes) {
    const rim = root - Math.max(0.0018, root * 0.14)
    const hub = Math.max(0.0028, root * 0.22)
    const spokeWidth = 0.0016 + root * 0.05
    const spokePitch = Math.PI * 2 / gear.spokes
    const fromSpoke = angle.div(spokePitch).add(0.5).fract().sub(0.5).abs().mul(spokePitch).mul(rho)
    const window = smoothstep(0, edge, fromSpoke.sub(spokeWidth / 2)).mul(smoothstep(0, edge, float(rim).sub(rho))).mul(smoothstep(0, edge, rho.sub(hub)))
    solid = solid.mul(window.oneMinus())
  }
  return {
    solid,
    ruby: smoothstep(0.0019, 0.0017, rho),
    chaton: smoothstep(0.0032, 0.003, rho),
  }
}
/** Sunburst graining radiating from a wheel’s arbor, which turns with the wheel: how bright the metal is and how much rougher. */
function sunburst(local: Node<'vec2'>, footprint: Float) {
  const rays = atan(local.y, local.x).mul(120).sin().mul(0.5).add(0.5).mul(visibleDetail(footprint, 0.0015))
  return {
    brightness: rays.mul(0.08).add(0.96),
    roughness: rays.mul(0.05),
  }
}
/** A watchmaker’s movement opened round the work: a frosted plate striped in Côtes de Genève between polished gold bezels, trains of gilt wheels meshing all along it from a great wheel over every miter, the escapement in the middle of the top and the mainspring barrel in the middle of the bottom, rubies in gold chatons and blued screws. */
export default class ClockworkFrame extends PortraitFrame {
  override readonly description = 'Make something of your own, and make it tick: the movement of a pocket watch opened up round the work, its plate frosted white and striped in Côtes de Genève, sunk between two polished gold bezels. A great wheel over every miter drives trains of gilt wheels and pinions all along the members, every arbor jeweled with a ruby, the whole movement jumping forward a beat at a time as the escapement at the top lets go of a tooth, its balance swinging to and fro on a blued hairspring under its cock, while the mainspring barrel creeps round at the bottom. Rhodium bridges held by blued screws span whatever room the trains leave.'
  /** the bezels, which every part of the movement stays sunk below */
  override readonly front = profile.front
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'heavy'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(82, 60, 70)
  override readonly title = 'Clockwork'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    const parts = movementParts(halfWidth, halfHeight, detail)
    const {fixed, jewelAt, screwAt} = parts
    // The middles of the top and bottom members hold the escapement and the barrel, which the trains leave room for.
    const topRoom = Math.max(balance.x + balance.radius, -balance.escape + tipRadius(escapeWheel)) + 0.006
    const bottomRoom = tipRadius(barrel) + 0.006
    const trains = parts.corners.flatMap(({center, greatAngle, sx, sy}): Array<Train> => [{
      start: center,
      greatAngle,
      direction: [-sx, 0],
      room: halfWidth + middle - (sy > 0 ? topRoom : bottomRoom),
    }, {
      start: center,
      greatAngle,
      direction: [0, -sy],
      room: halfHeight + middle - 0.004,
    }])
    // As many wheels as the frame’s own budget leaves after the bridges, the same in every graphics mode, shared out by how far each train runs.
    const wheelDisc = discWheel(tipRadius(trainWheel), discSides, thickness, motions.wheel.kind)
    const pinionDisc = discWheel(tipRadius(trainPinion), discSides, thickness, motions.pinion.kind)
    const allowed = Math.floor((frameTriangleBudget - fixedCost() - trains.length * bridgeCost) / triangles(wheelDisc))
    const natural = trains.map(({room}) => trainFits(room))
    const total = natural.reduce((sum, count) => sum + count, 0)
    const counts = natural.map(count => (total <= allowed ? count : Math.floor(count * allowed / total)))
    const cheap: Array<BufferGeometry> = []
    for (const [index, train] of trains.entries()) {
      const placed = trainOf(train, counts[index])
      for (const {spot, angle, gear} of placed) {
        cheap.push(seat(gear === trainWheel ? wheelDisc : pinionDisc, {
          x: spot[0],
          y: spot[1],
          z: levels[0],
          angle,
        }))
      }
      // Whatever room the train leaves toward the member’s middle, a bridge spans, held by two blued screws and set with a ruby.
      const last = placed.at(-1)
      const reached = last ? Math.hypot(last.spot[0] - train.start[0], last.spot[1] - train.start[1]) + tipRadius(last.gear) : tipRadius(great)
      const length = train.room - reached - 0.004
      if (length <= 0.026) {
        continue
      }
      const along = reached + 0.002 + length / 2
      const [x, y] = [train.start[0] + train.direction[0] * along, train.start[1] + train.direction[1] * along]
      const vertical = train.direction[0] === 0
      const bridge = plate(bridgeOutline(length, 0.021), 0.0015, {kind: still.bridge})
      fixed.bridges.push(seat(bridge, {
        x,
        y,
        z: levels[2],
        angle: vertical ? Math.PI / 2 : 0,
      }, false))
      bridge.dispose()
      for (const end of [-1, 1]) {
        const offset = end * (length / 2 - 0.0095)
        screwAt(vertical ? x : x + offset, vertical ? y + offset : y, levels[2] + 0.0015, end + index)
      }
      if (length > 0.05) {
        jewelAt(x, y, levels[2] + 0.0015)
      }
    }
    wheelDisc.dispose()
    pinionDisc.dispose()
    parts.jewel.dispose()
    parts.screw.dispose()
    const moulding = sweepProfile(profile, halfWidth, halfHeight)
    const trimmed = (part: BufferGeometry | undefined) => part && unburied(part, moulding.values())
    // The moving parts keep every face: turning, they show what a still moulding would hide.
    return joinFrame([
      ...moulding,
      [bezel, trimmed(merge(fixed.case))],
      [bridges, trimmed(merge(fixed.bridges))],
      [blued, trimmed(merge(fixed.blued))],
      [jewels, trimmed(merge(fixed.jewels))],
      [wheels, merge(parts.moving)],
      [trainWheels, merge(cheap)],
    ])
  }

  protected override createMaterials() {
    const wheelMaterial = new FrameMetalMaterial({
      metal: giltBrass,
      finish: surface => sunburst(surface.plane, footprintOf(surface)),
    })
    wheelMaterial.positionNode = movement()
    return [
      new GiltMaterial({
        burnishedReflections: true,
        crackle: false,
        grime: 0.15,
        leafColor: [0.96, 0.66, 0.3],
        roughness: {
          burnished: 0.07,
          matte: 0.16,
        },
      }),
      new FrameMetalMaterial({
        metal: ruthenium,
        // Côtes de Genève: broad stripes running across the plate, each polished bright down its middle by the turning wheel that cut it.
        finish: surface => {
          const p = surface.position
          const stripe = p.x.add(p.y).div(Math.SQRT2 * 0.0065).fract()
          const sheen = stripe.sub(0.5).abs().mul(2).oneMinus().pow(2)
          const arcs = p.x.sub(p.y).mul(260).add(stripe.mul(3)).sin().mul(0.5).add(0.5).mul(visibleDetail(footprintOf(surface), 0.002))
          return {
            brightness: sheen.mul(0.35).add(0.8).add(arcs.mul(0.04)),
            roughness: sheen.mul(-0.3),
            height: sheen.mul(0.000015),
          }
        },
      }),
      wheelMaterial,
      new TrainWheelMaterial,
      new FrameMetalMaterial({
        metal: rhodium,
        // Perlage: overlapping circles pressed into the bridges by a spinning peg.
        finish: surface => {
          const p = surface.plane.div(0.0022)
          const cell = p.add(vec2(p.y.floor().mul(0.5), 0)).fract().sub(0.5).length()
          const circles = cell.mul(14).sin().mul(0.5).add(0.5).mul(visibleDetail(footprintOf(surface), 0.0012))
          return {
            brightness: circles.mul(0.16).add(0.88),
            roughness: circles.mul(0.05),
          }
        },
      }),
      new JewelMaterial,
      new FrameMetalMaterial({
        metal: bluedSteel,
        // The screws’ slots.
        finish: surface => {
          const slot = surface.member.round().equal(ornamentMember + still.screw).and(surface.plane.y.abs().lessThan(0.00035)).select(float(1), float(0))
          return {
            brightness: slot.mul(-0.85).add(1),
            height: slot.mul(-0.0003),
          }
        },
      }),
    ]
  }
}
/** Jewels in their chatons: a gold ring round a domed ruby, told apart by how far out from the middle the point lies. */
class JewelMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 1.2,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
    })
    const rho = uv().length()
    const ruby = rho.lessThan(0.0019).select(float(1), float(0))
    this.colorNode = mix(color(hsl.integer(82, 66, 72)), mix(color(hsl.integer(18, 95, 24)), color(hsl.integer(18, 95, 48)), rho.div(0.0019).oneMinus()), ruby)
    this.metalnessNode = ruby.oneMinus()
    this.roughnessNode = mix(float(0.15), float(0.04), ruby)
    this.iorNode = float(1.76)
  }
}
/** The trains’ cheap wheels: the gilt brass of the great wheels, grained alike, their teeth and the windows between their spokes cut out by alpha, a ruby painted in a gold chaton on every arbor, turning with the rest of the movement. */
class TrainWheelMaterial extends FrameMetalMaterial {
  constructor() {
    super({metal: giltBrass})
    this.alphaTest = 0.5
    this.alphaToCoverage = true
    this.positionNode = movement()
    const local = uv()
    const kind = attribute<'vec4'>(frameShapeAttribute, 'vec4').x.sub(ornamentMember).round()
    const footprint = local.fwidth().length()
    const isWheel = kind.equal(motions.wheel.kind)
    const wheel = wheelCut(local, trainWheel, footprint)
    const pinion = wheelCut(local, trainPinion, footprint)
    // On the rim’s wall only the teeth’s tips stand.
    const onFace = normalGeometry.z.greaterThan(0.5)
    const rimPoint = (gear: Gear) => local.normalize().mul(tipRadius(gear) - 0.0002)
    const tips = select(isWheel, wheelCut(rimPoint(trainWheel), trainWheel, footprint).solid, wheelCut(rimPoint(trainPinion), trainPinion, footprint).solid)
    this.opacityNode = select(onFace, select(isWheel, wheel.solid, pinion.solid), tips)
    const ruby = select(onFace, wheel.ruby, float(0))
    const chaton = select(onFace, wheel.chaton, float(0))
    const stone = mix(color(hsl.integer(18, 95, 22)), color(hsl.integer(18, 95, 46)), local.length().div(0.0019).oneMinus())
    const {graph} = this
    const grain = sunburst(local, footprint)
    this.colorNode = mix(graph.reflectance.mul(grain.brightness).mul(chaton.mul(0.15).add(1)), stone, ruby)
    this.metalnessNode = graph.metalness.mul(ruby.oneMinus())
    this.roughnessNode = mix(graph.roughness.add(grain.roughness), float(0.04), ruby)
  }
}
