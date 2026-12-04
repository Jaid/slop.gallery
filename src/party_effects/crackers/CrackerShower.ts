import type {CrackerPiece} from './flights.ts'

import {attribute, cos, exp, float, max, min, mix, positionGeometry, select, sin, smoothstep, uv, vec2, vec3} from 'three/tsl'
import {PlaneGeometry} from 'three/webgpu'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'
import {coverage, rgb} from '#src/orbs/lib/fill.ts'

import {partyPoint, screenAxes} from '../lib/billboards.ts'
import EffectSprites, {instanceAttribute} from '../lib/EffectSprites.ts'

/** each normalized quad leaves a little room for foil glints around the object */
const quadRadius = 1.35
const gold = rgb(christmasColors.gold)
const brass = rgb(christmasColors.goldDeep)
const red = rgb(christmasColors.red)
const burgundy = rgb(christmasColors.burgundy)
const green = rgb(christmasColors.green)
const fir = rgb(christmasColors.fir)
const silver = rgb(christmasColors.silver)
const warm = rgb(christmasColors.warm)
/** exactly the burst rates used by `crackerOffset` */
const burstRates = [3.8, 3.1, 4.1, 3.5] as const
const driftRates = [0.08, 0.13, 0.18, 0.23] as const

/**
 * A burst of foil Christmas crackers, curling ribbons, confetti and golden sparks. Every piece is a camera-facing sprite animated entirely on the GPU, from the first snap at the portal until the last ribbon settles away.
 */
export default class CrackerShower extends EffectSprites {
  constructor(pieces: ReadonlyArray<CrackerPiece>) {
    const geometry = new PlaneGeometry(1, 1)
    instanceAttribute(geometry, 'crackerTiming', pieces.map(({delay, kind, life, phase}) => [delay, life, kind, phase]))
    instanceAttribute(geometry, 'crackerPath', pieces.map(({angle, fall, out, reach}) => [angle, reach, out, fall]))
    instanceAttribute(geometry, 'crackerLook', pieces.map(({color, size, spin}) => [color, size, spin]))
    super('party-crackers', geometry, pieces.length)
    const {material} = this
    const {clock, floor, normal, tangent} = this.uniforms
    const timing = attribute<'vec4'>('crackerTiming', 'vec4')
    const path = attribute<'vec4'>('crackerPath', 'vec4')
    const look = attribute<'vec3'>('crackerLook', 'vec3')
    const [delay, life, kind, phase] = [timing.x, timing.y, timing.z, timing.w]
    const [angle, reach, out, fall] = [path.x, path.y, path.z, path.w]
    const [hue, size, spin] = [look.x, look.y, look.z]
    const age = clock.sub(delay)
    const since = age.max(0)
    const progress = since.div(life).clamp(0, 1)
    const isCracker = kind.lessThan(0.5)
    const isRibbon = kind.greaterThanEqual(0.5).and(kind.lessThan(1.5))
    const isConfetti = kind.greaterThanEqual(1.5).and(kind.lessThan(2.5))
    const burst = select(isCracker, float(burstRates[0]), select(isRibbon, float(burstRates[1]), select(isConfetti, float(burstRates[2]), float(burstRates[3]))))
    const drift = select(isCracker, float(driftRates[0]), select(isRibbon, float(driftRates[1]), select(isConfetti, float(driftRates[2]), float(driftRates[3]))))
    const distance = reach.mul(float(1).sub(exp(since.mul(burst).negate()))).add(since.mul(drift))
    const flutterRate = select(isRibbon, float(4.1), float(7.2))
    const flutter = select(isRibbon.or(isConfetti), sin(since.mul(flutterRate).add(phase)).mul(select(isRibbon, float(0.09), float(0.045))), float(0))
    const along = cos(angle).mul(distance).add(flutter)
    const rawUp = sin(angle).mul(distance).sub(fall.mul(progress.pow(1.7)))
    const up = max(floor.add(size.mul(0.35)), rawUp)
    const center = partyPoint(tangent, normal, along, up, out.mul(float(1).sub(exp(since.mul(-1.9)))).add(0.06))
    // Crackers and confetti tumble freely; paper ribbons turn more slowly, as if dragging in the air.
    const roll = since.mul(spin).add(phase).add(select(isRibbon, sin(since.mul(2.3).add(phase)).mul(0.45), float(0)))
    const {right, up: screenUp} = screenAxes(roll)
    const grow = smoothstep(0, 0.1, since).mul(0.62).add(0.38)
    const halfX = size.mul(grow).mul(select(isCracker, float(1.22), select(isRibbon, float(1), float(0.5))))
    const halfY = size.mul(grow).mul(select(isCracker, cos(roll).abs().mul(0.25).add(0.28), select(isRibbon, float(0.7), float(0.5))))
    const corner = vec2(positionGeometry.x, positionGeometry.y).mul(quadRadius * 2)
    const placed = center.add(right.mul(corner.x.mul(halfX))).add(screenUp.mul(corner.y.mul(halfY)))
    const alive = age.greaterThan(0).and(progress.lessThan(1))
    material.positionNode = select(alive, vec3(placed.x, placed.y.max(floor), placed.z), vec3(0, 0, 0))
    const point = uv().sub(0.5).mul(quadRadius * 2)
    const presence = select(alive, smoothstep(0, 0.045, age).mul(smoothstep(1, 0.62, progress)), float(0))
    const insideQuad = smoothstep(quadRadius, quadRadius - 0.14, point.x.abs()).mul(smoothstep(quadRadius, quadRadius - 0.14, point.y.abs()))
    const flash = sin(since.mul(13).add(phase.mul(4)).mul(select(isCracker, float(0.75), float(1)))).mul(0.5).add(0.5).pow(6)
    // 1. Two metallic cracker halves, pulled apart: a torn foil barrel on either side, serrated tails, broad gold ties, a diagonal shine and a hot reflection.
    const x = point.x
    const y = point.y
    const end = x.abs()
    const splitCenter = float(0.56).add(smoothstep(0, 0.24, since).mul(0.11))
    const localX = end.sub(splitCenter).abs()
    const frill = sin(end.mul(42).add(phase)).mul(0.06).add(sin(end.mul(87)).mul(0.025))
    const body = min(float(0.48).add(frill).sub(localX), float(0.44).sub(y.abs()))
    const tail = min(min(float(1.17).sub(end), end.sub(0.74)), float(0.25).sub(y.abs().sub(sin(end.mul(32).add(phase)).mul(0.08)).abs()))
    const crackerMask = max(coverage(body), coverage(tail)).clamp(0, 1)
    const tie = max(coverage(min(float(0.08).sub(x.sub(0.65).abs()), float(0.55).sub(y.abs()))), coverage(min(float(0.08).sub(x.add(0.65).abs()), float(0.55).sub(y.abs()))))
    const paperHue = select(hue.lessThan(0.72), select(hue.lessThan(0.36), red, green), silver)
    const paperShade = smoothstep(-0.45, 0.45, y).mul(0.52).add(0.48)
    const diagonal = sin(x.mul(8).add(y.mul(17).add(phase))).mul(0.5).add(0.5).pow(7)
    const reflection = exp(vec2(x.add(0.18), y.sub(0.12)).length().mul(-5))
    const crackerColor = mix(mix(paperHue.mul(paperShade), gold, tie), warm.mul(1.2), reflection.mul(0.45).add(flash.mul(0.22)).add(diagonal.mul(0.22)).clamp(0, 0.9))
    // 2. A loose streamer in a shallow sine curl, with a dark underside and one bright foil edge.
    const curve = sin(point.x.mul(3.2).add(phase).add(since.mul(0.9))).mul(0.34)
    const ribbonDistance = point.y.sub(curve).abs()
    const ribbonTaper = smoothstep(1.18, 0.72, point.x.abs())
    const ribbonMask = coverage(float(0.15).sub(ribbonDistance)).mul(ribbonTaper)
    const ribbonEdge = smoothstep(0.15, 0.06, ribbonDistance).mul(smoothstep(0.06, 0.15, ribbonDistance)).mul(0.32)
    const ribbonHue = select(hue.lessThan(0.34), gold, select(hue.lessThan(0.68), red, green))
    const ribbonColor = ribbonHue.mul(cos(point.x.mul(3.2).add(phase).add(since)).abs().mul(0.45).add(0.62)).add(warm.mul(ribbonEdge.add(flash.mul(0.3))))
    // 3. Rectangular foil confetti: a faceted center, a bright rim and six traditional paper colors.
    const confettiMask = coverage(min(float(0.85).sub(point.x.abs()), float(0.62).sub(point.y.abs())))
    const confettiHue = select(hue.lessThan(0.2), gold, select(hue.lessThan(0.38), red, select(hue.lessThan(0.55), burgundy, select(hue.lessThan(0.73), green, select(hue.lessThan(0.88), fir, silver)))))
    const facet = point.x.add(point.y).greaterThan(0)
    const confettiColor = mix(confettiHue.mul(0.58), confettiHue.mul(1.25), select(facet, float(0.85), float(0.35))).add(brass.mul(flash.mul(0.18)))
    // 4. A crisp four-point sparkle, brief enough to sell the snap without becoming another blizzard.
    const flare = exp(point.x.abs().mul(7).add(point.y.abs().mul(1.4)).negate()).max(exp(point.y.abs().mul(7).add(point.x.abs().mul(1.4)).negate()))
    const core = exp(point.dot(point).mul(-5))
    const twinkle = sin(since.mul(11).add(phase.mul(5))).mul(0.5).add(0.5).pow(3)
    const sparkMask = max(core.mul(0.9), flare.mul(twinkle)).clamp(0, 1)
    const sparkColor = mix(gold, warm, core.mul(0.65).add(twinkle.mul(0.35))).mul(twinkle.mul(1.4).add(0.9))
    material.colorNode = select(isCracker, crackerColor, select(isRibbon, ribbonColor, select(isConfetti, confettiColor, sparkColor)))
    const alpha = select(isCracker, crackerMask, select(isRibbon, ribbonMask, select(isConfetti, confettiMask, sparkMask)))
    material.opacityNode = alpha.mul(presence).mul(insideQuad)
  }
}
