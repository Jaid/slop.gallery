import type {LightsSpark} from './flights.ts'
import type {Node} from 'three/webgpu'

import {atan, attribute, cameraPosition, cos, exp, float, int, max, min, mix, mod, modelPosition, positionGeometry, select, sin, smoothstep, uniformArray, uv, varying, vec2, vec3} from 'three/tsl'
import {PlaneGeometry, Vector4} from 'three/webgpu'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'
import {coverage, rgb} from '#src/orbs/lib/fill.ts'

import {cameraRight, cameraUp, partyPoint, screenAxes} from '../lib/billboards.ts'
import EffectSprites, {instanceAttribute} from '../lib/EffectSprites.ts'
import {bulbBehind, bulbCount, bulbSpacing, dissolveJitter, dissolveWaves, jingleBellsTune, lightsTiming, lightTree, pathLength, pathSamples, pathStep, quarter, songStart, sparkFall, starRadius, waveSpeed} from './flights.ts'

type Float = Node<'float'>

/** what an instance draws, which its first attribute holds */
const kinds = {
  wire: 0,
  bulb: 1,
  star: 2,
  spark: 3,
  flash: 4,
} as const
/** how far apart the ends of the straight pieces the wire is drawn in lie along it, in meters: two between every two bulbs */
const wireStep = bulbSpacing / 2
/** how thick the wire is, in meters */
const wireWidth = 0.006
/** how long a bulb is from where it sits on the wire to its tip, about, in meters */
const bulbLength = 0.085
/** how far apart along the wire the two points lie that tell which way it runs at a bulb, in meters */
const bend = 0.02
/** how far a bulb leans to its side at most, in radians */
const bulbLean = 0.45
/** how bright the bulbs and the wire on the far side of the tree are, against those facing the camera, so the spiral reads as winding round it */
const farSide = 0.3
/** how many bulbs apart the bands of light chasing up the string run */
const chaseRun = 14
/** how long a bulb takes to burst once the dissolve reaches it, in seconds, and the star once it is the last left */
const bursting = {
  bulb: 0.16,
  star: 0.08,
} as const
/** how long the star swells and brightens, spinning up ever faster, before it bursts, in seconds */
const starCharge = 0.3
/** how long a burning ember glows on the wire where the dissolve eats it away, about, in seconds */
const emberLife = 0.035
/** how far the quad of each kind reaches in its own units to either side of its middle: the wire’s along it, in its lengths, a bulb’s in bulb lengths with room for its glow, the star’s in its radii with room for its rays, a spark’s and a flash’s in half their size */
const halfWidths = {
  wire: 0.5,
  bulb: 1.6,
  star: 3.4,
  spark: 1.3,
  flash: 1,
} as const
/** where the quad of each kind reaches in its own units from its middle line down, across the wire, with room for the glow of its embers, or the way a bulb sticks out from it */
const bottoms = {
  wire: -4,
  bulb: -1,
  star: -3.4,
  spark: -1.3,
  flash: -1,
} as const
/** and up */
const tops = {
  wire: 4,
  bulb: 2.2,
  star: 3.4,
  spark: 1.3,
  flash: 1,
} as const
const red = rgb(christmasColors.red)
const amber = rgb(christmasColors.amber)
const green = rgb(christmasColors.green)
const blue = rgb(christmasColors.blue)
const gold = rgb(christmasColors.gold)
const goldDeep = rgb(christmasColors.goldDeep)
const warm = rgb(christmasColors.warm)
const fir = rgb(christmasColors.fir)
const snow = rgb(christmasColors.snow)
/** The inside of a five-pointed star of unit radius, pointing up, positive within it, in its own units, and on which side of its point’s spine the point lies. */
function starShape(point: Node<'vec2'>) {
  const sector = Math.PI * 2 / 5
  const angle = atan(point.x, point.y)
  const within = mod(angle.add(sector / 2), sector).sub(sector / 2)
  const folded = vec2(within.abs().sin(), within.cos()).mul(point.length())
  // the edge from a point’s tip to the notch beside it, whose normal points in
  const [notchX, notchY] = [Math.sin(sector / 2) * 0.42, Math.cos(sector / 2) * 0.42]
  const length = Math.hypot(notchX, notchY - 1)
  const inward = vec2((notchY - 1) / length, -notchX / length)
  return {
    inside: folded.sub(vec2(0, 1)).dot(inward),
    side: within,
  }
}
/** The value of `values` for what the instance draws, by its kind. */
function byKind<Value extends Node>(kind: Float, values: Record<keyof typeof kinds, Value | number>): Value {
  const node = (value: Value | number) => (typeof value === 'number' ? float(value) : value) as Value
  return select(kind.lessThan(0.5), node(values.wire), select(kind.lessThan(1.5), node(values.bulb), select(kind.lessThan(2.5), node(values.star), select(kind.lessThan(3.5), node(values.spark), node(values.flash))))) as Value
}

/**
 * A string of fairy lights winding itself up into a Christmas tree round its origin, the Christmas Orb’s party effect: a golden star shoots out of the origin trailing glitter and leads a string of red, amber, green and blue bulbs down and round and round an unseen cone up to its top, each bulb lighting up as it comes out; the star crowns the tree with a flash, a flash of light runs down the string, bands of light chase up the spiral in time with “Jingle Bells” while the tree turns, the long last note lights it all up with a shower of glitter, and then the tree dissolves from its foot up: the wire burns away in glowing embers, every bulb flares and bursts into motes of its color that float up off the turning tree, and the star, left last, swells, spins up and bursts in a flash of glitter as the note ends.
 * Animated in one instanced draw on the GPU: the wire in straight pieces between the bulbs, the bulbs, the star and the sparks, each quad flat in the view, all along the path `flights.ts` lays out.
 */
export default class WindingLights extends EffectSprites {
  constructor(sparks: ReadonlyArray<LightsSpark>) {
    const geometry = new PlaneGeometry(1, 1)
    // The wire’s pieces come first, so the bulbs, the star and the sparks draw over it. It runs on past the last bulb into the origin, like the lead of a string of lights plugged in there.
    const wires = Array.from({length: Math.ceil(pathLength / wireStep)}, (_, index) => ({
      role: [kinds.wire, index * wireStep, 0, 0],
      timing: [0, 0, 0, 0],
      flight: [0, 0, 0, 0],
    }))
    const bulbs = Array.from({length: bulbCount}, (_, index) => ({
      role: [kinds.bulb, bulbBehind(index), index % 4, index * 0.618034 % 1 * Math.PI * 2],
      // each stands up off the wire, leaning a little its own way
      timing: [0, 0, bulbLength, Math.sin(index * 2.399963) * bulbLean],
      flight: [0, 0, 0, 0],
    }))
    const star = {
      role: [kinds.star, 0, 0, 0],
      timing: [0, 0, starRadius, 0],
      flight: [0, 0, 0, 0],
    }
    const flying = sparks.map(({above, delay, flash, gravity, hue, life, phase, size, spawn, velocity}) => ({
      role: [flash ? kinds.flash : kinds.spark, spawn, hue, phase],
      timing: [delay, life, size, gravity],
      flight: [...velocity, above],
    }))
    const instances = [...wires, ...bulbs, star, ...flying]
    instanceAttribute(geometry, 'lightsRole', instances.map(({role}) => role))
    instanceAttribute(geometry, 'lightsTiming', instances.map(({timing}) => timing))
    instanceAttribute(geometry, 'lightsFlight', instances.map(({flight}) => flight))
    super('party-lights', geometry, instances.length)
    const {material} = this
    const {clock, floor, normal, tangent} = this.uniforms
    const role = attribute<'vec4'>('lightsRole', 'vec4')
    const timing = attribute<'vec4'>('lightsTiming', 'vec4')
    const flight = attribute<'vec4'>('lightsFlight', 'vec4')
    const [kind, behind, hue, phase] = [role.x, role.y, role.z, role.w]
    // A bulb’s fourth number is how far it leans, a spark’s how strongly it is pulled down.
    const [delay, life, size, lean] = [timing.x, timing.y, timing.z, timing.w]
    const [winding, crowned] = lightsTiming.winding
    const [dissolving, burst] = lightsTiming.dissolving
    // As `flights.ts` has them.
    const samples = Array.from({length: pathSamples.length / 4}, (_, index) => {
      const sample = new Vector4
      return sample.fromArray(pathSamples, index * 4)
    })
    const path = uniformArray(samples, 'vec4')
    const lift = floor.add(lightTree.clearance - lightTree.base).max(0)
    const headAt = (seconds: Float) => {
      const out = seconds.sub(winding).div(crowned - winding).clamp(0, 1).oneMinus()
      return out.mul(out).oneMinus().mul(pathLength)
    }
    const spinAt = (seconds: Float) => {
      const since = seconds.sub(crowned).max(0)
      return since.sub(exp(since.mul(-3)).oneMinus().div(3)).mul(lightTree.spin)
    }
    const pathAt = (along: Float) => {
      const position = along.max(0).div(pathStep).min(samples.length - 1.001)
      const index = position.floor()
      const first = int(index)
      return mix(path.element(first) as unknown as Node<'vec4'>, path.element(first.add(1)) as unknown as Node<'vec4'>, position.sub(index))
    }
    const stringAt = (along: Float, spin: Float) => {
      const point = pathAt(along)
      const turn = spin.mul(point.w)
      const fromAxis = point.z.sub(lightTree.axis)
      return partyPoint(tangent, normal, point.x.mul(cos(turn)).sub(fromAxis.mul(sin(turn))), point.y.add(lift.mul(point.w)), point.x.mul(sin(turn)).add(fromAxis.mul(cos(turn))).add(lightTree.axis))
    }
    /** seconds after the burst that the point of the string `along` meters from the origin dissolves, `up` meters above the origin, unlifted, as `dissolution` has it */
    const dissolveAt = (along: Float, up: Float) => {
      const height = up.sub(lightTree.base).div(lightTree.top + lightTree.crown - lightTree.base).clamp(0, 1)
      const lateness = dissolveWaves.reduce<Float>((sum, [rate, start]) => sum.add(sin(along.mul(rate).add(start)).mul(0.25)), float(0.5))
      return height.mul(burst - dissolving - dissolveJitter).add(lateness.mul(dissolveJitter)).add(dissolving)
    }
    const isWire = kind.lessThan(0.5)
    const isBulb = kind.greaterThan(0.5).and(kind.lessThan(1.5))
    const isSpark = kind.greaterThan(2.5)
    const head = headAt(clock)
    const spin = spinAt(clock)
    // How far behind the star along the path the wire’s piece, the bulb or the star itself is, or where a spark was thrown off.
    const along = head.sub(behind)
    const firstAlong = select(isSpark, behind, select(isBulb, along.add(bend), along))
    const secondAlong = select(isSpark, behind, select(isWire, along.sub(wireStep), along.sub(bend)))
    const turned = select(isSpark, spinAt(delay), spin)
    const first = stringAt(firstAlong, turned)
    const second = stringAt(secondAlong, turned)
    // Which way the wire runs in the view, toward the string’s end, and across it.
    const chord = second.sub(first)
    const flat = vec2(chord.dot(cameraRight), chord.dot(cameraUp)).add(vec2(1e-6, 0))
    const flatLength = flat.length()
    const lengthwise = cameraRight.mul(flat.x).add(cameraUp.mul(flat.y)).div(flatLength)
    const crosswise = cameraUp.mul(flat.x).sub(cameraRight.mul(flat.y)).div(flatLength)
    const onWire = first.add(second).mul(0.5)
    // How much the wire and the bulbs on it face the camera across the tree’s axis, rather than lie on its far side.
    const axisPoint = partyPoint(tangent, normal, 0, onWire.y, lightTree.axis)
    const fromAxis = onWire.sub(axisPoint)
    const toCamera = cameraPosition.sub(modelPosition.add(axisPoint))
    const facing = fromAxis.dot(vec3(toCamera.x, 0, toCamera.z)).div(fromAxis.length().mul(vec2(toCamera.x, toCamera.z).length()).max(1e-4))
    // Only as much as it belongs to the tree: the lead into the origin has no far side.
    const nearness = mix(float(1), mix(float(farSide), float(1), smoothstep(-0.7, 0.7, facing)), smoothstep(0.7, 1, pathAt(along).w))
    // A spark, thrown off where its path was then, slowed by the air and sinking, or rising, as `sparkOffset` flies it.
    const sparkAge = clock.sub(delay)
    const sparkSince = sparkAge.max(0)
    const flown = exp(sparkSince.mul(-sparkFall.drag)).oneMinus().div(sparkFall.drag)
    const thrown = first.add(vec3(0, flight.w, 0)).add(partyPoint(tangent, normal, flight.x, flight.y, flight.z).mul(flown)).sub(vec3(0, 1, 0).mul(lean.mul(0.5).mul(sparkSince.mul(sparkSince))))
    const spark = vec3(thrown.x, thrown.y.max(floor.add(size.mul(0.5))), thrown.z)
    // Things on the string swell out of the origin as they come out of it.
    const outOfOrigin = smoothstep(0, 0.15, along)
    // How long ago the dissolve reached a bulb, negative until it does: it brightens as the dissolve comes, flares up white hot as it gets there, swelling, and bursts.
    const bulbBurnt = clock.sub(dissolveAt(along, pathAt(along).y))
    const flaring = exp(bulbBurnt.div(0.06).pow2().negate())
    const burstingBulb = smoothstep(-0.1, 0, bulbBurnt).mul(0.35).add(1).mul(smoothstep(bursting.bulb, 0.02, bulbBurnt))
    // The star, left last, swells and brightens, spinning up ever faster, and bursts.
    const charge = smoothstep(burst - starCharge, burst, clock)
    const burstingStar = charge.mul(0.35).add(1).mul(smoothstep(burst + bursting.star, burst, clock))
    // The star spins as it shoots out, easing upright as it crowns the tree, and spins up again before it bursts.
    const roll = select(clock.lessThan(crowned), clock.sub(crowned).pow2().mul(4), clock.sub(burst - starCharge).max(0).pow2().mul(-20))
    const starAxes = screenAxes(roll)
    const flatAxes = screenAxes(phase)
    const bulbAxes = screenAxes(lean)
    const xAxis = byKind(kind, {
      wire: lengthwise,
      bulb: bulbAxes.right,
      star: starAxes.right,
      spark: flatAxes.right,
      flash: flatAxes.right,
    })
    const yAxis = byKind(kind, {
      wire: crosswise,
      bulb: bulbAxes.up,
      star: starAxes.up,
      spark: flatAxes.up,
      flash: flatAxes.up,
    })
    const anchor = byKind(kind, {
      wire: first,
      bulb: onWire,
      star: first.add(vec3(0, starRadius * 0.9, 0)),
      spark,
      flash: spark,
    })
    // how many meters one of its own units is
    const flashGrowth = smoothstep(0, 0.06, sparkSince).mul(0.5).add(0.5)
    const unit = byKind(kind, {
      wire: wireWidth,
      bulb: size.mul(outOfOrigin).mul(nearness.mul(0.3).add(0.7)).mul(burstingBulb),
      star: size.mul(smoothstep(0, 0.015, head)).mul(burstingStar),
      spark: size.mul(0.5),
      flash: size.mul(0.5).mul(flashGrowth),
    })
    const halfWidth = byKind<Float>(kind, halfWidths)
    const bottom = byKind<Float>(kind, bottoms)
    const top = byKind<Float>(kind, tops)
    const corner = vec2(positionGeometry.x, positionGeometry.y)
    const across = yAxis.mul(mix(bottom, top, corner.y.add(0.5)).mul(unit))
    // The wire’s piece reaches from one end to the other, a little past both so the pieces meet; everything else spreads round its anchor.
    const lengthShare = corner.x.mul(1.06).add(0.5)
    const placed = select(isWire, first.add(chord.mul(lengthShare)), anchor.add(xAxis.mul(corner.x.mul(2).mul(halfWidth).mul(unit)))).add(across)
    // The string is gone once it has dissolved, every bulb once it has burst, the star last.
    const lasting = select(isBulb, bulbBurnt.lessThan(bursting.bulb), clock.lessThan(burst + bursting.star))
    const shown = select(isSpark, sparkAge.greaterThan(0).and(sparkAge.lessThan(life)), along.greaterThan(0).and(lasting))
    material.positionNode = select(shown, placed, vec3(0, 0, 0))
    // Where along the string each end of the wire’s piece lies, and how high, which the dissolve eats it away by.
    const cornerAlong = along.sub(lengthShare.mul(wireStep))
    const wireAlong = varying(cornerAlong)
    const wireUp = varying(pathAt(cornerAlong).y)
    // How brightly a bulb shines: lit with a flash as it comes out of the origin, as `emergence` has it, flashing again as the flash of light the star crowns the tree with runs down the string, then mostly dark while bands of light chase up the spiral two bulbs an eighth note, all of them up at once for the long last note, pulsing on every note before the chase, flaring up as it bursts, and dimmer on the far side of the tree.
    const comingOut = clock.sub(float(1).sub(float(1).sub(behind.div(pathLength)).max(0).sqrt()).mul(crowned - winding).add(winding))
    const switching = exp(comingOut.max(0).mul(-5))
    const wave = exp(clock.sub(behind.div(waveSpeed).add(crowned)).abs().mul(-30))
    const eighths = clock.sub(songStart).div(quarter / 2)
    const step = eighths.floor().add(smoothstep(0, 0.35, eighths.fract()))
    const chase = cos(behind.div(bulbSpacing).add(step.mul(2)).mul(Math.PI * 2 / chaseRun)).mul(0.5).add(0.5).pow(8)
    const chasing = smoothstep(crowned, crowned + 0.25, clock).mul(smoothstep(lightsTiming.glowing, lightsTiming.glowing + 0.12, clock).oneMinus())
    const glowing = smoothstep(lightsTiming.glowing, lightsTiming.glowing + 0.1, clock)
    const lastNote = jingleBellsTune.reduce<Float>((latest, {at}) => select(clock.greaterThanEqual(at), float(at), latest), float(-100))
    const note = exp(clock.sub(lastNote).mul(-7))
    const twinkle = sin(clock.mul(6).add(phase.mul(7))).mul(mix(float(0.08), float(0.01), chasing))
    const bulbGlow = mix(float(0.85), float(0.02), chasing).add(twinkle).add(chase.mul(chasing).mul(3.6)).add(note.mul(mix(float(0.4), float(0.15), chasing))).add(glowing.mul(2.2)).add(wave.mul(3)).add(switching.mul(2.4)).add(flaring.mul(4.5)).mul(nearness)
    // The star shines as it leads the string out, blazes up as it crowns the tree, pulses on every note from then on and blazes up again before it bursts.
    const ignited = smoothstep(crowned - 0.05, crowned, clock)
    const starGlow = float(1).add(exp(clock.sub(crowned).max(0).mul(-4)).mul(ignited).mul(3)).add(note.mul(ignited).mul(0.7)).add(glowing.mul(0.6)).add(charge.mul(charge).mul(3.5))
    const sparkPresence = smoothstep(0, 0.04, sparkAge).mul(smoothstep(life, life.mul(0.55), sparkAge))
    const glow = varying(byKind(kind, {
      wire: nearness,
      bulb: bulbGlow,
      star: starGlow,
      spark: sparkPresence,
      flash: exp(sparkSince.div(life).mul(-3)).mul(smoothstep(0, 0.03, sparkAge)),
    }))
    const point = vec2(mix(halfWidth.negate(), halfWidth, uv().x), mix(bottom, top, uv().y))
    // 1. The wire, dark green, its middle catching a little of the bulbs’ light, eaten away by the dissolve in pieces, glowing embers burning where it goes.
    const wireBurnt = clock.sub(dissolveAt(wireAlong, wireUp))
    const ember = exp(wireBurnt.add(emberLife * 0.3).div(emberLife).pow2().negate())
    const hot = mix(gold, warm, 0.5).mul(5)
    const wireBodyAlpha = coverage(float(0.5).sub(point.y.abs())).mul(glow.mul(0.4).add(0.45).max(ember)).mul(smoothstep(0, -0.02, wireBurnt))
    const wireBody = mix(fir.mul(0.3).add(warm.mul(exp(point.y.div(0.22).pow2().negate()).mul(0.05))), hot, ember)
    const emberAlpha = exp(point.y.div(1.6).pow2().negate()).mul(ember).mul(0.9).mul(wireBodyAlpha.oneMinus())
    const wireAlpha = wireBodyAlpha.add(emberAlpha)
    const wireColor = wireBody.mul(wireBodyAlpha).add(hot.mul(emberAlpha)).div(wireAlpha.max(1e-4))
    // 2. A bulb, a little flame of colored glass on its dark green socket, its filament glowing white hot in it, a window mirrored on its shoulder, in a glow of its own color.
    // Red glows as brightly as the others, though it is darker as a color.
    const bulbHue = select(hue.lessThan(0.5), red.mul(1.7), select(hue.lessThan(1.5), amber, select(hue.lessThan(2.5), green, blue)))
    const fromGlass = point.sub(vec2(0, 0.55))
    const taper = fromGlass.y.max(0).mul(0.75).add(1)
    const roundness = vec2(fromGlass.x.mul(taper).div(0.25), fromGlass.y.div(select(fromGlass.y.greaterThan(0), float(0.55), float(0.36)))).length()
    const glassAlpha = coverage(roundness.oneMinus().mul(0.25)).mul(0.92)
    const core = roundness.oneMinus().max(0).sqrt()
    const filament = exp(point.x.div(0.045).pow2().add(point.y.sub(0.5).div(0.11).pow2()).negate())
    const window = smoothstep(0.09, 0.03, point.sub(vec2(-0.08, 0.72)).length())
    const glassColor = bulbHue.mul(glow.mul(core.mul(1.6).add(0.5)).add(0.02)).add(warm.mul(filament.mul(glow).mul(1.6))).add(snow.mul(window.mul(glow.mul(0.12).add(0.06))))
    const socketAlpha = coverage(min(float(0.14).sub(point.x.abs()), float(0.19).sub(point.y.sub(0.09).abs())))
    const socketColor = fir.mul(0.35).add(bulbHue.mul(glow.mul(0.06))).add(vec3(0.02).mul(smoothstep(0.02, 0.1, point.x.add(0.06).abs()).oneMinus()))
    const fromCenter = point.sub(vec2(0, 0.6)).length()
    const haloAlpha = exp(fromCenter.mul(-2.6)).mul(smoothstep(1.55, 0.9, fromCenter)).mul(glow.div(glow.add(1.5))).mul(0.55)
    const haloColor = bulbHue.mul(2.2)
    const underAlpha = socketAlpha.add(haloAlpha.mul(socketAlpha.oneMinus()))
    const under = socketColor.mul(socketAlpha).add(haloColor.mul(haloAlpha).mul(socketAlpha.oneMinus()))
    const bulbAlpha = glassAlpha.add(underAlpha.mul(glassAlpha.oneMinus()))
    const bulbColor = glassColor.mul(glassAlpha).add(under.mul(glassAlpha.oneMinus())).div(bulbAlpha.max(1e-4))
    // 3. The star, polished gold beveled along the spines of its points, in a warm glow, throwing rays once it crowns the tree.
    const {inside: starInside, side: starSide} = starShape(point)
    const starMask = coverage(starInside)
    const radius = point.length()
    const bevel = select(starSide.greaterThan(0), float(1.25), float(0.7)).mul(smoothstep(0.55, 0, radius).mul(0.5).add(0.8))
    const starBody = mix(goldDeep, gold, bevel.mul(0.5)).mul(bevel).mul(glow.mul(0.9).add(0.4)).add(warm.mul(smoothstep(0.3, 0, radius).mul(glow).mul(0.8)))
    const outside = starInside.negate().max(0)
    const angle = atan(point.x, point.y)
    const rays = cos(angle.mul(4).add(clock.mul(0.8))).abs().pow(24).mul(exp(radius.mul(-1.2))).mul(0.55).add(exp(point.x.abs().mul(26).add(point.y.abs().mul(1.4)).negate()).max(exp(point.y.abs().mul(26).add(point.x.abs().mul(1.4)).negate())).mul(0.6))
    const fade = smoothstep(3.4, 2.4, radius)
    const starHalo = exp(outside.mul(-4)).mul(0.5).add(rays.mul(ignited)).mul(glow.div(glow.add(1))).mul(starMask.oneMinus()).mul(fade).clamp(0, 1)
    const starAlpha = starMask.add(starHalo.mul(starMask.oneMinus()))
    const starColor = starBody.mul(starMask).add(mix(gold, warm, 0.5).mul(2).mul(starHalo).mul(starMask.oneMinus())).div(starAlpha.max(1e-4))
    // 4. A spark of glitter, a point of light with a four-pointed flare that twinkles, gold, red, green, blue or warm white.
    const twinkling = sin(clock.mul(11).add(phase.mul(6.1))).mul(0.5).add(0.5).pow(2)
    const flare = exp(point.x.abs().mul(6).add(point.y.abs().mul(1.2)).negate()).max(exp(point.y.abs().mul(6).add(point.x.abs().mul(1.2)).negate()))
    const dot = exp(point.dot(point).mul(-5))
    const sparkAlpha = max(dot.mul(0.9), flare.mul(twinkling.mul(0.7).add(0.3))).clamp(0, 0.95).mul(glow)
    const sparkHue = select(hue.lessThan(0.3), gold, select(hue.lessThan(0.5), red, select(hue.lessThan(0.7), green, select(hue.lessThan(0.85), blue, warm))))
    const sparkColor = mix(sparkHue, warm, dot.mul(0.5)).mul(twinkling.add(1.6).mul(1.6))
    // 5. A flash, a soft burst of warm light with fine rays, swelling and fading where it is.
    const flashAlpha = exp(radius.mul(radius).mul(-5)).add(cos(angle.mul(6)).abs().pow(30).mul(exp(radius.mul(-2.5))).mul(0.6)).mul(smoothstep(1, 0.75, radius)).mul(glow).clamp(0, 1)
    const flashColor = mix(gold, warm, 0.6).mul(5)
    material.colorNode = byKind(kind, {
      wire: wireColor,
      bulb: bulbColor,
      star: starColor,
      spark: sparkColor,
      flash: flashColor,
    })
    material.opacityNode = byKind(kind, {
      wire: wireAlpha,
      bulb: bulbAlpha,
      star: starAlpha,
      spark: sparkAlpha,
      flash: flashAlpha,
    })
  }
}
