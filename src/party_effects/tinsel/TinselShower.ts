import type {TinselPiece} from './flights.ts'
import type {Node} from 'three/webgpu'

import {atan, attribute, cos, exp, float, max, min, mix, mod, positionGeometry, select, sin, smoothstep, uv, vec2, vec3} from 'three/tsl'
import {PlaneGeometry} from 'three/webgpu'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'
import {coverage, rgb} from '#src/orbs/lib/fill.ts'

import {partyPoint, screenAxes} from '../lib/billboards.ts'
import EffectSprites, {instanceAttribute} from '../lib/EffectSprites.ts'

/** how far each quad reaches to either side of its middle, in its own units, with room for its glints */
const quadRadius = 1.3
const gold = rgb(christmasColors.gold)
const goldDeep = rgb(christmasColors.goldDeep)
const red = rgb(christmasColors.red)
const silver = rgb(christmasColors.silver)
const green = rgb(christmasColors.green)
const blue = rgb(christmasColors.blue)
const warm = rgb(christmasColors.warm)
/** how fast each kind shoots out at first and drifts on afterward, as `tinselOffset` has them */
const burstRates = [2.6, 3.4, 3, 2.4] as const
const driftRates = [0.12, 0.16, 0.1, 0.2] as const
/** The inside of a five-pointed star of unit radius, positive within it, in its own units. */
function starShape(point: Node<'vec2'>) {
  const sector = Math.PI * 2 / 5
  const angle = atan(point.x, point.y)
  const within = mod(angle.add(sector / 2), sector).sub(sector / 2)
  const folded = vec2(within.abs().sin(), within.cos()).mul(point.length())
  // the edge from a point’s tip to the notch beside it, whose normal points in
  const [notchX, notchY] = [Math.sin(sector / 2) * 0.45, Math.cos(sector / 2) * 0.45]
  const length = Math.hypot(notchX, notchY - 1)
  const inward = vec2((notchY - 1) / length, -notchX / length)
  return folded.sub(vec2(0, 1)).dot(inward)
}

/**
 * Tinsel, stars and baubles bursting out of their origin, the Christmas Orb’s party effect: a shower of shimmering lengths of tinsel twirling down, golden stars tumbling out ahead of them, glass baubles bouncing out among them, flashing as they turn, and glitter sparkling throughout, animated in one instanced draw on the GPU, each a quad flat in the view.
 */
export default class TinselShower extends EffectSprites {
  constructor(pieces: ReadonlyArray<TinselPiece>) {
    const geometry = new PlaneGeometry(1, 1)
    instanceAttribute(geometry, 'tinselTiming', pieces.map(({delay, kind, life, phase}) => [delay, life, kind, phase]))
    instanceAttribute(geometry, 'tinselPath', pieces.map(({angle, fall, out, reach}) => [angle, reach, out, fall]))
    instanceAttribute(geometry, 'tinselLook', pieces.map(({color, size, spin}) => [color, size, spin]))
    super('party-tinsel', geometry, pieces.length)
    const {material} = this
    const {clock, floor, normal, tangent} = this.uniforms
    const timing = attribute<'vec4'>('tinselTiming', 'vec4')
    const path = attribute<'vec4'>('tinselPath', 'vec4')
    const look = attribute<'vec3'>('tinselLook', 'vec3')
    const [delay, life, kind, phase] = [timing.x, timing.y, timing.z, timing.w]
    const [angle, reach, out, fall] = [path.x, path.y, path.z, path.w]
    const [hue, size, spin] = [look.x, look.y, look.z]
    const age = clock.sub(delay)
    const since = age.max(0)
    const progress = since.div(life).clamp(0, 1)
    const isStrand = kind.lessThan(0.5)
    const isStar = kind.greaterThanEqual(0.5).and(kind.lessThan(1.5))
    const isBauble = kind.greaterThanEqual(1.5).and(kind.lessThan(2.5))
    const isGlint = kind.greaterThanEqual(2.5)
    // As `tinselOffset` flies it.
    const rate = select(isStrand, float(burstRates[0]), select(isStar, float(burstRates[1]), select(isBauble, float(burstRates[2]), float(burstRates[3]))))
    const drift = select(isStrand, float(driftRates[0]), select(isStar, float(driftRates[1]), select(isBauble, float(driftRates[2]), float(driftRates[3]))))
    const distance = reach.mul(float(1).sub(exp(since.mul(rate).negate()))).add(since.mul(drift))
    const sway = select(isStrand.or(isGlint), sin(since.mul(3.3).add(phase)).mul(0.06), float(0))
    const along = cos(angle).mul(distance).add(sway)
    const rawUp = sin(angle).mul(distance).sub(fall.mul(progress.pow(1.6)))
    const up = max(floor.add(size.mul(0.5)), rawUp)
    const center = partyPoint(tangent, normal, along, up, out.mul(float(1).sub(exp(since.mul(-1.8)))).add(0.06))
    // Strands twirl round their middle, stars tumble, baubles rock a little as if they hung.
    const turn = since.mul(spin).add(phase)
    const roll = select(isBauble, sin(turn).mul(0.35), turn)
    const {right, up: screenUp} = screenAxes(roll)
    // A length of tinsel seen turning about itself glints and dims.
    const twirl = cos(since.mul(spin.mul(1.7)).add(phase.mul(2))).toVar()
    const grown = smoothstep(0, 0.12, since).mul(0.7).add(0.3)
    const halfX = size.mul(grown).mul(select(isStrand, float(0.8), float(0.5)))
    const halfY = size.mul(grown).mul(select(isStrand, float(0.2), float(0.5)))
    const corner = vec2(positionGeometry.x, positionGeometry.y).mul(quadRadius * 2)
    const placed = center.add(right.mul(corner.x.mul(halfX))).add(screenUp.mul(corner.y.mul(halfY)))
    const alive = age.greaterThan(0).and(progress.lessThan(1))
    material.positionNode = select(alive, vec3(placed.x, placed.y.max(floor), placed.z), vec3(0, 0, 0))
    const point = uv().sub(0.5).mul(quadRadius * 2)
    const presence = select(alive, smoothstep(0, 0.06, age).mul(smoothstep(1, 0.65, progress)), float(0))
    // How brightly it catches the light as it turns, flashing now and then.
    const flash = sin(turn.mul(1.3).add(phase.mul(3))).mul(0.5).add(0.5).pow(6)
    // 1. A length of tinsel: a thread wriggling along the strand, fine shreds of foil bristling out of it all round, gold, silver, red or green, each shred glinting on its own as the strand twirls.
    const strandHue = select(hue.lessThan(0.45), gold, select(hue.lessThan(0.75), silver, select(hue.lessThan(0.9), red, green)))
    const wriggle = sin(point.x.mul(2.2).add(phase).add(since.mul(spin).mul(0.4))).mul(0.3)
    const offset = point.y.sub(wriggle)
    // the strand’s ends fray off
    const ends = smoothstep(1.1, 0.7, point.x.abs())
    // Fine shreds of foil, each its own length and angle, so the strand looks fluffy rather than ribbed.
    const shredAt = point.x.mul(64).add(offset.abs().mul(14)).add(offset.sign().mul(0.5)).add(phase)
    const shred = shredAt.floor()
    const random = (seed: number) => sin(shred.mul(12.9898).add(seed).add(phase)).mul(43_758.5453).fract()
    const shredLength = random(1.7).pow(0.6).mul(0.8).add(0.2).mul(ends)
    const shredLine = smoothstep(0.5, 0.2, shredAt.fract().sub(0.5).abs())
    const strandInside = shredLength.sub(offset.abs())
    const strandAlpha = coverage(strandInside).mul(shredLine.mul(0.8).add(0.2)).mul(random(4.1).mul(0.3).add(0.7)).add(coverage(float(0.06).sub(offset.abs())).mul(ends)).clamp(0, 1)
    // Each shred is a facet of foil: dark where it faces away, flashing where it catches the light.
    const facet = random(8.3)
    const glint = sin(shred.mul(7.31).add(since.mul(spin).mul(1.3)).add(phase.mul(4))).mul(0.5).add(0.5).pow(10)
    const strandColor = strandHue.mul(facet.pow(2).mul(1.4).add(0.2)).mul(twirl.abs().mul(0.4).add(0.8)).add(warm.mul(glint.mul(3).add(flash.mul(0.4))))
    // 2. A star of polished gold, beveled along the spines of its points, flashing as it tumbles.
    const starInside = starShape(point.mul(1.05))
    const starMask = coverage(starInside)
    const spineSide = sin(atan(point.x, point.y).mul(5).add(Math.PI / 2))
    const bevel = select(spineSide.greaterThan(0), float(1.2), float(0.75))
    const starGlow = exp(starInside.negate().max(0).mul(-7)).mul(starMask.oneMinus()).mul(0.35)
    const starAlpha = starMask.add(starGlow).clamp(0, 1)
    const starColor = mix(goldDeep, gold, bevel.mul(0.5)).mul(bevel).mul(1.3).add(warm.mul(flash.mul(1.5))).mul(starMask).add(gold.mul(starGlow).mul(1.4)).div(starAlpha.max(0.0001))
    // 3. A glass bauble, lacquered red, gold, blue or silver, its gold crown on top, a window of light mirrored on its shoulder.
    const ball = vec2(point.x, point.y.add(0.08))
    const ballInside = float(0.78).sub(ball.length())
    const ballMask = coverage(ballInside)
    const crown = coverage(min(float(0.16).sub(point.x.abs()), float(0.13).sub(point.y.sub(0.82).abs())))
    const baubleHue = select(hue.lessThan(0.4), red, select(hue.lessThan(0.65), gold, select(hue.lessThan(0.85), blue, silver)))
    const shade = ball.y.mul(0.5).add(0.6).clamp(0.25, 1).mul(smoothstep(0.78, 0.4, ball.length()).mul(0.4).add(0.6))
    const window = smoothstep(0.17, 0.08, ball.sub(vec2(-0.28, 0.24)).length()).add(flash.mul(smoothstep(0.35, 0, ball.sub(vec2(0.22, -0.3)).length()).mul(0.5)))
    const baubleAlpha = max(ballMask, crown)
    const baubleColor = mix(baubleHue.mul(shade).add(warm.mul(window.mul(2))), goldDeep.mul(1.2), crown.mul(ballMask.oneMinus()).max(crown.mul(smoothstep(0.62, 0.7, point.y))))
    // 4. A glint of glitter: a point of light with a four-pointed flare that comes and goes.
    const twinkle = sin(since.mul(9).add(phase.mul(6.1))).mul(0.5).add(0.5).pow(3)
    const cross = exp(point.x.abs().mul(6).add(point.y.abs().mul(1.2)).negate()).max(exp(point.y.abs().mul(6).add(point.x.abs().mul(1.2)).negate()))
    const dot = exp(point.dot(point).mul(-4))
    const glintAlpha = max(dot.mul(0.85), cross.mul(twinkle)).clamp(0, 0.95)
    const glintHue = select(hue.lessThan(0.6), gold, select(hue.lessThan(0.8), warm, red))
    const glintColor = mix(glintHue, warm, dot.mul(0.5)).mul(twinkle.mul(1.2).add(1))
    material.colorNode = select(isStrand, strandColor, select(isStar, starColor, select(isBauble, baubleColor, glintColor)))
    const alpha = select(isStrand, strandAlpha, select(isStar, starAlpha, select(isBauble, baubleAlpha, glintAlpha)))
    const insideQuad = smoothstep(quadRadius, quadRadius - 0.15, point.x.abs()).mul(smoothstep(quadRadius, quadRadius - 0.15, point.y.abs()))
    material.opacityNode = alpha.mul(presence).mul(insideQuad)
  }
}
