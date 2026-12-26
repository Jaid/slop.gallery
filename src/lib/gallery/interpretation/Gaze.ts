import type {EyeArrival} from '#src/eye_arrivals/index.ts'
import type {ArtworkCrop} from '#src/lib/gallery/artworkCrop.ts'
import type {XrayLook} from '#src/lib/xray/index.ts'
import type GazeVisuals from './GazeVisuals.ts'
import type {Dart} from './ScanPath.ts'
import type {Hues} from 'absent-hue'
import type {Vector3Like} from 'three/webgpu'
import type {WireframeMask} from 'wireframe-mask'

import {clamp, lerp, smoothstep} from 'math'
import {mulberry32} from 'math/random'
import {Box3, Matrix4, Quaternion, Vector3} from 'three/webgpu'

import ArrivalStage from '#src/eye_arrivals/base/ArrivalStage.ts'
import perceptualDistance from '#src/lib/perceptualDistance.ts'

import {pupilPlace} from './CuratorEye.ts'
import feel from './feel.ts'
import {irisColorsOf, lightOf} from './light.ts'
import nextEyeArrival from './nextEyeArrival.ts'
import {saliencyOf} from './saliency.ts'
import ScanPath from './ScanPath.ts'
import {trailLength} from './ScanSpot.ts'

/** a place the eye may float at in front of a work, in meters in the work’s space */
export type EyePlace = Readonly<{
  /** the box the eye keeps within there as it drifts about and leans after what it looks at, grown by its radius and some room to spare */
  bounds: Box3
  /** where it floats, about which it drifts, and which its beam leaves for the work from */
  home: Vector3
}>
/** how the eye came by its place in front of a work, see {@link placeEye}: rolled anywhere from `feel.beyond` past the work’s edges, rolled again within `feel.within` of them, or in front of the work’s middle */
export type EyeRoll = 'beyond' | 'middle' | 'within'
/**
 * Something the gaze did during an update, which its sound follows: the eye popped in, coming out of the work and out to its place to look at the work’s middle, as long as its arrival has it (see `EyeArrival`), darted on to its next spot or came to rest after such a dart (see `Dart`), turned to glance at whoever watches and back to the work, or began to vanish, going back into the work, as long as the arrival it leaves by has it; popping in and vanishing, it tells which arrival that is.
 */
export type GazeMoment = Dart & {
  readonly kind: 'dart' | 'land'
} | Readonly<{
  arrival: EyeArrival
  kind: 'appear' | 'leave'
}> | Readonly<{
  kind: 'glance' | 'return'
}>
/** what of a work its gaze needs to know: its size, how far in front of its middle its image and the front of its frame lie, where the eye has room in front of it and what it sees from there */
export type GazedWork = Readonly<{
  /** whether the eye has room at the place in front of the work, as far as the world knows: nothing in the way of it or of its beam; without it, it has room anywhere */
  fits?: (place: EyePlace) => boolean
  front: number
  height: number
  imageDepth: number
  /** whether the eye at `from` sees whoever watches at `to`, both in the work’s space, as far as the world knows: nothing in the way between them; without it, it sees them from anywhere in front of the work */
  sees?: (from: Vector3Like, to: Vector3Like) => boolean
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
/** how many seconds the beam takes to light once the work’s X-ray is there for it to show, where the eye waited for that */
const igniting = 0.25
/** how many seconds the eye takes to turn toward whoever watches it and back */
const glanceTurn = 0.18
/** how many seconds the eye takes to turn from the work to whoever watches it before it vanishes */
const farewellTurn = 0.25
/** how many seconds the eye’s regard takes to turn most of the way, two thirds, to whoever watches as it comes to perceive them, or away from them as it loses them, like where they look away, see `feel.perception` */
const regardTime = 0.15
/** how fast the eye leans after what it looks at, per second, so a glance across the work doesn’t jerk it along */
const leaning = 3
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
  // It pops in at its home and leans from there `lean` of the way toward any point of the work it looks at, drifting about wherever it is.
  const middle = new Vector3(home.x * (1 - feel.lean), home.y * (1 - feel.lean), home.z)
  const lean = new Vector3(feel.lean * width / 2, feel.lean * height / 2, 0)
  const bounds = new Box3
  bounds.setFromPoints([home, middle.clone().sub(lean), middle.add(lean)])
  const spare = sway.clone().multiplyScalar(feel.wander * size).addScalar(eyeRadiusOf(size) + clearance)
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
const toMiddle = new Quaternion
const target = new Vector3
const forward = new Vector3

/**
 * The curator’s gaze on a work while the curator writes the work’s caption: once the work has hung for `feel.delay` seconds, its eye pops in somewhere in front of the work with room for it, see {@link placeEye}, coming out of the work’s image and out to its place the way its arrival has it, see `EyeArrival`, looking at the work’s middle, and looks about the work from there, on to its region of interest if it knows it by then, see {@link heed}, resting on the busy parts of the work longer and more often once it knows them, see {@link ScanPath}. As soon as the work’s X-ray is there, see {@link see}, it skims the work with the beam from its pupil, which lights a spot that shows the X-ray in the hue absent from the work, see {@link tint}; until then, or where none comes, it looks about all the same, its beam out. Now and then it lands on its spot and glances at whoever watches, if it perceives them, which takes them looking its way, see {@link perceives}, its beam going out meanwhile, and skims on, however close they stand.
 * Once the caption is written, but no sooner than it skimmed the work for `feel.minimum` seconds, it is {@link done}: it looks at whoever watches a last time, or else at the work’s middle, and vanishes back into the work the way another arrival has it, rolled on its own, and shortly after, it is {@link gone}, from when the work’s name plate rolls to the caption. Once done, it goes, also where the caption is written anew meanwhile, which takes another gaze.
 * It moves the visuals it is given every frame, in the space of the work they stand in, and tells its {@link moments} along the way.
 */
export default class Gaze {
  /** what it did during its last update, in order, which its sound follows */
  readonly moments: Array<GazeMoment> = []
  /** seconds since it appeared */
  private age = 0
  /** where the eye floats but for its drift, as its last update left it: in front of the work, leaning after what it looks at; it sees whoever watches from there */
  private readonly anchor = new Vector3
  /** how brightly its beam shines, 0–1, as its last update left it */
  private beaming = 0
  /** how far its beam has lit since the work’s X-ray is there, 0–1 */
  private charge = 0
  private clock = 0
  /** the work’s region of interest, as it was told last, see {@link heed} */
  private crop: ArtworkCrop | undefined
  /** seconds since it was done, once it is, see {@link done} */
  private finished: number | undefined
  /** how far into its current glance at whoever watches it has turned: not yet, to them, or back to the work */
  private glanced: 'away' | 'back' | 'none' = 'none'
  /** the work’s hues, once counted, whose absent one its light takes */
  private hues: Hues | undefined
  /** seconds the work has hung, counting on until the eye pops in, see {@link update} */
  private hung: number
  /** how far the eye leans after the spot it looks at, from where it floats, in meters */
  private readonly lean = new Vector3
  /** seconds since it began to vanish, once it did */
  private leaving: number | undefined
  /** what its visuals took their light and the iris’ colors from last: `feel.light`, the work’s hues and `feel.irisHue` */
  private lit: {
    hues: Hues | undefined
    iris: number
    light: typeof feel.light
  } | undefined
  /** what the X-ray the spot shows shows, which decides how brightly it glows */
  private look: XrayLook = 'wireframe'
  /** the X-ray the spot shows */
  private mask: WireframeMask | undefined
  /** the middle of the work’s image, in its space, which whoever watches stands within `feel.perception` of to be perceived, and which the eye looks at instead of them where it perceives nobody */
  private readonly middle = new Vector3
  /** whether the work’s X-ray won’t come, so it waits for it no longer */
  private missed = false
  /** when it glances at whoever watches next, on its clock, rolled first as it pops in */
  private nextGlance = Infinity
  private readonly path: ScanPath
  /** whether it perceives whoever watches, as its last update found, see {@link perceives} */
  private perceived = false
  private readonly phases: ReadonlyArray<number>
  /** where the eye floats in front of the work, which it finds as it pops in */
  private place: EyePlace | undefined
  private readonly random: () => number
  /** how much it regards whoever watches, from 0 while it perceives nobody to 1 while it perceives them, turning between the two over `regardTime`; whichever it found as it popped in at once */
  private regard: number | undefined
  /** what it rolls its place by, see {@link placeEye} */
  private readonly rolls: ReadonlyArray<number>
  /** seconds it had the work’s X-ray to show for since it popped in */
  private scanned = 0
  /** what its arrival moves: the eye and the painting it comes out of */
  private readonly stage: ArrivalStage
  private readonly trail: Array<TrailSample> = []
  /** how far it had turned to whoever watches as it last skimmed, glancing at them, 0–1, which it turns on from for its last look once it is done */
  private turned = 0

  /** A gaze on the work, as `visuals` show it, rolled from `seed`, on a work that has hung for `hung` seconds by now, long enough to show it at once unless told, its eye coming out of the work the way `arrival` has it and going back into it the way `departure` has it, or else each the way the next one the game rolls has it as the eye pops in and as it begins to vanish, see {@link nextEyeArrival}. */
  constructor(readonly visuals: GazeVisuals, readonly work: GazedWork, seed: number, hung = Infinity, private arrival?: EyeArrival, private departure?: EyeArrival) {
    const state = mulberry32.create(seed)
    this.random = () => mulberry32.sample(state)
    this.hung = hung
    this.phases = Array.from({length: 4}, () => this.random() * Math.PI * 2)
    this.path = new ScanPath(work.width, work.height, Math.floor(this.random() * 2 ** 31))
    // Rolled for both tries whether it takes the second, so the rest it rolls stays the same either way.
    this.rolls = Array.from({length: 6}, () => this.random())
    this.stage = new ArrivalStage(visuals, work)
    this.middle.set(0, 0, work.imageDepth)
    const {beam, spot} = visuals
    beam.uniforms.surface.value = work.imageDepth
    spot.position.set(0, 0, work.imageDepth + spotLift)
    spot.scale.set(work.width, work.height, 1)
    spot.uniforms.size.value.set(work.width, work.height)
  }

  /** whether it is done: the caption written and its minimum up, from when it looks at whoever watches a last time */
  get done() {
    return this.finished !== undefined
  }

  /** whether it is over: its eye vanished `feel.plateDelay` seconds ago, so the work’s name plate may roll to the caption */
  get gone() {
    return this.leaving !== undefined && this.departure !== undefined && this.leaving >= this.departure.vanish + feel.plateDelay
  }

  /** how brightly its beam shines, from 0 while the eye pops in, waits for the work’s X-ray, glances at whoever watches or vanishes to 1 while it skims the work, as its last update left it */
  get power() {
    return this.beaming
  }

  /** how much the eye rests on its spot, as its last update left it: 1 while it does, down to 0 halfway through darting on to the next */
  get settled() {
    return this.path.settled
  }

  /** the work’s size, the square root of its area, which the gaze is laid out by */
  private get size() {
    return Math.sqrt(this.work.width * this.work.height)
  }

  /** Lets the gaze know the work’s region of interest, the square an AI framed the work’s main subject in along with its caption (`Portrait.crop`), once there is one: the eye darts to its middle from the work’s middle, which it looks at first, if it knows it by then, see `ScanPath.interest`. */
  heed(crop: ArtworkCrop | undefined) {
    if (crop === this.crop) {
      return
    }
    this.crop = crop
    // The crop runs down the work from its top edge, the path up it from its bottom one.
    this.path.interest = crop && {
      x: crop.x,
      y: 1 - crop.y,
    }
  }

  /** Lets the gaze know the work’s X-ray won’t come, so its eye waits for it no longer and leaves as soon as it has looked about for its minimum, unless it has one to show already. */
  missXray() {
    this.missed = true
  }

  /** Shows the work’s X-ray in the spot, a wireframe unless its `look` says otherwise, which lights the eye’s beam the first time, and lets the eye know where the work is busy. */
  see(mask: WireframeMask, look: XrayLook = 'wireframe') {
    if (mask === this.mask) {
      return
    }
    this.mask = mask
    this.look = look
    this.visuals.spot.show(mask)
    this.path.saliency = saliencyOf(mask)
  }

  /** Lets the gaze know the work’s hues, of which its light takes the one absent from the work, see `feel.light`. */
  tint(hues: Hues | undefined) {
    this.hues = hues
  }

  /** Moves the gaze on by `delta` seconds, with whoever watches at `viewer`, in the work’s space, `looking` its way or not, the eye’s middle in their view: until the work has hung for `feel.delay` seconds, nothing shows of it; then its eye pops in and skims the work, or looks about while the X-ray isn’t there yet, while `active`, and in any case until its minimum is up, see {@link staying}; then it is {@link done}, looks at whoever watches a last time and vanishes, until it is {@link gone}. */
  update(delta: number, viewer: Vector3Like, active: boolean, looking = true) {
    const step = clamp(delta, 0, 0.1)
    const {moments} = this
    moments.length = 0
    // Nothing shows of it until the work has hung a while, also if the caption is written meanwhile.
    if (this.age === 0) {
      this.hung += step
      if (this.hung < feel.delay) {
        return
      }
    }
    // It finds its place as it pops in, where nothing stands in its way as things stand by then, like whoever just hung the work.
    this.place ??= placeEye(this.work, this.rolls)
    if (this.age === 0) {
      this.anchor.copy(this.place.home)
    }
    // Only an eye that pops in takes a roll, so one whose work left its wall before that costs none.
    this.arrival ??= nextEyeArrival()
    const {arrival} = this
    // It regards whoever watches only while it perceives them, turning its regard to them and away gently as they come and go or look its way and elsewhere.
    this.perceived = this.perceives(viewer, looking)
    const perceiving = this.perceived ? 1 : 0
    this.regard = this.regard === undefined ? perceiving : lerp(perceiving, this.regard, Math.exp(-step / regardTime))
    // It pops in as its time first runs.
    if (this.age === 0 && step > 0) {
      moments.push({
        kind: 'appear',
        arrival,
      })
      this.nextGlance = this.rollGlance(this.clock + arrival.appear)
    }
    this.clock += step
    this.age += step
    if (this.mask) {
      this.scanned += step
    }
    this.finish(step, active || this.staying(arrival))
    const {departure, finished, leaving, size} = this
    // Its beam lights once it has the work’s X-ray to show, though no more once it is done.
    if (this.mask && finished === undefined) {
      this.charge = Math.min(1, this.charge + step / igniting)
    }
    const ball = eyeRadiusOf(size)
    const {eye, beam, spot, surface} = this.visuals
    const {width, height, imageDepth} = this.work
    if (this.lit?.light !== feel.light || this.lit.hues !== this.hues || this.lit.iris !== feel.irisHue) {
      this.lit = {
        light: feel.light,
        hues: this.hues,
        iris: feel.irisHue,
      }
      const light = lightOf(feel.light, this.hues)
      for (const uniform of [eye.uniforms.light, beam.uniforms.color, spot.uniforms.color, surface.uniforms.color]) {
        uniform.value.set(light.color)
      }
      const iris = irisColorsOf(light.hue, feel.irisHue)
      eye.uniforms.irisInner.value.set(iris.inner)
      eye.uniforms.irisOuter.value.set(iris.outer)
      eye.uniforms.limbus.value.set(iris.limbus)
    }
    const radius = feel.spot * Math.min(width, height)
    const appeared = clamp(this.age / arrival.appear, 0, 1)
    // It looks at whoever watches now and then while it skims and before it vanishes, or at the work’s middle where it perceives nobody by then; a glance it lost them during it ends.
    if (finished === undefined) {
      this.turned = this.glancing(arrival) * this.regard
    }
    const glance = finished === undefined ? this.turned : lerp(this.turned, 1, smoothstep(0, farewellTurn, finished))
    // It darts on only while it looks at the work: popped in, glancing at nobody and not done.
    const darting = this.path.dart
    this.path.update(step, radius, appeared >= 0.9 && this.glanced === 'none' && finished === undefined)
    const {dart} = this.path
    if (dart && !darting) {
      moments.push({
        kind: 'dart',
        ...dart,
      })
    } else if (darting && !dart) {
      moments.push({
        kind: 'land',
        ...darting,
      })
    }
    const vanished = departure && leaving !== undefined ? clamp(leaving / departure.vanish, 0, 1) : 0
    const {settled} = this.path
    const power = smoothstep(0, 1, this.charge) * smoothstep(0.7, 1, appeared) * (1 - smoothstep(0, 0.3, vanished)) * (1 - glance) ** 2
    this.beaming = power
    // Where the eye looks on the work, in meters from its middle.
    const spotX = (this.path.point.x - 0.5) * width
    const spotY = (this.path.point.y - 0.5) * height
    // The eye floats in front of the work, drifting about and leaning after what it looks at.
    const [a, b, c, d] = this.phases
    const time = this.clock
    const wander = feel.wander * size
    const {home} = this.place
    this.lean.lerp(target.set((spotX - home.x) * feel.lean, (spotY - home.y) * feel.lean, 0), 1 - Math.exp(-leaning * step))
    this.anchor.copy(home).add(this.lean)
    eye.position.set(wander * sway.x * Math.sin(time * 0.31 + a), wander * sway.y * Math.sin(time * 0.43 + b), wander * sway.z * Math.sin(time * 0.23 + c)).add(this.anchor)
    eye.scale.setScalar(ball)
    // It turns between the spot and whoever watches.
    target.set(spotX, spotY, imageDepth)
    eye.quaternion.setFromRotationMatrix(facing.lookAt(target, eye.position, up))
    toViewer.setFromRotationMatrix(facing.lookAt(target.copy(viewer), eye.position, up))
    if (this.regard < 1) {
      toMiddle.setFromRotationMatrix(facing.lookAt(target.copy(this.middle), eye.position, up))
      toViewer.slerp(toMiddle, 1 - this.regard)
    }
    eye.quaternion.slerp(toViewer, glance)
    // It comes out of the work’s image as it pops in and goes back into it as it vanishes, wherever it floats and looks by then.
    if (departure && vanished > 0) {
      departure.goBack(this.stage, ball, vanished)
    } else {
      arrival.comeOut(this.stage, ball, appeared)
    }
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
    // The spot shows as far as the beam lights it, narrowing a little as the eye darts on, and the spots it moved on from fade behind it.
    const shown = radius * (0.88 + 0.12 * settled)
    spot.uniforms.spot.value.set(spotX, spotY, shown, power)
    spot.uniforms.feather.value = feel.feather
    spot.uniforms.lines.value = this.look === 'radiograph' ? feel.radiograph : feel.lines
    spot.uniforms.rim.value = feel.rim
    spot.uniforms.scanlines.value = feel.scanlines
    spot.uniforms.sway.value = feel.sway
    spot.uniforms.swayRate.value = feel.swayRate
    spot.uniforms.clock.value = time
    this.follow(spotX, spotY, shown, power)
  }

  /** Counts the seconds since it was done, which it is from when it no longer `stays`, and since it began to vanish, telling the moments it turns to whoever watches a last time and begins to vanish, by the next arrival the game’s seed rolls unless it was given one. */
  private finish(step: number, stays: boolean) {
    if (this.finished === undefined) {
      if (stays) {
        return
      }
      this.finished = 0
      // Glancing at them already, it just keeps looking.
      if (this.glanced !== 'away') {
        this.moments.push({kind: 'glance'})
      }
    }
    this.finished += step
    if (this.leaving !== undefined) {
      this.leaving += step
    } else if (this.finished >= feel.farewell) {
      this.leaving = this.finished - feel.farewell
      this.departure ??= nextEyeArrival()
      this.moments.push({
        kind: 'leave',
        arrival: this.departure,
      })
    }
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

  /** How much the eye looks at whoever watches by now, as it glances at them now and then while it skims the work, telling the moments it turns to them and back: darting on, it lands on its spot first, and perceiving nobody, it skips the glance. */
  private glancing({appear}: EyeArrival) {
    if (this.age < appear || !(feel.glanceEvery > 0)) {
      return 0
    }
    const since = this.clock - this.nextGlance
    const lasting = Math.max(feel.glanceFor, glanceTurn * 2)
    if (since > lasting) {
      this.nextGlance = this.rollGlance(this.clock)
      this.glanced = 'none'
      return 0
    }
    if (since < 0) {
      return 0
    }
    if (this.glanced === 'none') {
      if (this.path.dart) {
        this.nextGlance = this.clock
        return 0
      }
      // Perceiving nobody, it skips the glance.
      if (!this.perceived) {
        this.nextGlance = this.rollGlance(this.clock)
        return 0
      }
      this.glanced = 'away'
      this.moments.push({kind: 'glance'})
    }
    if (this.glanced === 'away' && since >= lasting - glanceTurn) {
      this.glanced = 'back'
      this.moments.push({kind: 'return'})
    }
    return smoothstep(0, glanceTurn, since) * (1 - smoothstep(lasting - glanceTurn, lasting, since))
  }

  /**
   * Whether the eye perceives whoever watches at `viewer`, in the work’s space: `looking` its way, so it only ever looks back at them, in front of the work, no farther from its middle than `feel.perception` to walk, as `perceptualDistance` has it, wherever on the work the eye floats, and in sight from where it does.
   * The work’s space is the world’s turned about the upright, so climbing counts as it does there, while the legs on the floor run along the wall and out of it.
   */
  private perceives(viewer: Vector3Like, looking: boolean) {
    if (!looking || viewer.z <= this.work.front || perceptualDistance(this.middle, viewer) > feel.perception) {
      return false
    }
    return this.work.sees?.(this.anchor, viewer) ?? true
  }

  /** When the eye glances at whoever watches next, some seconds after `from`: `feel.glanceEvery` on average, never sooner than a quarter of that. */
  private rollGlance(from: number) {
    const every = Math.max(feel.glanceEvery, 0.5)
    return from + every * (0.25 - 0.75 * Math.log(Math.max(1e-6, this.random())))
  }

  /** Whether it stays, however soon the caption is written: until it popped in, landed on its spot if it darts on and skimmed the work for `feel.minimum` seconds with the X-ray to show, which it waits for until it has been there for `feel.xrayPatience` seconds; where none will come, until it has been there for its minimum. */
  private staying({appear}: EyeArrival) {
    if (this.age < appear || this.path.dart) {
      return true
    }
    if (this.mask) {
      return this.scanned < feel.minimum
    }
    return this.age < (this.missed ? feel.minimum : Math.max(feel.minimum, feel.xrayPatience))
  }
}
