import type Fusion from '../Fusion.ts'
import type {GripVolume} from '../grip.ts'
import type {SatelliteOrbit} from '../orbit.ts'
import type {PortalFrame} from '../portalFrame.ts'
import type {FusionTiming} from '../timing.ts'

import {clamp} from 'math'
import {Quaternion, Vector3} from 'three/webgpu'

import feel from '../feel.ts'
import {introClock, introSeconds, setsOff, whirling, whirlWarp} from '../intro.ts'
import {backInOrbit, satellitePose} from '../orbit.ts'
import {ramp} from '../ramp.ts'
import {firstTurn} from '../timing.ts'

export type Writer = {
  orbit: SatelliteOrbit
  volume: GripVolume
}
/** A point the center of the held volume actually passed through. Meters never wrap at the end of a lap. */
export type Mark = {
  at: number
  meters: number
  point: Vector3
  /** Room distortion when the object crossed this point during the whirl, not at the current playhead. */
  warp: Vector3
}
/** how the fusion goes, as far as that is known by now */
export type Course = Pick<Fusion, 'canceledAt' | 'outcome'>

/** how long the end of a trail takes to turn soft as its fusion breaks off, which no pen can ease off ahead of, in seconds */
const softening = 0.15

/**
 * The pens follow the work and orb through the whirl, off their circle as the landing beat knocks them out of it and back into their orbit, unless the feel lifts them sooner. From then on they leave no new marks.
 * They also lift as the player breaks the fusion off or as it fails. One known to fail before the satellites are at full speed sends them another way from there on than the one traced.
 */
export function penUp(timing: FusionTiming, {canceledAt = Infinity, outcome}: Course = {}) {
  const lifted = Math.min(timing.intro + feel.trailUntil, backInOrbit(timing), canceledAt)
  if (outcome?.kind !== 'failure') {
    return lifted
  }
  const followed = outcome.interruptedSwing || outcome.at >= firstTurn(timing)
  return Math.min(lifted, followed ? outcome.at : introSeconds(timing.rhythm.release, timing))
}

/** The pens are down from when the tethers set the satellites off. While they only strain and tremble in place, they would scribble one spot over. */
export const penDown = (timing: FusionTiming) => introSeconds(setsOff(timing.rhythm), timing)

/** The whole flight is laid down ahead, halfway through its ingredient’s introduction. That takes a few milliseconds, which the whirl setting off can’t spare, and never two of them in one frame. */
export function layDown({orbit}: Writer, timing: FusionTiming) {
  const [from, to] = timing.rhythm.turns[orbit.index]
  return introSeconds((from + to) / 2, timing)
}

/** Both strokes share a playhead from the ignition, which the sound of the whirl starts with, until the last light has dissolved. */
export function trailWindow(timing: FusionTiming) {
  const start = introSeconds(timing.rhythm.ignition, timing)
  const release = penUp(timing)
  return {
    start,
    release,
    end: release + feel.trailDrying,
  }
}

/** The envelope of the light, shared by the timeline and the drawing. The fragments themselves go out separately. */
export function impression(elapsed: number, timing: FusionTiming, course?: Course) {
  const first = penDown(timing)
  const last = penUp(timing, course)
  const dry = Math.max(0, (elapsed - last) / feel.trailDrying)
  if (elapsed <= first || last <= first || dry >= 1) {
    return
  }
  const writing = Math.min(elapsed, last)
  // It stays as bright as at full speed while the satellites coast on.
  const speed = whirling(Math.min(introClock(writing, timing), timing.rhythm.release), timing.rhythm)
  const energy = ramp(first, first + 0.16, writing) * (0.66 + 0.34 * speed) * (1 - ramp(0.52, 1, dry))
  const planned = penUp(timing)
  return {
    writing,
    dry,
    energy,
    // The pens ease off toward the lift as planned. As one comes sooner, the soft end moves in from there, so no mark jumps.
    lift: planned + (last - planned) * ramp(last, last + softening, elapsed),
  }
}

/** A fixed, seekable record of the whole flight, wherever the pens lift. Sample once, not once per rendered frame: it has to work just as well when the first frame shown is already in the dissolve. */
export default class Trace {
  readonly center: Vector3
  readonly length: number
  readonly marks: Array<Mark> = []
  /** Across the wake, out of the inclined plane of the orbit. */
  readonly up: Vector3
  private readonly rate: number
  private readonly start: number

  constructor(frame: PortalFrame, timing: FusionTiming, {orbit, volume}: Writer) {
    const first = penDown(timing)
    const last = backInOrbit(timing)
    const steps = Math.max(1, Math.ceil((last - first) * 480))
    this.start = first
    this.rate = steps / (last - first)
    this.center = new Vector3(...frame.center)
    this.up = new Vector3(...frame.normal)
    this.up.multiplyScalar(frame.orbit.tilt).setY(frame.orbit.across).normalize()
    const local = volume.box.getCenter(new Vector3)
    const pose = {
      position: new Vector3,
      quaternion: new Quaternion,
      scale: 1,
    }
    // Record the complete path once. A later cancellation stops the pen, not the already deposited marks.
    let meters = 0
    for (let i = 0; i <= steps; i++) {
      const at = first + i / steps * (last - first)
      satellitePose(frame, timing, orbit, at, undefined, pose)
      // Only a glass orb draws after the distortion. Painted works and ordinary props move with the room.
      const warp = new Vector3
      if (!orbit.glass) {
        const {twist, pull, reach} = whirlWarp(introClock(at, timing), timing.rhythm)
        warp.set(twist, pull, reach)
      }
      // The middle of a work’s paint and backing, not the group origin out in front of it. Same transform as Satellites.place → gripMiddle.
      const point = local.clone().multiplyScalar(pose.scale).applyQuaternion(pose.quaternion).add(pose.position)
      if (i) {
        meters += point.distanceTo(this.marks[i - 1].point)
      }
      this.marks.push({
        at,
        meters,
        point,
        warp,
      })
    }
    this.length = meters
  }

  /** Scatter details by actual distance, not time, so they don’t bunch up as the ingredients set off slowly. */
  at(meters: number) {
    let low = 0
    let high = this.marks.length - 1
    while (high - low > 1) {
      const mid = low + high >>> 1
      if (this.marks[mid].meters <= meters) {
        low = mid
      } else {
        high = mid
      }
    }
    const a = this.marks[low]
    const b = this.marks[high]
    const t = clamp((meters - a.meters) / Math.max(1e-8, b.meters - a.meters), 0, 1)
    const point = new Vector3
    const direction = new Vector3
    const warp = new Vector3
    return {
      at: a.at + t * (b.at - a.at),
      meters,
      point: point.lerpVectors(a.point, b.point, t),
      direction: direction.subVectors(b.point, a.point).normalize(),
      warp: warp.lerpVectors(a.warp, b.warp, t),
    }
  }

  /** Distance through the trace by the given time, including on a seek backward. */
  written(at: number) {
    const last = this.marks.length - 1
    const index = clamp((at - this.start) * this.rate, 0, last)
    const before = Math.min(Math.floor(index), last - 1)
    const meters = this.marks[before].meters
    return meters + (index - before) * (this.marks[before + 1].meters - meters)
  }
}
