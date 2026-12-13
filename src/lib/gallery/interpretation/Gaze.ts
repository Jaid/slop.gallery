import type {Tween} from '#src/lib/tweens.ts'
import type GazeVisuals from './GazeVisuals.ts'
import type {Hues} from 'absent-hue'
import type {Vector3Like} from 'three/webgpu'
import type {WireframeMask} from 'wireframe-mask'

import {clamp, lerp} from 'math'
import {mulberry32} from 'math/random'
import {Box3, Matrix4, Quaternion, Vector3} from 'three/webgpu'

import {ease} from '#src/lib/tweens.ts'

import {pupilPlace} from './CuratorEye.ts'
import feel from './feel.ts'
import {irisColorsOf, lightOf} from './light.ts'
import {saliencyOf} from './saliency.ts'
import ScanPath from './ScanPath.ts'
import {trailLength} from './ScanSpot.ts'

/** a place the eye may float at in front of a work, in meters in the work’s space */
export type EyePlace = Readonly<{
  /** the box the eye keeps within there as it drifts about and leans after what it looks at, grown by its radius as it pops in and some room to spare */
  bounds: Box3
  /** where it floats, about which it drifts, and which its beam leaves for the work from */
  home: Vector3
}>
/** how the eye came by its place in front of a work, see {@link placeEye}: rolled anywhere from `feel.beyond` past the work’s edges, rolled again within `feel.within` of them, or in front of the work’s middle */
export type EyeRoll = 'beyond' | 'middle' | 'within'
/** what of a work its gaze needs to know: its size, how far in front of its middle its image and the front of its frame lie, and where the eye has room in front of it */
export type GazedWork = Readonly<{
  /** whether the eye has room at the place in front of the work, as far as the world knows: nothing in the way of it or of its beam; without it, it has room anywhere */
  fits?: (place: EyePlace) => boolean
  front: number
  height: number
  imageDepth: number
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
/** how far the eye drifts about where it floats along each axis of the work, as a share of `feel.wander`: across it, up it and out of it */
const sway = new Vector3(1, 0.7, 0.4)
/** how much room the eye keeps from anything in its way, in meters, beyond the box it keeps within and its radius */
const clearance = 0.05

/** the eyeball’s radius in meters on a work of the given size */
export const eyeRadiusOf = (size: number) => Math.min(Math.max(feel.eyeSize * size, eyeMin), feel.eyeMax)

/** The place in front of the work at `across` and `up` of its width and height from its left and bottom edges, `out` of its size in front of its frame, see {@link EyePlace}. */
export function eyePlaceAt({front, height, width}: GazedWork, across: number, up: number, out: number): EyePlace {
  const size = Math.sqrt(width * height)
  const home = new Vector3((across - 0.5) * width, (up - 0.5) * height, front + out * size)
  // It pops in at its home and leans from there `lean` of the way toward any point of the work it looks at, drifting about wherever it is; popping in, it overshoots its radius by the pop’s elasticness.
  const middle = new Vector3(home.x * (1 - feel.lean), home.y * (1 - feel.lean), home.z)
  const lean = new Vector3(feel.lean * width / 2, feel.lean * height / 2, 0)
  const bounds = new Box3
  bounds.setFromPoints([home, middle.clone().sub(lean), middle.add(lean)])
  const spare = sway.clone().multiplyScalar(feel.wander * size).addScalar(eyeRadiusOf(size) * (1 + popping.elasticness) + clearance)
  return {
    home,
    bounds: bounds.expandByVector(spare),
  }
}

/**
 * Where the eye floats in front of the work, rolled by `rolls`, six numbers from 0 up to 1: anywhere from `feel.beyond` past its edges, as far out as `feel.out` give or take `feel.outSpread`, where the work `fits` it; else rolled again within `feel.within` of its edges; else in front of its middle, `feel.out` in front of its frame, whether it fits there or not.
 */
export function placeEye(work: GazedWork, [across, up, out, acrossWithin, upWithin, outWithin]: ReadonlyArray<number>): EyePlace & {roll: EyeRoll} {
  const spread = (roll: number) => feel.out * (1 + feel.outSpread * (2 * roll - 1))
  const beyond = (roll: number) => lerp(-feel.beyond, 1 + feel.beyond, roll)
  const within = (roll: number) => lerp(feel.within, 1 - feel.within, roll)
  const first = eyePlaceAt(work, beyond(across), beyond(up), spread(out))
  if (!work.fits || work.fits(first)) {
    return {
      ...first,
      roll: 'beyond',
    }
  }
  const second = eyePlaceAt(work, within(acrossWithin), within(upWithin), spread(outWithin))
  if (work.fits(second)) {
    return {
      ...second,
      roll: 'within',
    }
  }
  return {
    ...eyePlaceAt(work, 0.5, 0.5, feel.out),
    roll: 'middle',
  }
}

const up = new Vector3(0, 1, 0)
const facing = new Matrix4
const toViewer = new Quaternion
const target = new Vector3
const forward = new Vector3

/**
 * The curator’s gaze on a work while the curator writes the work’s caption: its eye pops in somewhere in front of the work with room for it, see {@link placeEye}, looking at whoever watches, turns to the work and skims it, the beam from its pupil lighting a spot that shows the work’s wireframe, in the hue absent from the work, see {@link tint}, resting on the busy parts of the work longer and more often, see {@link ScanPath}. Now and then it glances at whoever watches, its beam going out meanwhile, and once the caption is written, but no sooner than `feel.minimum` seconds after it popped in, it looks up a last time and shrinks away.
 * It moves the visuals it is given every frame, in the space of the work they stand in.
 */
export default class Gaze {
  /** seconds since it appeared */
  private age = 0
  private clock = 0
  /** the work’s hues, once counted, whose absent one its light takes */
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
  /** where the eye floats in front of the work */
  private readonly place: EyePlace
  private readonly random: () => number
  /** how much of the spot shows, as its wireframe fades in once drawn */
  private reveal = 0
  /** whether it has the work’s wireframe to show */
  private seen = false
  private readonly trail: Array<TrailSample> = []

  constructor(readonly visuals: GazeVisuals, readonly work: GazedWork, seed: number) {
    const state = mulberry32.create(seed)
    this.random = () => mulberry32.sample(state)
    this.phases = Array.from({length: 4}, () => this.random() * Math.PI * 2)
    this.path = new ScanPath(work.width, work.height, Math.floor(this.random() * 2 ** 31))
    // Rolled for both tries whether it takes the second, so the rest it rolls stays the same either way.
    this.place = placeEye(work, Array.from({length: 6}, () => this.random()))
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

  /** Lets the gaze know the work’s hues, of which its light takes the one absent from the work, see `feel.light`. */
  tint(hues: Hues | undefined) {
    this.hues = hues
  }

  /**
   * Moves the gaze on by `delta` seconds, with whoever watches at `viewer` in the work’s space: while `active`, and in any case until it has been there for `feel.minimum` seconds, it appears and skims the work, otherwise it vanishes, until it is {@link gone}; turned active again meanwhile, it skims on.
   */
  update(delta: number, viewer: Vector3Like, active: boolean) {
    const step = clamp(delta, 0, 0.1)
    this.clock += step
    this.age += step
    if (active || this.age < feel.minimum) {
      this.leaving = undefined
    } else {
      this.leaving = (this.leaving ?? 0) + step
    }
    if (this.seen) {
      this.reveal = Math.min(1, this.reveal + step / revealing)
    }
    const {eye, beam, spot} = this.visuals
    const {width, height, imageDepth} = this.work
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
    const {home} = this.place
    this.lean.lerp(target.set((spotX - home.x) * feel.lean, (spotY - home.y) * feel.lean, 0), 1 - Math.exp(-leaning * step))
    eye.position.set(home.x + wander * sway.x * Math.sin(time * 0.31 + a), home.y + wander * sway.y * Math.sin(time * 0.43 + b), home.z + wander * sway.z * Math.sin(time * 0.23 + c)).add(this.lean)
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
