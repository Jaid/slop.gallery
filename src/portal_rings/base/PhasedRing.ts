import type {F, V2, V3} from '../lib/patterns.ts'
import type {Grain, GrainInputs, Grains} from './Grains.ts'
import type {RingInputs, RingMatter} from './PortalRing.ts'

import {float, mix, select, smoothstep, vec3, vec4} from 'three/tsl'

import {around, noise, ridge, stirred, unit} from '../lib/patterns.ts'
import {bell, circle, coasted} from '../lib/ringNodes.ts'
import PortalRing from './PortalRing.ts'

/** how much bigger the grains are than their designs have them, so the finest reach about a pixel from across the room */
const coarse = 1.7
/** how far a ring that turns into mist has waned by the time it lets go, until which it stands as it is */
const holding = 0.15
/** The fusion’s colors, as plain vectors. */
export type Tints = {
  rim: V3
  swirl: V3
}
/** a point of the glow */
export type Field = Omit<RingInputs, keyof Tints> & Phases & Tints & {
  /** how far beyond its body */
  across: F
  /** the point from the portal’s middle, in radii */
  p: V2
  /** the point where its body always lies at 1 */
  q: V2
  /** how far out that is */
  r: F
}
export type Mote = Omit<GrainInputs, keyof Tints> & Phases & Tints
/** how a ring billows out: `wide` times further to both sides of its body, stirred by eddies as much as `stir` */
type Billowing = {
  stir?: number
  wide?: number
}
type Phases = {
  /** where its body is, in radii: 1 on the rim */
  front: F
  /** how far beyond the rim that is */
  out: F
  /** its age as a share of its life */
  t: F
  /** how far it has vanished in its own way, from 0 to 1, a little before its life ends, or at once as the next shockwave takes over */
  wane: F
}

/** A portal ring with an ending of its own, drawn from its glow, grains or both. */
export default abstract class PhasedRing extends PortalRing {
  /** how far beyond its body its glow reaches at the most, in radii, past which nothing of it has to be worked out */
  protected readonly beyond?: number = undefined
  /** how far it dims the room round its body while it shows, so its light keeps its color on a lit wall */
  protected readonly hush: number = 0.5
  readonly lifetime: number = 1.3
  /** the share of its life it takes until it starts to vanish */
  protected readonly waning: number = 0.42

  /**
   * Where the light at a point was before it billowed out into the air as the ring wanes, wide and soft, the way Kilonova dissolves: drawn there, anything spreads `wide` times further to both sides of its body, stirred by eddies.
   * `air` is how much of it is left, thinning out in drifting patches with soft edges, and `mist` how far it has dissolved, from 0 to 1, by which lines should soften.
   */
  protected billowed({angle, clock, front, rho, wane}: Pick<Field, 'angle' | 'clock' | 'front' | 'rho' | 'wane'>, {stir = 0.22, wide = 0.7}: Billowing = {}) {
    const mist = wane.pow(1.25)
    const eddies = noise(around(angle, 2.1, rho.mul(1.9).sub(mist.mul(1.1)).add(clock.mul(0.15))))
    const curls = noise(around(angle, 6.2, rho.mul(4.3).add(mist.mul(1.6)).add(7.7)))
    const across = rho.sub(front).sub(mist.mul(0.1)).sub(eddies.mul(0.7).add(curls.mul(0.3)).mul(mist).mul(stir)).div(mist.mul(wide).add(1))
    const turned = angle.add(curls.mul(mist).mul(stir).mul(0.5))
    const thinning = mist.mul(1.3)
    const was = across.add(front)
    return {
      across,
      air: smoothstep(thinning.sub(0.62), thinning.sub(0.04), eddies.mul(0.62).add(curls.mul(0.2)).add(0.5)).mul(mist.oneMinus().max(0).pow(0.5)),
      angle: turned,
      mist,
      p: circle(turned, was),
      rho: was,
    }
  }

  protected draw?(field: Field): RingMatter | V3

  /** Where its body was, or will be, so many seconds after it left the rim. */
  protected frontAt(time: F, {speed}: Pick<RingInputs, 'speed'>) {
    return coasted(time.max(0), speed.mul(this.pace), this.reach).add(1)
  }

  glow(inputs: RingInputs) {
    const {angle, rho, strength} = inputs
    const phases = this.phases(inputs)
    const {front} = phases
    const r = rho.div(front)
    const across = rho.sub(front)
    const drawn = this.draw?.({
      ...inputs,
      ...phases,
      across,
      p: circle(angle, rho),
      q: circle(angle, r),
      r,
      rim: inputs.rim.rgb,
      swirl: inputs.swirl.rgb,
    })
    const shown = this.shown(inputs)
    const dimmed = bell(across.add(0.04), 0.34).mul(this.hush).mul(phases.wane.oneMinus()).mul(smoothstep(0.98, 1.22, rho))
    if (!drawn) {
      return {
        cover: dimmed.mul(shown).mul(strength.min(1)),
        light: vec3(0),
      }
    }
    if ('cover' in drawn && 'light' in drawn) {
      const {cover, light} = drawn
      return this.within({
        cover: cover.mul(shown).mul(strength.min(1)),
        light: light.mul(shown).mul(strength.div(2)),
      }, inputs, front)
    }
    return this.within({
      cover: dimmed.mul(shown).mul(strength.min(1)),
      light: drawn.mul(shown).mul(strength.div(2)),
    }, inputs, front)
  }

  /**
   * As `billowed`, for a ring whose own light turns into mist on the way, so the mist keeps the ring’s shape and colors.
   * `thick` is what its light is to be multiplied by: 1 until it lets go, a little after it starts to wane, then drifting banks with fine wisps in them, which are only worked out from then on.
   */
  protected misted(field: Pick<Field, 'age' | 'angle' | 'clock' | 'front' | 'rho' | 'wane'>, billowing?: Billowing) {
    const {age, clock, wane} = field
    const loose = this.billowed({
      ...field,
      wane: wane.sub(holding).div(1 - holding).max(0),
    }, billowing)
    const {angle, mist, rho} = loose
    const wide = stirred(around(angle, 4.6, rho.mul(3.2).sub(clock.mul(0.3)).add(age.mul(0.2))), 0.6, 0.9).toVar()
    const fine = stirred(wide.mul(2.3).add(3.7), 0.6, 0.8)
    const wisps = ridge(noise(wide), 4.5).mul(0.66).add(ridge(noise(fine), 4.5).mul(0.6))
    const banks = unit(noise(wide.mul(0.75).add(9.1)).mul(1.5))
    const thick = mix(float(1), wisps.add(banks.mul(0.34)).mul(1.5), smoothstep(0.02, 0.34, mist))
    return {
      ...loose,
      thick: select(mist.greaterThan(0.02), thick, float(1)).toVar(),
    }
  }

  /** Grains of its own, which come and go along with it, behind what it covers or `over` it. */
  protected swarm(count: number, draw: (mote: Mote) => Grain, sprite?: Grains['sprite'], over = false): Grains {
    return {
      count,
      over,
      draw: inputs => {
        const {solid, ...grain} = draw({
          ...inputs,
          ...this.phases(inputs),
          rim: inputs.rim.rgb,
          swirl: inputs.swirl.rgb,
        })
        const shown = this.shown(inputs)
        return {
          ...grain,
          light: grain.light.mul(shown).mul(inputs.strength.div(2)),
          size: typeof grain.size === 'number' ? grain.size * coarse : grain.size.mul(coarse),
          ...solid === undefined ? {} : {solid: shown.mul(solid).mul(inputs.strength.min(1))},
        }
      },
      sprite,
    }
  }

  /** Works it out only as far out as it reaches. */
  protected within({cover, light}: RingMatter, {rho}: Pick<RingInputs, 'rho'>, front: F): RingMatter {
    if (this.beyond === undefined) {
      return {
        cover,
        light,
      }
    }
    const kept = select(rho.lessThan(front.add(this.beyond)), vec4(light, cover), vec4(0)).toVar()
    return {
      cover: kept.w,
      light: kept.xyz,
    }
  }

  private phases(inputs: Pick<RingInputs, 'age' | 'life' | 'speed' | 'until'>): Phases {
    const {age, life} = inputs
    const out = this.travelled(inputs)
    const t = age.div(life.max(1e-3)).clamp(0, 1)
    return {
      front: out.add(1),
      out,
      t,
      wane: t.sub(this.waning).div(0.97 - this.waning).clamp(0, 1).max(this.ending(inputs)),
    }
  }

  /** It comes up within a frame or two. Whatever its own ending leaves is gone as its life ends or the next shockwave takes over. */
  private shown(inputs: Pick<RingInputs, 'age' | 'life' | 'until'>) {
    return smoothstep(0, 0.025, inputs.age).mul(this.left(inputs, this.lifetime * 0.96)).mul(this.remains(this.ending(inputs)))
  }
}
