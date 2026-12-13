import type {Hues} from '#src/lib/hues.ts'
import type {Tween} from '#src/lib/tweens.ts'
import type GazeVisuals from './GazeVisuals.ts'
import type {Vector3Like} from 'three/webgpu'
import type {WireframeMask} from 'wireframe-mask'

import {clamp} from 'math'
import {mulberry32} from 'math/random'
import {Matrix4, Quaternion, Vector3} from 'three/webgpu'

import {ease} from '#src/lib/tweens.ts'

import {pupilPlace} from './CuratorEye.ts'
import feel from './feel.ts'
import {irisColorsOf, lightOf} from './light.ts'
import {saliencyOf} from './saliency.ts'
import ScanPath from './ScanPath.ts'
import {trailLength} from './ScanSpot.ts'

/** what of a work its gaze needs to know: its size and how far in front of its middle its image and the front of its frame lie */
export type GazedWork = Readonly<{
  front: number
  height: number
  imageDepth: number
  /** how much room there is to either side of the work, in meters from its middle, out where the eye floats, as far as the world knows: the eye floats on a side with room for it */
  room?: readonly [left: number, right: number]
  width: number
}>
type TrailSample = {
  /** the gaze’s clock when it was taken */
  at: number
  radius: number
  /** how much of the spot showed */
  share: number
  x: number
  y: number
}

/** the eyeball’s radius in meters at least, however small the work, unless `feel.eyeMax` is smaller still */
const eyeMin = 0.035
/** how far the spot lies in front of the image, in meters, so the two never fight for depth */
const spotLift = 0.003
/** how wide the beam’s glow is as it leaves the pupil, as a share of the pupil’s radius */
const beamSource = 0.5
/** how many seconds the trail of spots goes without a sample at most; it takes one sooner as the spot moves */
const trailInterval = 0.25
/** how far the spot moves, as a share of its radius, before the trail takes a new sample */
const trailSpacing = 0.25
/** how many seconds the spot takes to fade in once it has a wireframe to show */
const revealing = 0.25
/** how many seconds the eye takes to turn toward whoever watches it and back */
const glanceTurn = 0.18
/** how fast the eye leans after what it looks at, per second, so a glance across the work doesn’t jerk it along */
const leaning = 3
/** how the eye pops in */
const popping: Tween = {
  curve: 'pop',
  elasticness: 0.18,
  superellipse: 1,
}
const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}
/** how much room the eye keeps from a wall to the side of the work, in meters, beyond where it floats and its radius */
const sideClearance = 0.08

/** the eyeball’s radius in meters on a work of the given size */
export const eyeRadiusOf = (size: number) => Math.min(Math.max(feel.eyeSize * size, eyeMin), feel.eyeMax)

/** The side of the work the eye floats on: the `rolled` one, unless only the other has room for the eye, or neither has and the other has more. */
export function sideOf({room, width, height}: GazedWork, rolled: number) {
  if (!room) {
    return rolled
  }
  const size = Math.sqrt(width * height)
  const needed = feel.across * width / 2 + feel.wander * size + eyeRadiusOf(size) + sideClearance
  const roomy = (side: number) => room[side < 0 ? 0 : 1] >= needed
  if (roomy(rolled) || !roomy(-rolled) && room[rolled < 0 ? 0 : 1] >= room[rolled < 0 ? 1 : 0]) {
    return rolled
  }
  return -rolled
}

const up = new Vector3(0, 1, 0)
const facing = new Matrix4
const toViewer = new Quaternion
const target = new Vector3
const forward = new Vector3

/**
 * The curator’s gaze on a work while the curator writes the work’s caption: its eye pops in in front of the work, off to a side with room for it, looking at whoever watches, turns to the work and skims it, the beam from its pupil lighting a spot that shows the work’s wireframe, in the hue the work lacks, see {@link tint}, resting on the busy parts of the work longer and more often, see {@link ScanPath}. Now and then it glances at whoever watches, its beam going out meanwhile, and once the caption is written it looks up a last time and shrinks away.
 * It moves the visuals it is given every frame, in the space of the work they stand in.
 */
export default class Gaze {
  /** seconds since it appeared */
  private age = 0
  private clock = 0
  /** the work’s hues, once counted, whose lacking one its light takes */
  private hues: Hues | undefined
  /** how far the eye leans after the spot it looks at, from where it floats, in meters */
  private readonly lean = new Vector3
  /** seconds since it began to vanish, while it does */
  private leaving: number | undefined
  /** what its visuals took their light and the iris’ colors from last: `feel.light`, the work’s hues and `feel.irisHue` */
  private lit: {
    hues: Hues | undefined
    iris: number
    light: typeof feel.light
  } | undefined
  /** the wireframe the spot shows */
  private mask: WireframeMask | undefined
  /** when it glances at whoever watches next, on its clock */
  private nextGlance: number
  private readonly path: ScanPath
  private readonly phases: ReadonlyArray<number>
  private readonly random: () => number
  /** how much of the spot shows, as its wireframe fades in once drawn */
  private reveal = 0
  /** whether it has the work’s wireframe to show */
  private seen = false
  /** which side of the work the eye floats on, -1 for the left and 1 for the right */
  private readonly side: number
  private readonly trail: Array<TrailSample> = []

  constructor(readonly visuals: GazeVisuals, readonly work: GazedWork, seed: number) {
    const state = mulberry32.create(seed)
    this.random = () => mulberry32.sample(state)
    this.phases = Array.from({length: 4}, () => this.random() * Math.PI * 2)
    this.side = sideOf(work, this.random() < 0.5 ? -1 : 1)
    this.path = new ScanPath(work.width, work.height, Math.floor(this.random() * 2 ** 31))
    this.nextGlance = this.rollGlance(feel.appear)
    const {beam, spot} = visuals
    beam.uniforms.surface.value = work.imageDepth
    spot.position.set(0, 0, work.imageDepth + spotLift)
    spot.scale.set(work.width, work.height, 1)
    spot.uniforms.size.value.set(work.width, work.height)
  }

  /** whether it has vanished, which only one that was told to leave does */
  get gone() {
    return this.leaving !== undefined && this.leaving >= feel.vanish
  }

  /** the work’s size, the square root of its area, which the gaze is laid out by */
  private get size() {
    return Math.sqrt(this.work.width * this.work.height)
  }

  /** Shows the work’s wireframe in the spot, fading it in the first time, and lets the eye know where the work is busy. */
  see(mask: WireframeMask) {
    if (mask === this.mask) {
      return
    }
    this.mask = mask
    this.visuals.spot.show(mask)
    this.path.saliency = saliencyOf(mask)
    this.seen = true
  }

  /** Lets the gaze know the work’s hues, of which its light takes the one the work lacks, see `feel.light`. */
  tint(hues: Hues | undefined) {
    this.hues = hues
  }

  /**
   * Moves the gaze on by `delta` seconds, with whoever watches at `viewer` in the work’s space: while `active`, it appears and skims the work, otherwise it vanishes, until it is {@link gone}; turned active again meanwhile, it skims on.
   */
  update(delta: number, viewer: Vector3Like, active: boolean) {
    const step = clamp(delta, 0, 0.1)
    this.clock += step
    this.age += step
    if (active) {
      this.leaving = undefined
    } else {
      this.leaving = (this.leaving ?? 0) + step
    }
    if (this.seen) {
      this.reveal = Math.min(1, this.reveal + step / revealing)
    }
    const {eye, beam, spot} = this.visuals
    const {width, height, imageDepth, front} = this.work
    const size = this.size
    if (this.lit?.light !== feel.light || this.lit.hues !== this.hues || this.lit.iris !== feel.irisHue) {
      this.lit = {
        light: feel.light,
        hues: this.hues,
        iris: feel.irisHue,
      }
      const light = lightOf(feel.light, this.hues)
      for (const uniform of [eye.uniforms.light, beam.uniforms.color, spot.uniforms.color]) {
        uniform.value.set(light.color)
      }
      const iris = irisColorsOf(light.hue, feel.irisHue)
      eye.uniforms.irisInner.value.set(iris.inner)
      eye.uniforms.irisOuter.value.set(iris.outer)
      eye.uniforms.limbus.value.set(iris.limbus)
    }
    const radius = feel.spot * Math.min(width, height)
    this.path.update(step, radius)
    const appeared = clamp(this.age / Math.max(feel.appear, 1e-3), 0, 1)
    const vanished = this.leaving === undefined ? 0 : clamp(this.leaving / Math.max(feel.vanish, 1e-3), 0, 1)
    const glance = Math.max(1 - smoothstep(0.45, 0.9, appeared), smoothstep(0, 0.35, vanished), this.glancing())
    const {settled} = this.path
    const power = smoothstep(0.7, 1, appeared) * (1 - smoothstep(0, 0.3, vanished)) * (1 - glance) ** 2
    // Where the eye looks on the work, in meters from its middle.
    const spotX = (this.path.point.x - 0.5) * width
    const spotY = (this.path.point.y - 0.5) * height
    // The eye floats in front of the work, drifting about and leaning after what it looks at.
    const [a, b, c, d] = this.phases
    const time = this.clock
    const wander = feel.wander * size
    const across = feel.across * this.side * width / 2
    const lift = feel.lift * height / 2
    this.lean.lerp(target.set((spotX - across) * feel.lean, (spotY - lift) * feel.lean, 0), 1 - Math.exp(-leaning * step))
    eye.position.set(across + wander * Math.sin(time * 0.31 + a), lift + wander * 0.7 * Math.sin(time * 0.43 + b), front + feel.out * size + wander * 0.4 * Math.sin(time * 0.23 + c)).add(this.lean)
    const ball = eyeRadiusOf(size)
    const shrinking = smoothstep(0.45, 1, vanished)
    eye.scale.setScalar(ball * Math.max(0, ease(popping, clamp(appeared / 0.6, 0, 1))) * (1 - shrinking * shrinking))
    // It turns between the spot and whoever watches.
    target.set(spotX, spotY, imageDepth)
    eye.quaternion.setFromRotationMatrix(facing.lookAt(target, eye.position, up))
    toViewer.setFromRotationMatrix(facing.lookAt(target.copy(viewer), eye.position, up))
    eye.quaternion.slerp(toViewer, glance)
    // Its pupil narrows as it rests on a spot, as if it focused, and widens to look at whoever watches.
    eye.uniforms.pupil.value = 0.38 - 0.08 * settled * (1 - glance) + 0.03 * glance + 0.012 * Math.sin(time * 1.3 + d)
    eye.uniforms.power.value = power
    eye.uniforms.irisGlow.value = feel.irisGlow
    eye.uniforms.pupilGlow.value = feel.pupilGlow
    eye.uniforms.bloodshot.value = feel.bloodshot
    // The beam leaves the pupil, wherever the eye turns, and meets the work in the spot’s middle.
    forward.set(0, 0, 1).applyQuaternion(eye.quaternion)
    const ballRadius = eye.scale.x
    beam.uniforms.from.value.copy(eye.position).addScaledVector(forward, ballRadius * pupilPlace.depth)
    beam.uniforms.to.value.set(spotX, spotY, imageDepth + spotLift)
    beam.uniforms.start.value = Math.max(1e-4, eye.uniforms.pupil.value * pupilPlace.reach * ballRadius * beamSource)
    beam.uniforms.end.value = Math.max(1e-4, radius * feel.beamWidth)
    beam.uniforms.energy.value = power * feel.beam * (0.75 + 0.25 * settled)
    beam.uniforms.haze.value = feel.haze
    beam.uniforms.clock.value = time
    // The spot narrows a little as the eye darts on, and the spots it moved on from fade behind it.
    const share = power * this.reveal
    const shown = radius * (0.88 + 0.12 * settled)
    spot.uniforms.spot.value.set(spotX, spotY, shown, share)
    spot.uniforms.reveal.value = this.reveal
    spot.uniforms.feather.value = feel.feather
    spot.uniforms.lines.value = feel.lines
    spot.uniforms.rim.value = feel.rim
    spot.uniforms.scanlines.value = feel.scanlines
    spot.uniforms.clock.value = time
    spot.uniforms.landing.value = settled >= 1 ? this.path.resting : 100
    this.follow(spotX, spotY, shown, share)
  }

  /** Samples the spot into the trail of spots the eye moved on from as it moves, and fades them by their age. */
  private follow(x: number, y: number, radius: number, share: number) {
    const last = this.trail.at(-1)
    if (!last || this.clock - last.at >= trailInterval || Math.hypot(x - last.x, y - last.y) >= radius * trailSpacing) {
      this.trail.push({
        at: this.clock,
        x,
        y,
        radius,
        share,
      })
      if (this.trail.length > trailLength) {
        this.trail.shift()
      }
    }
    const {trail} = this.visuals.spot
    for (const [index, slot] of trail.entries()) {
      const sample = this.trail.at(index)
      if (!sample || !(feel.afterglow > 0)) {
        slot.set(0, 0, 0, 0)
        continue
      }
      slot.set(sample.x, sample.y, sample.radius, sample.share * 3 ** -((this.clock - sample.at) / feel.afterglow))
    }
  }

  /** How much the eye looks at whoever watches by now, as it glances at them now and then while it skims the work. */
  private glancing() {
    if (this.leaving !== undefined || this.age < feel.appear || !(feel.glanceEvery > 0)) {
      return 0
    }
    const since = this.clock - this.nextGlance
    const lasting = Math.max(feel.glanceFor, glanceTurn * 2)
    if (since > lasting) {
      this.nextGlance = this.rollGlance(this.clock)
      return 0
    }
    return since < 0 ? 0 : smoothstep(0, glanceTurn, since) * (1 - smoothstep(lasting - glanceTurn, lasting, since))
  }

  /** When the eye glances at whoever watches next, some seconds after `from`: `feel.glanceEvery` on average, never sooner than a quarter of that. */
  private rollGlance(from: number) {
    const every = Math.max(feel.glanceEvery, 0.5)
    return from + every * (0.25 - 0.75 * Math.log(Math.max(1e-6, this.random())))
  }
}
