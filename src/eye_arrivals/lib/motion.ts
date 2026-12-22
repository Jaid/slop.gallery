import type {Quaternion} from 'three/webgpu'

import {clamp, lerp} from 'math'
import {Quaternion as Turn, Vector3} from 'three/webgpu'

/** How far `t` has come from `from` to `to`: 0 before, 1 after. */
export const span = (t: number, from: number, to: number) => clamp((t - from) / (to - from), 0, 1)
/** Eases in and out, slow at either end. */
export const smooth = (t: number) => t * t * (3 - 2 * t)
/** Eases in and out more gently still, at rest at either end in speed and in acceleration. */
export const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
/** Slow off the mark, fastest at its end. */
export const easeIn = (t: number, power = 2) => t ** power
/** Fastest at first, braking into its end. */
export const easeOut = (t: number, power = 2) => 1 - (1 - t) ** power
/** Up from 0 to 1 halfway and back down to 0. */
export const bell = (t: number) => Math.sin(Math.PI * t)
/** Degrees in radians. */
export const degrees = (angle: number) => angle * Math.PI / 180
/** What is left `seconds` after something sprung was let go of at 1, swinging `rate` times a second and calming down by `calming` e-folds a second; 0 before it was. */
export const ringing = (seconds: number, rate: number, calming: number) => (seconds < 0 ? 0 : Math.exp(-calming * seconds) * Math.cos(Math.PI * 2 * rate * seconds))
/** Runs through `keys`, each `[t, value]` in the order of their `t`, easing each stretch between two by `curve`: the first value before the first key, the last after the last. */
export function keyed(t: number, keys: ReadonlyArray<readonly [at: number, value: number]>, curve: (t: number) => number = smooth) {
  const next = keys.findIndex(([at]) => t < at)
  if (next === 0) {
    return keys[0][1]
  }
  if (next === -1) {
    return keys.at(-1)![1]
  }
  const [from, start] = keys[next - 1]
  const [to, end] = keys[next]
  return lerp(start, end, curve(span(t, from, to)))
}

const axisX = new Vector3(1, 0, 0)
const axisY = new Vector3(0, 1, 0)
const axisZ = new Vector3(0, 0, 1)
const turn = new Turn
/** Turns the eye’s `quaternion` on from where it looks: about its own y axis by `yaw` radians, then about its own x axis by `pitch`, up for less than 0, then about its line of sight by `roll`. */
export function lookAround(quaternion: Quaternion, yaw: number, pitch: number, roll = 0) {
  return quaternion.multiply(turn.setFromAxisAngle(axisY, yaw)).multiply(turn.setFromAxisAngle(axisX, pitch)).multiply(turn.setFromAxisAngle(axisZ, roll))
}
