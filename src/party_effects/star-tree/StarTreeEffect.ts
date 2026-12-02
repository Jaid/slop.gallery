import type {PartyOffset, PartySite} from '../lib/partySite.ts'
import type {AudioOutput} from 'procedural-audio'

import EffectSound from '#src/lib/audio/EffectSound.ts'

import PartyEffect from '../base/PartyEffect.ts'
import {around, offsetPosition} from '../lib/partySite.ts'
import {clearance, fading, flight, garland, release, ripple, topper} from './garland.ts'
import StarGarland from './StarGarland.ts'

export default class StarTreeEffect extends PartyEffect {
  readonly duration = release + topper.delay * ripple + fading
  readonly id = 'star-tree'
  readonly title = 'Tree of stars'

  createSprites() {
    return new StarGarland
  }

  /** A quadratic flight stays inside the hull of its three control points; the last drift is straight. Forget the arc once the star is seated and the whole star once it has faded. */
  extent(floor: number, since = 0) {
    const lift = Math.max(0, floor + clearance)
    const raised = ([x, y, z]: PartyOffset, by = lift): PartyOffset => [x, y + by, z]
    return garland.flatMap(({seat, control, delay, loose, radius}) => {
      if (since > release + delay * ripple + fading) {
        return []
      }
      const path = [raised(seat), raised(loose)]
      if (since < delay + flight) {
        path.push([0, 0, 0], raised(control, lift * 0.5))
      }
      return path.flatMap(point => around(point, radius * 1.15).map(([along, height, out]) => [along, Math.max(floor, height), out] as const))
    })
  }

  /** A peal of glass bells climbing with the garland. The high G sounds as the topper seats. */
  sound(output: AudioOutput, site: PartySite) {
    const sound = new EffectSound(output, site.center, {
      brightness: 0.65,
      decay: 0.21,
      length: 1.1,
      wet: 0.2,
    })
    const atTop = topper.delay + flight
    const [x, y, z] = topper.seat
    sound.glide(offsetPosition(site, [x, y + Math.max(0, site.floor - site.center[1] + clearance), z]), sound.now + atTop)
    for (const [at, hz] of [[0.08, 392], [0.37, 587.33], [0.68, 784], [1.12, 659.25], [1.44, 987.77], [atTop, 1568]]) {
      const start = sound.now + at
      sound.tone(start, 1.55, {
        frequency: hz,
        volume: 0.12,
        attack: 0.007,
      })
      sound.tone(start, 0.38, {
        frequency: hz * 2.71,
        volume: 0.036,
      })
    }
    sound.finish(1.1)
  }
}
