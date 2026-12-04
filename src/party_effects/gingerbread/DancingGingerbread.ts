import type {GingerbreadPiece} from './flights.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {atan, attribute, cos, exp, float, hash, max, min, mix, mx_noise_float, positionGeometry, select, sin, smoothstep, uv, vec2, vec3} from 'three/tsl'
import {PlaneGeometry} from 'three/webgpu'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'
import {coverage, rgb} from '#src/orbs/lib/fill.ts'

import {partyPoint, uprightAxes} from '../lib/billboards.ts'
import EffectSprites, {instanceAttribute} from '../lib/EffectSprites.ts'
import {crumbling, jig} from './flights.ts'

/** how far each quad reaches to either side of its middle, in its own units, with room for its edges, its dust and its glints */
const quadRadius = 1.28
const turn = Math.PI * 2
const ginger = rgb(hsl.integer(43, 72, 48))
const gingerLight = rgb(hsl.integer(50, 80, 64))
const gingerDark = rgb(hsl.integer(36, 70, 27))
const icing = rgb(christmasColors.snow)
const red = rgb(christmasColors.red)
const green = rgb(christmasColors.green)
const blue = rgb(christmasColors.blue)
const gold = rgb(christmasColors.gold)
const warm = rgb(christmasColors.warm)
/** seconds the jig ends at, and when its last beat begins */
const jigEnd = jig.start + jig.beats * jig.beat
const finaleStart = jigEnd - jig.beat
/** The inside of a round-ended limb from `from` to `to`, positive within it, in a dancer’s own units. */
function capsule(point: Node<'vec2'>, from: Node<'vec2'>, to: Node<'vec2'>, radius: number) {
  const along = point.sub(from)
  const limb = to.sub(from)
  const share = along.dot(limb).div(limb.dot(limb)).clamp(0, 1)
  return float(radius).sub(along.sub(limb.mul(share)).length())
}
/** The inside of an ellipse, positive within it, about in units of its smaller radius. */
function ellipse(point: Node<'vec2'>, center: Node<'vec2'>, radii: readonly [number, number]) {
  return float(1).sub(point.sub(center).div(vec2(...radii)).length()).mul(Math.min(...radii))
}

/**
 * Gingerbread dancers bursting out of their origin, the Christmas Orb’s party effect: six iced gingerbread figures, dark at their toasted edges and each dressed in a bow tie, a hair bow or a scarf of icing, tumble out through a puff of flour and sugar with gumdrops bouncing among them, land in two wings on the floor and dance a jig there, hopping in turn with their neighbors, their arms swinging and their legs kicking, until the last beat settles them into a held pose, arms raised, and they crumble into crumbs at their feet while the gumdrops melt.
 * Animated in one instanced draw on the GPU, each a quad standing upright as it turns toward the camera.
 */
export default class DancingGingerbread extends EffectSprites {
  constructor(pieces: ReadonlyArray<GingerbreadPiece>) {
    const geometry = new PlaneGeometry(1, 1)
    instanceAttribute(geometry, 'gingerTiming', pieces.map(({delay, kind, life, phase}) => [delay, life, kind, phase]))
    instanceAttribute(geometry, 'gingerPath', pieces.map(({angle, fall, out, reach}) => [angle, reach, out, fall]))
    instanceAttribute(geometry, 'gingerToss', pieces.map(({arc, flight, spot}) => [spot[0], spot[1], flight, arc]))
    instanceAttribute(geometry, 'gingerLook', pieces.map(({beat, color, size, spin}) => [color, size, spin, beat]))
    super('party-gingerbread', geometry, pieces.length)
    const {material} = this
    const {clock, floor, normal, tangent} = this.uniforms
    const timing = attribute<'vec4'>('gingerTiming', 'vec4')
    const path = attribute<'vec4'>('gingerPath', 'vec4')
    const toss = attribute<'vec4'>('gingerToss', 'vec4')
    const look = attribute<'vec4'>('gingerLook', 'vec4')
    const [delay, life, kind, phase] = [timing.x, timing.y, timing.z, timing.w]
    const [angle, reach, out, fall] = [path.x, path.y, path.z, path.w]
    const [spotAlong, spotOut, flight, arc] = [toss.x, toss.y, toss.z, toss.w]
    const [hue, size, spin, beat] = [look.x, look.y, look.z, look.w]
    const age = clock.sub(delay)
    const since = age.max(0)
    const progress = since.div(life).clamp(0, 1)
    const alive = age.greaterThan(0).and(progress.lessThan(1))
    const isDancer = kind.lessThan(0.5)
    const isGumdrop = kind.greaterThanEqual(0.5).and(kind.lessThan(1.5))
    const isPuff = kind.greaterThanEqual(1.5).and(kind.lessThan(2.5))
    const isCrumb = kind.greaterThanEqual(3.5)
    // The jig, by the clock since the burst: a hop a beat, half a beat apart down the line, settling over its last beat into the held pose, as `hopAt` hops it.
    const inJig = smoothstep(jig.start, jig.start + 0.03, clock).mul(smoothstep(jigEnd, jigEnd - 0.03, clock))
    const finale = clock.sub(finaleStart).div(jig.beat).clamp(0, 1)
    const beatTurns = clock.sub(jig.start).div(jig.beat).add(beat)
    const hopWave = sin(beatTurns.fract().mul(Math.PI)).max(0).pow(1.4)
    const hop = select(isDancer, hopWave.mul(phase.mul(0.04).add(0.075)).mul(finale.oneMinus()).mul(inJig), float(0))
    // A dancer or gumdrop tossed to its spot, as `gingerbreadOffset` tosses it.
    const flightShare = since.div(flight.max(0.001)).clamp(0, 1)
    const easedShare = smoothstep(0, 1, flightShare)
    const resting = floor.add(size.mul(select(isDancer, float(0.5), float(0.24))))
    const landed = since.sub(flight).max(0)
    const bounce = exp(landed.mul(-3.2)).mul(select(isDancer, float(0.035), float(0.085))).mul(sin(landed.mul(select(isDancer, float(9), float(7)))).abs())
    const flyingUp = resting.mul(flightShare.pow(1.25)).add(sin(flightShare.mul(Math.PI)).mul(arc))
    const tossedUp = select(since.lessThan(flight), flyingUp, resting.add(bounce).add(hop))
    const tossed = partyPoint(tangent, normal, spotAlong.mul(easedShare), tossedUp, mix(float(0.06), spotOut, easedShare))
    // A crumb dropping from its dancer to the floor.
    const crumbBounce = exp(landed.mul(-5)).mul(0.02).mul(sin(landed.mul(11)).abs())
    const crumbUp = floor.add(size.mul(0.5)).add(arc.mul(float(1).sub(flightShare.mul(flightShare)))).add(crumbBounce)
    const crumb = partyPoint(tangent, normal, spotAlong.add(sin(since.mul(5).add(phase.mul(turn))).mul(0.012).mul(flightShare.oneMinus())), crumbUp, spotOut)
    // A puff or glint bursting straight out of the origin and sinking toward the floor.
    const burstRate = select(isPuff, float(2.2), float(3))
    const distance = reach.mul(float(1).sub(exp(since.mul(burstRate.negate())))).add(since.mul(select(isPuff, float(0.08), float(0.15))))
    const sway = select(isPuff, float(0), sin(since.mul(3.3).add(phase.mul(turn))).mul(0.05))
    const burstUp = max(floor.add(size.mul(0.4)), sin(angle).mul(distance).sub(fall.mul(progress.pow(1.5))))
    const burst = partyPoint(tangent, normal, cos(angle).mul(distance).add(sway), burstUp, out.mul(float(1).sub(exp(since.mul(-1.9)))).add(0.06))
    const center = select(isDancer.or(isGumdrop), tossed, select(isCrumb, crumb, burst))
    // It stands upright and turns toward the camera: a dancer tumbles upright as it lands and rocks with the jig, a gumdrop wobbles where it bounces and a glint or crumb spins as it flies.
    const swing = sin(beatTurns.mul(Math.PI)).mul(inJig)
    const rock = swing.mul(0.16).mul(finale.mul(-0.7).add(1))
    const dancerRoll = spin.mul(flightShare.oneMinus()).mul(turn).add(rock)
    const gumdropRoll = spin.mul(flightShare.oneMinus()).mul(1.5).add(sin(landed.mul(7).add(phase.mul(turn))).mul(0.25).mul(exp(landed.mul(-2.5))))
    const roll = select(isDancer, dancerRoll, select(isGumdrop, gumdropRoll, select(isPuff, float(0), select(isCrumb, spin.mul(since.min(flight.max(0.001))), since.mul(spin)))))
    const upright = uprightAxes(center)
    const worldUp = vec3(0, 1, 0)
    const right = upright.right.mul(cos(roll)).add(worldUp.mul(sin(roll)))
    const up = worldUp.mul(cos(roll)).sub(upright.right.mul(sin(roll)))
    // How wide and tall the quad stands, in meters to either side of its middle: a puff swells as it thins out.
    const puffGrowth = progress.mul(1.1).add(0.5)
    const halfX = size.mul(select(isDancer, float(0.39), select(isPuff, puffGrowth.mul(0.5), float(0.5))))
    const halfY = size.mul(select(isDancer, float(0.5), select(isGumdrop, float(0.38), select(isPuff, puffGrowth.mul(0.5), float(0.5)))))
    const corner = vec2(positionGeometry.x, positionGeometry.y).mul(quadRadius * 2)
    const placed = center.add(right.mul(corner.x.mul(halfX))).add(up.mul(corner.y.mul(halfY)))
    material.positionNode = select(alive, vec3(placed.x, placed.y.max(floor), placed.z), vec3(0, 0, 0))
    const point = uv().sub(0.5).mul(quadRadius * 2)
    const presence = select(alive, smoothstep(0, 0.05, age).mul(smoothstep(1, 0.82, progress)), float(0))
    const accent = select(hue.lessThan(0.3), red, select(hue.lessThan(0.55), green, select(hue.lessThan(0.8), gold, blue)))
    // 1. A gingerbread dancer: a round head on a plump body with round-ended arms and legs, squashing as it lands and at the foot of every hop, its icing face, candy buttons, piped hems and cuffs and a bow tie, hair bow or scarf of its accent color, until it cracks into crumbs.
    const landPulse = exp(landed.mul(-6)).mul(select(since.greaterThanEqual(flight), float(1), float(0)))
    const squash = landPulse.mul(0.9).add(float(1).sub(hopWave).pow(6).mul(inJig).mul(0.5)).clamp(0, 1)
    const crumbleAt = float(crumbling.start).add(phase.mul(crumbling.stagger))
    const crumble = clock.sub(crumbleAt).div(crumbling.seconds).clamp(0, 1)
    // In units as tall as they are wide on the quad, which stands narrower than it is tall, so its head and buttons come out round. Crumbling, it slumps toward its feet.
    const bodyPoint = vec2(point.x.mul(0.78).div(squash.mul(0.16).add(1)), point.y.add(1).div(squash.mul(-0.15).add(crumble.mul(-0.22)).add(1)).sub(1))
    // Its limbs swing over two beats, a shade behind its hops and every dancer at its own offset, so at the top of one hop one forearm flicks up and the opposite foot kicks out, and at the next hop the other side does, with bent elbows and knees.
    const limbSwing = sin(beatTurns.add(phase.mul(0.07)).mul(Math.PI)).mul(inJig)
    const armLift = limbSwing.mul(hopWave.mul(0.3).add(0.18)).mul(finale.oneMinus())
    // The elbows lag well behind the hands and a kicking leg folds at the knee, so the bends show in the silhouette.
    const elbowLeft = vec2(-0.48, armLift.mul(0.18).add(finale.mul(0.22)).add(0.24))
    const elbowRight = vec2(0.48, armLift.mul(-0.18).add(finale.mul(0.22)).add(0.24))
    const handLeft = vec2(-0.71, armLift.add(limbSwing.max(0).mul(0.16)).add(finale.mul(0.54)).add(0.14))
    const handRight = vec2(0.71, armLift.negate().add(limbSwing.negate().max(0).mul(0.16)).add(finale.mul(0.54)).add(0.14))
    const kickLeft = limbSwing.max(0).mul(hopWave).mul(finale.oneMinus())
    const kickRight = limbSwing.negate().max(0).mul(hopWave).mul(finale.oneMinus())
    const kneeLeft = vec2(kickLeft.mul(0.04).add(-0.22), kickLeft.mul(0.16).add(-0.52))
    const kneeRight = vec2(kickRight.mul(-0.04).add(0.22), kickRight.mul(0.16).add(-0.52))
    const footLeft = vec2(kickLeft.mul(-0.2).add(-0.3), kickLeft.mul(0.32).add(-0.86))
    const footRight = vec2(kickRight.mul(0.2).add(0.3), kickRight.mul(0.32).add(-0.86))
    const headCenter = vec2(limbSwing.mul(0.035), finale.mul(0.02).add(0.63))
    const head = float(0.34).sub(bodyPoint.sub(headCenter).length())
    const torso = capsule(bodyPoint, vec2(0, 0.32), vec2(0, -0.28), 0.33)
    const armLeft = capsule(bodyPoint, vec2(-0.24, 0.28), elbowLeft, 0.12).max(capsule(bodyPoint, elbowLeft, handLeft, 0.115))
    const armRight = capsule(bodyPoint, vec2(0.24, 0.28), elbowRight, 0.12).max(capsule(bodyPoint, elbowRight, handRight, 0.115))
    const legLeft = capsule(bodyPoint, vec2(-0.15, -0.22), kneeLeft, 0.135).max(capsule(bodyPoint, kneeLeft, footLeft, 0.12))
    const legRight = capsule(bodyPoint, vec2(0.15, -0.22), kneeRight, 0.135).max(capsule(bodyPoint, kneeRight, footRight, 0.12))
    const figure = head.max(torso).max(armLeft).max(armRight).max(legLeft).max(legRight)
    const face = bodyPoint.sub(headCenter)
    const eyeDistance = min(face.sub(vec2(-0.13, 0.06)).length(), face.sub(vec2(0.13, 0.06)).length())
    const eyes = coverage(float(0.05).sub(eyeDistance))
    const smileRing = float(0.028).sub(face.sub(vec2(0, 0.03)).length().sub(0.16).abs())
    const smile = coverage(smileRing).mul(smoothstep(0.03, -0.02, face.y))
    const cheekDistance = min(face.sub(vec2(-0.2, -0.06)).length(), face.sub(vec2(0.2, -0.06)).length())
    const cheeks = smoothstep(0.13, 0.03, cheekDistance).mul(0.5)
    const buttonDistance = min(bodyPoint.sub(vec2(0, 0.16)).length(), min(bodyPoint.sub(vec2(0, 0)).length(), bodyPoint.sub(vec2(0, -0.16)).length()))
    const buttons = coverage(float(0.06).sub(buttonDistance))
    const buttonShineDistance = min(bodyPoint.sub(vec2(-0.015, 0.175)).length(), min(bodyPoint.sub(vec2(-0.015, 0.015)).length(), bodyPoint.sub(vec2(-0.015, -0.145)).length()))
    const buttonShine = coverage(float(0.018).sub(buttonShineDistance))
    const hemWave = sin(bodyPoint.x.mul(16).add(phase.mul(20))).mul(0.018).add(-0.36)
    const hem = coverage(float(0.025).sub(bodyPoint.y.sub(hemWave).abs())).mul(smoothstep(0.32, 0.2, bodyPoint.x.abs()))
    // Piped rings set back from the ends of the limbs, at the wrists and ankles, with brown cookie past them.
    const cuffAt = (limb: Node<'vec2'>) => coverage(float(0.016).sub(bodyPoint.sub(limb).length().sub(0.08).abs()))
    const wristLeft = handLeft.mul(0.62).add(elbowLeft.mul(0.38))
    const wristRight = handRight.mul(0.62).add(elbowRight.mul(0.38))
    const ankleLeft = footLeft.mul(0.62).add(kneeLeft.mul(0.38))
    const ankleRight = footRight.mul(0.62).add(kneeRight.mul(0.38))
    const cuffs = max(max(cuffAt(wristLeft), cuffAt(wristRight)), max(cuffAt(ankleLeft), cuffAt(ankleRight)))
    const bowTie = max(ellipse(bodyPoint, vec2(-0.11, 0.34), [0.11, 0.06]), ellipse(bodyPoint, vec2(0.11, 0.34), [0.11, 0.06])).max(float(0.04).sub(bodyPoint.sub(vec2(0, 0.34)).length()))
    const hairBowCenter = headCenter.add(vec2(0, 0.33))
    const hairBow = max(ellipse(bodyPoint, hairBowCenter.add(vec2(-0.1, 0)), [0.11, 0.06]), ellipse(bodyPoint, hairBowCenter.add(vec2(0.1, 0)), [0.11, 0.06])).max(float(0.045).sub(bodyPoint.sub(hairBowCenter).length()))
    const scarf = capsule(bodyPoint, vec2(-0.24, 0.36), vec2(0.24, 0.32), 0.07).max(capsule(bodyPoint, vec2(0.16, 0.32), vec2(0.22, 0.08), 0.055))
    const dressInside = select(phase.lessThan(0.34), bowTie, select(phase.lessThan(0.67), hairBow, scarf))
    const dress = coverage(dressInside)
    // A hair bow sits half off the head, so what a dancer wears belongs to its outline too.
    const body = figure.max(dressInside)
    const dancerMask = coverage(body)
    // It breaks along a warped, turned grid rather than a checkerboard, chunk by chunk in no order.
    const crumbWarp = mx_noise_float(vec3(bodyPoint.mul(3), phase.mul(29)))
    const crumbGrid = vec2(bodyPoint.x.mul(0.9).sub(bodyPoint.y.mul(0.44)).mul(5.5).add(crumbWarp.mul(0.9)), bodyPoint.x.mul(0.44).add(bodyPoint.y.mul(0.9)).mul(7).add(crumbWarp.mul(0.7))).add(phase.mul(37))
    const crumbCell = crumbGrid.floor()
    const cellHash = hash(crumbCell.x.mul(127.1).add(crumbCell.y.mul(311.7)).add(phase.mul(719)))
    const kept = smoothstep(crumble.mul(1.15).sub(0.08), crumble.mul(1.15), cellHash)
    const cellShare = crumbGrid.fract()
    const cellEdge = min(min(cellShare.x, cellShare.x.oneMinus()), min(cellShare.y, cellShare.y.oneMinus()))
    const cracks = smoothstep(0.09, 0.02, cellEdge).mul(smoothstep(0, 0.25, crumble)).mul(0.28)
    const bake = mx_noise_float(vec3(bodyPoint.mul(5), phase.mul(40))).mul(0.5).add(0.5)
    const speckle = smoothstep(0.75, 0.95, mx_noise_float(vec3(bodyPoint.mul(18), phase.mul(53))).mul(0.5).add(0.5)).mul(0.18)
    const toasted = smoothstep(0.16, 0, body)
    const baked = mix(mix(ginger, gingerLight, bodyPoint.y.mul(0.25).add(0.45).add(bake.mul(0.18)).clamp(0, 1)), gingerDark, toasted.mul(0.55)).mul(speckle.negate().add(1)).mul(cracks.negate().add(1))
    const dancerColor = mix(mix(mix(mix(baked, icing, max(max(eyes, smile), max(hem, cuffs))), accent.mul(1.35), max(buttons, dress)), icing, buttonShine), red, cheeks.mul(0.45))
    const dancerAlpha = dancerMask.mul(kept)
    // 2. A gumdrop: a sugared dome of red, green, gold or blue jelly with a sheen on its shoulder, which squashes where it bounces and slumps as it melts.
    const melt = clock.sub(crumbleAt).div(crumbling.seconds * 0.95).clamp(0, 1)
    const gumSquash = exp(landed.mul(-5)).mul(select(since.greaterThanEqual(flight), float(1), float(0)))
    // In units as tall as they are wide on its squat quad too, so the dome stands up instead of lying flat.
    const gumPoint = vec2(point.x.mul(1.25).div(melt.mul(0.45).add(gumSquash.mul(0.15)).add(1)), point.y.add(0.62).div(melt.mul(-0.55).add(gumSquash.mul(-0.12)).add(1)).sub(0.62))
    const dome = min(float(0.95).sub(vec2(gumPoint.x, gumPoint.y.add(0.05).mul(1.05)).length()), gumPoint.y.add(0.62))
    const gumMask = coverage(dome)
    const sugar = smoothstep(0.8, 0.97, mx_noise_float(vec3(gumPoint.mul(16), phase.mul(30))).mul(0.5).add(0.5))
    const gumSheen = smoothstep(0.42, 0.05, gumPoint.sub(vec2(-0.35, 0.3)).div(vec2(0.36, 0.5)).length()).mul(0.55)
    const gumColor = mix(mix(accent.mul(0.9), icing, 0.12).mul(sin(gumPoint.x.mul(11)).mul(0.07).add(1)), icing, max(sugar.mul(0.7), gumSheen))
    const gumAlpha = gumMask.mul(0.92)
    // 3. A puff of flour and sugar dust, warm and thin, swelling where the dancers were tossed from.
    const puffNoise = mx_noise_float(vec3(point.mul(2.2), phase.mul(23))).mul(0.5).add(0.5).mul(0.65).add(mx_noise_float(vec3(point.mul(4.5), phase.mul(41))).mul(0.5).add(0.5).mul(0.35))
    const puffShape = smoothstep(1.15, 0.15, vec2(point.x, point.y.mul(1.15)).length())
    const puffAlpha = puffShape.mul(puffNoise).pow(1.4).mul(0.2).mul(progress.oneMinus())
    const puffColor = mix(warm, icing, puffNoise.mul(0.5))
    // 4. A glint of sugar: a point of light with a four-pointed flare that comes and goes.
    const twinkle = sin(since.mul(9).add(phase.mul(turn))).mul(0.5).add(0.5).pow(3)
    const cross = exp(point.x.abs().mul(6).add(point.y.abs().mul(1.2)).negate()).max(exp(point.y.abs().mul(6).add(point.x.abs().mul(1.2)).negate()))
    const dot = exp(point.dot(point).mul(-4))
    const glintAlpha = max(dot.mul(0.85), cross.mul(twinkle)).clamp(0, 0.95)
    const glintColor = mix(select(hue.lessThan(0.6), gold, warm), warm, dot.mul(0.5)).mul(twinkle.mul(1.1).add(1))
    // 5. A crumb dropped from a crumbling dancer, a rough dark speck of baked gingerbread.
    const crumbAngle = atan(point.y, point.x)
    const crumbEdge = sin(crumbAngle.mul(3).add(phase.mul(20))).mul(0.16).add(sin(crumbAngle.mul(5).sub(phase.mul(13))).mul(0.1)).add(0.75)
    const crumbMask = coverage(crumbEdge.sub(point.length()))
    // About every sixth crumb is a flake of the white icing, bright against the floor.
    const crumbColor = select(hue.lessThan(0.18), icing, mix(ginger, gingerLight, mx_noise_float(vec3(point.mul(4), phase.mul(61))).mul(0.5).add(0.5)))
    const color = select(isDancer, dancerColor, select(isGumdrop, gumColor, select(isPuff, puffColor, select(isCrumb, crumbColor, glintColor))))
    const alpha = select(isDancer, dancerAlpha, select(isGumdrop, gumAlpha, select(isPuff, puffAlpha, select(isCrumb, crumbMask, glintAlpha))))
    const insideQuad = smoothstep(quadRadius, quadRadius - 0.15, point.x.abs()).mul(smoothstep(quadRadius, quadRadius - 0.15, point.y.abs()))
    material.colorNode = color
    material.opacityNode = alpha.mul(presence).mul(insideQuad)
  }
}
