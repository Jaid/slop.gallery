import type {Field} from './base/PhasedRing.ts'
import type {RingMatter} from './base/PortalRing.ts'
import type {F, V2} from './lib/patterns.ts'

import {atan, exp, float, floor, fract, hash, mix, select, sin, smoothstep, step, vec2, vec3, vec4} from 'three/tsl'

import PhasedRing from './base/PhasedRing.ts'
import {shifted, spun} from './lib/patterns.ts'
import {bell, turn} from './lib/ringNodes.ts'

/** each orbit: how it leans on the screen, how far it opens toward the viewer and its size */
const orbits = [[0.34, 0.46, 1.2], [-0.78, 0.52, 1.07], [1.46, 0.44, 0.93]] as const
/** how wide an orbit is to both sides, in radii of the ring */
const half = 0.16
/** how many tracks run along each */
const tracks = 7
/** How the orbits sway as they go. */
const swayed = (clock: F, index: number, lean: number, open: number) => ({
  lean: sin(clock.mul(3).add(index * 2)).mul(0.1).add(lean),
  open: sin(clock.mul(2.3).add(index)).mul(0.05).add(open),
})
/** One band over another: the light and what it hides, laid over what was there. */
const over = ({cover, light}: RingMatter, below: RingMatter): RingMatter => ({
  cover: cover.add(below.cover.mul(cover.oneMinus())),
  light: light.add(below.light.mul(cover.oneMinus())),
})
/** A band that circles the portal in a plane of its own, tipped until it looks `open` times as high as wide and leaning on the screen: where along it the point is, in radians, how far out, and whether that is in front of the portal. */
const banded = (p: V2, lean: F, open: F) => {
  const tipped = spun(p, lean.negate())
  const flat = vec2(tipped.x, tipped.y.div(open))
  return {
    isNear: smoothstep(0.012, -0.012, tipped.y),
    reach: flat.length(),
    round: atan(flat.y, flat.x),
  }
}

export default class DysonRing extends PhasedRing {
  readonly description = 'A swarm that catches all the light of a star, as Freeman Dyson imagined one. Its three orbits are belts of seven tracks each, and thousands of packets of light race along them in both directions, bunch up, change lanes and flare where two belts cross. The traffic thins, the last of them run out along dark tracks, and it goes quiet.'
  protected override readonly hush = 0.4
  readonly id = 'dyson'
  override readonly lifetime = 1.3
  override readonly reach = 0.8
  readonly title = 'Dyson'
  protected override readonly waning = 0.45

  protected override draw(field: Field) {
    const bands = orbits.map(([lean, open, size], index) => {
      const tilted = swayed(field.clock, index, lean, open)
      const {isNear, reach, round} = banded(field.q, tilted.lean, tilted.open)
      const across = reach.sub(size).div(half).toVar()
      const {cover, light} = this.band({
        across,
        index,
        round,
      }, field)
      // Nothing of a band has to be worked out beside it.
      const drawn = select(across.abs().lessThan(1.75), vec4(light, cover), vec4(0)).toVar()
      return {
        drawn: {
          cover: drawn.w,
          light: drawn.xyz,
        },
        isNear,
      }
    })
    // The far halves first, from the smallest orbit out, then the near ones the other way round.
    let whole: RingMatter = {
      cover: float(0),
      light: vec3(0),
    }
    const passed = smoothstep(0.98, 1.05, field.rho)
    for (const {drawn, isNear} of bands) {
      const part = isNear.oneMinus().mul(passed)
      whole = over({
        cover: drawn.cover.mul(part),
        light: drawn.light.mul(part).mul(0.62),
      }, whole)
    }
    for (const {drawn, isNear} of bands.toReversed()) {
      whole = over({
        cover: drawn.cover.mul(isNear),
        light: drawn.light.mul(isNear),
      }, whole)
    }
    return whole
  }

  /** What an orbit draws at a point of its own plane: `across` from −1 to 1 over its width, `round` along it. */
  private band({across, index, round}: {
    across: F
    index: number
    round: F
  }, {age, rim, swirl, t, wane}: Field): RingMatter {
    const row = across.mul(0.5).add(0.5).mul(tracks)
    const track = floor(row)
    const own = (salt: number) => hash(track.add(index * 37 + salt * 911 + 2))
    const inBelt = step(0, row).mul(step(row, tracks))
    const off = fract(row).sub(0.5).abs().mul(half * 2 / tracks)
    let traffic: F = float(0)
    let hot: F = float(0)
    // Slow, long packets and quick, short ones share every track.
    for (const [salt, many, pace, long] of [[1, 7, 0.42, 4.2], [2, 13, 0.92, 9]] as const) {
      const hand = own(salt).sub(0.5).sign()
      const runs = age.mul(own(salt + 2).mul(0.6).add(0.7)).mul(pace).mul(hand)
      const place = fract(round.div(turn).add(own(salt + 4)).sub(runs).add(8)).mul(many)
      const packet = floor(place)
      const roll = hash(packet.add(track.mul(211)).add(index * 7919 + salt * 104_729))
      const spot = mix(fract(place), fract(place).oneMinus(), step(hand, 0))
      const head = roll.mul(0.5).add(0.45)
      const lag = head.sub(spot)
      const alive = step(wane.mul(1.15).add(smoothstep(0.24, 0, t).mul(0.9)), hash(packet.add(track.mul(977)).add(salt * 31 + index * 5)))
      const lit = step(0, lag).mul(exp(lag.max(0).mul(-long))).mul(alive).mul(step(0.24, roll))
      traffic = traffic.add(lit)
      hot = hot.add(bell(lag, 0.055).mul(alive).mul(step(0.24, roll)))
    }
    const line = bell(off, 0.0058)
    const halo = bell(off, 0.014)
    const color = mix(swirl.mul(1.25), shifted(swirl, 0.9).mul(1.6), own(8))
    const hubs = bell(fract(round.div(turn).mul(24).add(own(9)).add(8)).sub(0.5), 0.05).mul(step(0.55, own(10)))
    const wires = line.mul(0.17).add(hubs.mul(bell(off, 0.0085)).mul(0.5)).mul(wane.oneMinus().pow(1.4)).mul(smoothstep(0, 0.12, t))
    const rails = bell(across.abs().sub(1.05), 0.028).mul(0.7).mul(wane.oneMinus().pow(1.6)).mul(smoothstep(0, 0.12, t))
    const belt = smoothstep(1.06, 1, across.abs())
    return {
      cover: belt.mul(0.68).mul(wane.oneMinus().pow(1.2)).mul(smoothstep(0, 0.1, t)),
      light: color.mul(traffic.mul(line.mul(2.3).add(halo.mul(0.8)))).add(rim.mul(hot.mul(line.mul(2.6).add(halo.mul(0.9))))).add(color.mul(wires)).mul(inBelt).add(mix(color, rim, 0.45).mul(rails)),
    }
  }
}
