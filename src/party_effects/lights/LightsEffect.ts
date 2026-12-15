import type {PartySite} from '../lib/partySite.ts'
import type {AudioOutput} from 'procedural-audio'

import PartyEffect from '../base/PartyEffect.ts'
import {around} from '../lib/partySite.ts'
import {bulbReach, headDistance, lightsDone, lightsSparks, lightsTiming, pathLength, sparkOffset, starRadius, stringPoint} from './flights.ts'
import playJingleBells, {room} from './jingleBells.ts'
import WindingLights from './WindingLights.ts'

/** seconds between the moments `extent` samples */
const extentStep = 0.25
/** how far round the tree’s axis `extent` samples its turned outline, in radians */
const aroundStep = Math.PI / 8
/** how far apart along the string’s path `extent` samples it, in meters */
const alongStep = 0.2
/** The moments on the fixed grid of {@link extentStep} from the one at or before `from` to the one at or after `to`, each at most `to`. */
function moments(from: number, to: number) {
  const first = Math.floor(Math.max(0, from) / extentStep)
  const last = Math.ceil(to / extentStep)
  return Array.from({length: Math.max(0, last - first) + 1}, (_, index) => Math.min(to, (first + index) * extentStep))
}

/** A string of fairy lights winds itself up into a Christmas tree out of its origin, led by a golden star, and chases its colors up the spiral in time with “Jingle Bells” before it dissolves into glitter. */
export default class LightsEffect extends PartyEffect {
  readonly duration = lightsDone
  readonly id = 'lights'
  protected override readonly room = room
  readonly title = 'Fairy lights'

  createSprites() {
    return new WindingLights(lightsSparks)
  }

  /**
   * Every point of the string the star has led out of the origin from `since` until the star bursts, turned all the way round the tree’s axis, as the tree turns, with the star and the room for the bulbs’ glow round it, and every spark along its flight until it is gone, at or above `floor`.
   * Moments lie on one fixed grid of {@link extentStep}, so what is still to come always lies inside the whole show’s extent.
   */
  extent(floor: number, since = 0) {
    const points: Array<readonly [number, number, number]> = []
    const [, burst] = lightsTiming.dissolving
    if (since <= burst) {
      // The string turns with the tree, so whatever of it is out sweeps round the axis; the farthest it ever reaches is how far it came out by then.
      const reach = Math.max(...moments(since, burst).map(headDistance))
      for (let along = 0; along <= reach + 1e-9; along += alongStep) {
        for (let angle = 0; angle < Math.PI * 2; angle += aroundStep) {
          points.push(...around(stringPoint(along, angle, floor), bulbReach))
        }
      }
      const [side, up, out] = stringPoint(pathLength, 0, floor)
      if (reach >= pathLength - 1e-9) {
        points.push(...around([side, up + starRadius, out], starRadius * 3))
      }
    }
    for (const spark of lightsSparks) {
      if (since > spark.delay + spark.life) {
        continue
      }
      const start = Math.max(0, since - spark.delay)
      for (const seconds of moments(start, spark.life)) {
        points.push(...around(sparkOffset(spark, seconds, floor), spark.size))
      }
    }
    return points.map(([along, up, out]) => [along, Math.max(floor, up), out] as const)
  }

  sound(audio: AudioOutput, site: PartySite) {
    playJingleBells(audio, site)
  }
}
