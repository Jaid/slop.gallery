import type {CarolBell} from './score.ts'
import type {Node} from 'three/webgpu'

import {atan, attribute, cameraPosition, cross, float, Fn, If, mix, modelPosition, positionGeometry, select, smoothstep, uv, varying, vec2, vec3, vec4} from 'three/tsl'
import {PlaneGeometry} from 'three/webgpu'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'
import {coverage, rgb} from '#src/orbs/lib/fill.ts'

import {cameraUp, partyPoint, screenAxes} from '../lib/billboards.ts'
import EffectSprites, {instanceAttribute} from '../lib/EffectSprites.ts'
import bellFace from './bellFace.ts'
import {cadence, carillonDone, echoRadius, flight, knotHeight, lowestInk} from './score.ts'

// Draw back to front: the engravings, the ribbon threaded through the bows, then the bells.
const [crystalPart, ribbonPart, bellPart] = [0, 1, 2] as const
/** Light runs along the six engraved spines and forks of a crystal and winks out in a spark at each tip. */
function crystal(p: Node<'vec2'>, progress: Node<'float'>) {
  const sector = Math.PI / 3
  const radius = p.length()
  const angle = atan(p.x, p.y).add(sector / 2).mod(sector).sub(sector / 2).abs()
  const side = angle.sin().mul(radius)
  const up = angle.cos().mul(radius)
  const rib = float(0.014).sub(side).min(float(0.83).sub(up))
  const fork = (at: number, length: number) => float(0.012).sub(up.sub(at).sub(side).abs().mul(Math.SQRT1_2)).min(float(length).sub(side))
  const finial = float(0.055).sub(up.sub(0.82).abs()).sub(side.mul(2))
  const inside = rib.max(fork(0.36, 0.17)).max(fork(0.56, 0.13)).max(finial)
  const front = progress.oneMinus().pow(3).oneMinus().mul(0.94)
  const lit = inside.min(front.sub(radius))
  const core = coverage(lit)
  const halo = lit.min(0).mul(39).exp().mul(0.38)
  const spark = vec2(side, up.sub(front.min(0.82))).div(vec2(0.034, 0.055)).lengthSq().negate().exp()
  const warm = rgb(christmasColors.warm)
  const color = mix(rgb(christmasColors.amber), warm, core.mul(0.64)).add(warm.mul(spark))
  const fade = smoothstep(0.34, 1, progress).oneMinus().mul(smoothstep(0, 0.08, progress))
  return vec4(color.mul(1.45), core.max(halo).max(spark).mul(fade).mul(smoothstep(0.94, 1, radius).oneMinus()))
}

/** Eight bell faces with their echoes and seven swags of ribbon between their bows, all in one instanced draw. */
export default class RingingBells extends EffectSprites {
  constructor(choir: ReadonlyArray<CarolBell>) {
    // The segments across each quad let the ribbon sag and twist between two moving knots.
    const geometry = new PlaneGeometry(1, 1, 16)
    const parts = [crystalPart, ribbonPart, bellPart].flatMap(kind => (kind === ribbonPart ? choir.slice(0, -1) : choir).map((bell, i) => ({
      bell,
      next: choir[i + 1] ?? bell,
      kind,
    })))
    instanceAttribute(geometry, 'bellSeat', parts.map(({bell}) => [...bell.seat, bell.size]))
    instanceAttribute(geometry, 'bellCue', parts.map(({bell}) => [bell.enter, bell.strike, bell.hand, Number(bell.harmonizes)]))
    instanceAttribute(geometry, 'bellNeighbor', parts.map(({next}) => [...next.seat, next.size]))
    instanceAttribute(geometry, 'bellPart', parts.map(({kind, next}) => [kind, next.enter, next.strike]))
    super('party-carillon', geometry, parts.length)
    this.material.forceSinglePass = true
    const seat = attribute<'vec4'>('bellSeat', 'vec4')
    const cue = attribute<'vec4'>('bellCue', 'vec4')
    const part = attribute<'vec3'>('bellPart', 'vec3')
    const {clock, floor, normal, tangent} = this.uniforms
    const [echo, ribbon] = [part.x.equal(crystalPart), part.x.equal(ribbonPart)]
    const hand = cue.z
    const chord = cue.w.greaterThan(0.5).and(clock.greaterThanEqual(cadence))
    const since = clock.sub(select(chord, float(cadence), cue.y))
    const crystalTime = since.div(flight.echo).clamp()
    const home = smoothstep(cadence + flight.ringing, carillonDone, clock).oneMinus()
    const travel = (enter: Node<'float'>) => smoothstep(0, flight.opening, clock.sub(enter)).mul(home)
    // The same quadratic and floor clearance as bellExtent. The sprite grows with its travel, so it fits above even a floor-level origin all the way.
    const pivotAt = (spot: Node<'vec4'>, t: Node<'float'>) => {
      const bow = t.mul(t.oneMinus()).mul(2)
      const up = mix(floor.max(0), spot.y.add(floor.sub(lowestInk).max(0)), t).add(bow.mul(flight.lift))
      return partyPoint(tangent, normal, spot.x.mul(t), up, spot.z.mul(t).add(bow.mul(flight.out)))
    }
    const open = travel(cue.x)
    const pivot = pivotAt(seat, open)
    // Anticipation, contact, recoil. The clapper arrives at the lip on the very frame that sounds the note; the shell keeps rocking after it.
    const stroke = (age: Node<'float'>) => {
      const elapsed = age.max(0)
      const ring = elapsed.mul(-2.8).exp()
      const windup = smoothstep(-0.23, 0, age).mul(Math.PI).sin().mul(-0.28)
      return vec2(windup.add(elapsed.mul(12).sin().mul(ring).mul(0.76)), smoothstep(-0.17, 0, age).mul(elapsed.mul(13).cos()).mul(ring))
    }
    const motion = stroke(clock.sub(cue.y)).add(stroke(clock.sub(cadence)).mul(cue.w))
    const swing = motion.x.add(open.mul(open.oneMinus()).mul(1.56)).mul(hand)
    const clapper = motion.y.clamp(-1, 1).mul(hand).mul(0.5)
    const accent = since.max(0).mul(-2.8).exp().mul(since.step(0))
    const twist = uv().x.mul(Math.PI * 1.6).add(cue.y.mul(2)).add(clock.mul(1.2)).cos()
    this.material.positionNode = Fn(() => {
      const placed = vec3(0).toVar()
      If(ribbon, () => {
        const nextOpen = travel(part.y)
        const span = pivotAt(attribute<'vec4'>('bellNeighbor', 'vec4'), nextOpen).sub(pivot)
        const t = uv().x
        const slack = open.min(nextOpen)
        // Both the swag and its width fit well inside the clearance already framing its two ends.
        const dip = normal.mul(0.06).add(vec3(0, -0.1, 0)).mul(slack)
        const center = pivot.add(span.mul(t)).add(dip.mul(t.mul(t.oneMinus()).mul(4)))
        const along = span.add(dip.mul(t.mul(-8).add(4)))
        const across = cross(cameraPosition.sub(modelPosition.add(center)), along)
        const width = twist.abs().mul(0.023).add(0.007).mul(slack)
        placed.assign(center.add(across.div(across.length().max(1e-6)).mul(positionGeometry.y.mul(2)).mul(width)))
      }).Else(() => {
        const unit = seat.w.mul(open)
        const axes = screenAxes(select(echo, crystalTime.mul(0.28).add(cue.y.mul(0.33)).mul(hand), swing))
        const echoScale = crystalTime.mul(0.32).add(0.68).mul(select(chord, float(echoRadius * 0.81), float(echoRadius)))
        const scale = select(echo, echoScale, float(1)).mul(unit)
        const anchor = pivot.sub(select(echo, cameraUp, axes.up).mul(unit.mul(knotHeight)))
        const corner = positionGeometry.xy.mul(2)
        const quad = anchor.add(axes.right.mul(corner.x.mul(scale))).add(axes.up.mul(corner.y.mul(scale)))
        const visible = echo.not().or(since.greaterThan(0).and(since.lessThan(flight.echo)))
        placed.assign(select(visible, quad, vec3(0)))
      })
      return placed
    })()
    const p = uv().mul(2).sub(1)
    this.material.colorNode = Fn(() => {
      const ink = vec4().toVar()
      If(echo, () => {
        ink.assign(crystal(p, varying(crystalTime)))
      }).ElseIf(ribbon, () => {
        // A bead of light passes from bell to bell, arriving just as the next clapper strikes.
        const beat = clock.sub(cue.y).div(part.z.sub(cue.y).max(0.01))
        const pulse = uv().x.sub(beat).mul(8).pow2().negate().exp()
        const silk = mix(rgb(christmasColors.burgundy), rgb(christmasColors.red), varying(twist).mul(0.42).add(0.5))
        const sewn = mix(silk, rgb(christmasColors.gold), coverage(p.y.abs().sub(0.66)))
        ink.assign(vec4(sewn.add(rgb(christmasColors.warm).mul(pulse.mul(0.88))), 1))
      }).Else(() => {
        ink.assign(bellFace(p, hand, varying(swing), varying(clapper), varying(accent)))
      })
      return vec4(ink.rgb, ink.a.mul(varying(smoothstep(0, 0.16, open))))
    })()
  }
}
