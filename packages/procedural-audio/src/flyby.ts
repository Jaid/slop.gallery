import type {Hearing, Position} from './hearing.ts'

import {clamp, lerp, vec3} from 'math'

import {absorptionCutoff, hearingShare} from './hearing.ts'

/** how something passes the listener by, in meters from the listener, x to its right, y up and z behind it, carrying as far as `hearing` says: in a straight line at a steady speed from `from` to `to`, or along whatever way `at` tells */
export type Flyby = {
  hearing: Hearing
} & ({
  /** where it is `seconds` into its flight, on a way that never jumps */
  at: (seconds: number) => Position
} | {
  from: Position
  to: Position
})
/** the way to the listener of a sound passing it by: every sound of it goes into the level and comes out of the travel */
export type FlybyPath = {
  /** the lowpass the air takes the highs through, by how far away it is */
  absorption: BiquadFilterNode
  /** when the last of what it sounds on its way has reached the listener, in the context’s seconds */
  end: number
  /** how loud it is by how far away it is, which mixes whatever comes in down to one channel, as a sound from one point */
  level: GainNode
  /** where between the ears it is heard */
  panner: StereoPannerNode
  /** the time its sound takes to reach the listener, which raises its pitch while it comes closer and lowers it while it leaves */
  travel: DelayNode
}

/** meters a second sound travels through air */
export const speedOfSound = 343
/** how far toward one ear something right beside the listener is heard, of a pan’s full swing, since a head never keeps a sound from its far ear altogether */
const sidedness = 0.75
/** how many times a second a flyby’s curves tell where it is */
const curveRate = 60
const listener: Position = [0, 0, 0]

/**
 * The way to the listener of a sound that passes it by from `start` for `duration` seconds, in the context’s time, whatever the listener of the context does meanwhile, in a straight line or round a curve: heard as it was when it set out toward the listener, at full level within `hearing.near` and fading linearly to silence at `hearing.far`, the air taking its highs like those of a sound standing that far away (see {@link absorptionCutoff}), to the side it is on and after the time it took to get there, so it rises in pitch while it comes closer and falls as it leaves.
 * Afterward it stays where it ended. The nodes are connected to each other, but not to any output.
 */
export function flybyPath(context: BaseAudioContext, start: number, duration: number, course: Flyby): FlybyPath {
  const {hearing} = course
  /** where it is `seconds` into its flight */
  const at = 'at' in course ? course.at : (seconds: number): Position => {
    const progress = seconds / duration
    return [lerp(course.from[0], course.to[0], progress), lerp(course.from[1], course.to[1], progress), lerp(course.from[2], course.to[2], progress)]
  }
  /** how far away it is `seconds` into its flight, where it stays before and after, in meters */
  const distanceAt = (seconds: number) => vec3.length(at(clamp(seconds, 0, duration)))
  const points = Math.max(2, Math.ceil(duration * curveRate) + 1)
  const levels = new Float32Array(points)
  const cutoffs = new Float32Array(points)
  const pans = new Float32Array(points)
  let farthest = 0
  for (let index = 0; index < points; index++) {
    const position = at(index / (points - 1) * duration)
    const distance = vec3.length(position)
    const share = hearingShare(position, listener, hearing)
    levels[index] = 1 - share
    cutoffs[index] = absorptionCutoff(share)
    pans[index] = sidedness * position[0] / Math.max(distance, Number.EPSILON)
    farthest = Math.max(farthest, distance)
  }
  const end = start + duration + distanceAt(duration) / speedOfSound
  const arrivals = Math.max(2, Math.ceil((end - start) * curveRate) + 1)
  const delays = new Float32Array(arrivals)
  for (let index = 0; index < arrivals; index++) {
    const heard = index / (arrivals - 1) * (end - start)
    // What is heard now set out when the sound was as far away as it takes to get here, which a few rounds close in on, as long as nothing flies as fast as sound.
    let delay = 0
    for (let round = 0; round < 4; round++) {
      delay = distanceAt(heard - delay) / speedOfSound
    }
    delays[index] = delay
  }
  // A stereo panner pans what comes in by one law while it is mono and by another while it is stereo, so a mono sound would jump in level whenever a stereo one joined it on the way.
  const level = new GainNode(context, {
    gain: levels[0],
    channelCount: 1,
    channelCountMode: 'explicit',
  })
  const absorption = new BiquadFilterNode(context, {
    type: 'lowpass',
    frequency: cutoffs[0],
    Q: 0.5,
  })
  const panner = new StereoPannerNode(context, {pan: pans[0]})
  const travel = new DelayNode(context, {
    delayTime: delays[0],
    // a little more than its longest way takes, even between the points it was told at, and more than none, which a delay cannot hold
    maxDelayTime: farthest / speedOfSound + 0.01,
  })
  level.gain.setValueCurveAtTime(levels, start, duration)
  absorption.frequency.setValueCurveAtTime(cutoffs, start, duration)
  panner.pan.setValueCurveAtTime(pans, start, duration)
  travel.delayTime.setValueCurveAtTime(delays, start, end - start)
  level.connect(absorption).connect(panner).connect(travel)
  return {
    absorption,
    end,
    level,
    panner,
    travel,
  }
}
