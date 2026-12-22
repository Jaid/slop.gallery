import type {EyeArrival} from '#src/eye_arrivals/index.ts'
import type {ArtworkCrop} from '#src/lib/gallery/artworkCrop.ts'
import type {Tween} from '#src/lib/tweens.ts'
import type {XrayLook} from '#src/lib/xray/index.ts'
import type GazeVisuals from './GazeVisuals.ts'
import type {Dart} from './ScanPath.ts'
import type {Hues} from 'absent-hue'
import type {Vector3Like} from 'three/webgpu'
import type {WireframeMask} from 'wireframe-mask'

import {clamp, lerp} from 'math'
import {mulberry32} from 'math/random'
import {Box3, Matrix4, Quaternion, Vector3} from 'three/webgpu'

import ArrivalStage from '#src/eye_arrivals/base/ArrivalStage.ts'
import perceptualDistance from '#src/lib/perceptualDistance.ts'
import {ease} from '#src/lib/tweens.ts'

import {pupilPlace} from './CuratorEye.ts'
import feel from './feel.ts'
import {irisColorsOf, lightOf} from './light.ts'
import nextEyeArrival from './nextEyeArrival.ts'
import {saliencyOf} from './saliency.ts'
import ScanPath from './ScanPath.ts'
import {trailLength} from './ScanSpot.ts'

/** a place the eye may float at in front of a work, in meters in the work’s space */
export type EyePlace = Readonly<{
  /** the box the eye keeps within there as it drifts about and leans after what it looks at, grown by its radius as it swells at most and some room to spare */
  bounds: Box3
  /** where it floats, about which it drifts, and which its beam leaves for the work from */
  home: Vector3
}>
/** how the eye came by its place in front of a work, see {@link placeEye}: rolled anywhere from `feel.beyond` past the work’s edges, rolled again within `feel.within` of them, or in front of the work’s middle */
export type EyeRoll = 'beyond' | 'middle' | 'within'
/**
 * Something the gaze did during an update, which its sound follows: the eye popped in, coming out of the work and out to its place to look at the work’s middle, as long as its arrival has it (see `EyeArrival`), darted on to its next spot or came to rest after such a dart (see `Dart`), turned to glance at whoever watches or to stare at them as they stand close and back to the work, noticed the caption is written and turned to watch the name plate roll to it, flew to the work’s name plate to stare at it from up close, taking `feel.approach`, and got there, or began to vanish, going back into the work, as long as its arrival has it; popping in and vanishing, it tells which arrival that is.
 */
export type GazeMoment = Dart & {
  readonly kind: 'dart' | 'land'
} | Readonly<{
  arrival: EyeArrival
  kind: 'appear' | 'leave'
}> | Readonly<{
  kind: 'arrive' | 'fly' | 'glance' | 'notice' | 'return'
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
/** how far the eye has turned from the spot it looks at on the work to the work’s name plate and on to whoever watches, how far it has flown from where it floats to stare at the plate from up close, a little past 1 as it swings past where it stares from, and how far it has vanished, each 0–1 */
type Turn = Readonly<{
  flown: number
  plate: number
  vanished: number
  viewer: number
}>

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
/** how many seconds the X-ray takes to fade in once the spot, dark until then, has it to show */
const revealing = 0.25
/** how many seconds the eye takes to turn toward whoever watches it and back */
const glanceTurn = 0.18
/** how many seconds the eye takes to turn from the work to its name plate as it notices the caption is written */
const plateTurn = 0.3
/** how many seconds the eye takes to turn from the name plate to whoever watches it before it vanishes */
const farewellTurn = 0.25
/** how many seconds the eye’s regard takes to turn most of the way, two thirds, to whoever watches as it comes to perceive them, or away from them as it loses them, see `feel.perception` */
const regardTime = 0.15
/** how the eye starts as it notices the caption is written, at a `feel.startle` of 1: how much wider its pupil opens and how much it swells, never past the room it keeps for it, see {@link swelling}, and the seconds that takes to rise and then to die down to a third */
const startling = {
  pupil: 0.08,
  swell: 0.12,
  rise: 0.06,
  fade: 0.3,
}
/** not turned away from the work at all */
const unturned: Turn = {
  flown: 0,
  plate: 0,
  viewer: 0,
  vanished: 0,
}
/** how fast the eye leans after what it looks at, per second, so a glance across the work doesn’t jerk it along */
const leaning = 3
/** how much larger than its radius the eye swells at most, as it starts, which the room it keeps leaves room for */
const swelling = 0.18
/** how the eye flies to the name plate to stare at it from up close: slow off the mark and a little past where it stares from, settling back onto it */
const flying: Tween = {
  curve: 'smooth',
  elasticness: 0.06,
  superellipse: 1,
}
/** how much narrower the eye’s pupil is while it stares at the name plate from up close, as if it focused on the lettering */
const peering = 0.05
/** how much of its drift the eye keeps while it stares at the name plate from up close, holding steadier to read it, so it keeps to the plate’s middle and clear of the plate */
const steadied = 0.3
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
  // It pops in at its home and leans from there `lean` of the way toward any point of the work it looks at, drifting about wherever it is; as it starts, it swells past its radius by {@link swelling} at most.
  const middle = new Vector3(home.x * (1 - feel.lean), home.y * (1 - feel.lean), home.z)
  const lean = new Vector3(feel.lean * width / 2, feel.lean * height / 2, 0)
  const bounds = new Box3
  bounds.setFromPoints([home, middle.clone().sub(lean), middle.add(lean)])
  const spare = sway.clone().multiplyScalar(feel.wander * size).addScalar(eyeRadiusOf(size) * (1 + swelling) + clearance)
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

/** How many seconds after it is done the eye flies to the name plate: it notices the caption is written and watches the plate roll. */
const flyingAfter = () => feel.notice + feel.watch
/** How many seconds after it is done the eye looks at whoever watches it a last time, once it has flown to the name plate and stared at it from up close. */
const staredAfter = () => flyingAfter() + feel.approach + feel.stare
/** How many seconds after it is done the eye begins to vanish, once it has looked at whoever watches it. */
const leavingAfter = () => staredAfter() + feel.farewell
/** How far the eye has turned, flown and vanished `finished` seconds after it was done, see {@link Gaze.done}, taking `vanish` seconds to vanish. */
function finishing(finished: number, vanish: number): Turn {
  const stared = staredAfter()
  const vanished = clamp((finished - leavingAfter()) / vanish, 0, 1)
  return {
    plate: smoothstep(feel.notice, feel.notice + plateTurn, finished),
    flown: ease(flying, clamp((finished - flyingAfter()) / Math.max(feel.approach, 1e-3), 0, 1)),
    viewer: Math.max(smoothstep(stared, stared + farewellTurn, finished), smoothstep(0, 0.35, vanished)),
    vanished,
  }
}
/** Where the eye stares from up close at the name plate whose box is `plate`, into `into`: `feel.plateDistance` in front of its face, level with its middle across, its ball, `ball` meters in radius, `feel.plateClearance` clear of the plate’s top edge, or of its bottom edge where the eye floats `from` below the plate’s middle, so it flies there the shorter way. */
function nearPlate(plate: Box3, from: Vector3Like, ball: number, into: Vector3) {
  plate.getCenter(into)
  const y = from.y < into.y ? plate.min.y - ball - feel.plateClearance : plate.max.y + ball + feel.plateClearance
  return into.set(into.x, y, plate.max.z + feel.plateDistance)
}
const up = new Vector3(0, 1, 0)
const facing = new Matrix4
const toViewer = new Quaternion
const toPlate = new Quaternion
const toMiddle = new Quaternion
const target = new Vector3
const forward = new Vector3
/** the middle of the name plate, which the eye watches */
const plateMiddle = new Vector3
/** where the eye stares at the name plate from up close */
const near = new Vector3

/**
 * The curator’s gaze on a work while the curator writes the work’s caption: once the work has hung for `feel.delay` seconds and, where it was told to wait for the work’s X-ray, see {@link expectXray}, once that is there, its eye pops in somewhere in front of the work with room for it, see {@link placeEye}, coming out of the work’s image and out to its place the way its arrival has it, the next one the game’s seed rolls as it pops in unless it is given one, see `EyeArrival`, looking at the work’s middle, and skims the work from there, on to its region of interest if it knows it by then, see {@link heed}, the beam from its pupil lighting a spot that shows the work’s X-ray, see `xrayEngine`, in the hue absent from the work, see {@link tint}, and only dark while it has none, as one that failed or took too long leaves it, resting on the busy parts of the work longer and more often, see {@link ScanPath}. Now and then it lands on its spot and glances at whoever watches, if it perceives them, see `feel.perception`, its beam going out meanwhile; whoever it perceives within `feel.closeRange`, it stares at instead of skimming once it has looked on from the work’s middle, until they step back. Once the caption is written, but no sooner than `feel.minimum` seconds after it popped in, staring or not, it is {@link done}: the work’s name plate rolls to the caption, which the eye notices, starting a little, and turns to watch, its beam going out, then flies to the plate and stares at it from up close, before it looks at whoever watches a last time, or else at the work’s middle, and vanishes back into the work the way its arrival has it.
 * It moves the visuals it is given every frame, in the space of the work they stand in, and tells its {@link moments} along the way.
 */
export default class Gaze {
  /** what it did during its last update, in order, which its sound follows */
  readonly moments: Array<GazeMoment> = []
  /** seconds since it appeared */
  private age = 0
  /** where the eye floats but for its drift, as its last update left it: in front of the work, leaning after what it looks at, where it stares at the name plate from up close, or on its way between the two; it sees whoever watches from there */
  private readonly anchor = new Vector3
  /** how brightly its beam shines, 0–1, as its last update left it */
  private beaming = 0
  private clock = 0
  /** the work’s region of interest, as it was told last, see {@link heed} */
  private crop: ArtworkCrop | undefined
  /** seconds since it was done, while it is, see {@link done} */
  private finished: number | undefined
  /** how far into its current glance at whoever watches it has turned: not yet, to them, or back to the work */
  private glanced: 'away' | 'back' | 'none' = 'none'
  /** the work’s hues, once counted, whose absent one its light takes */
  private hues: Hues | undefined
  /** seconds the work has hung, counting on until the eye pops in, see {@link update} */
  private hung: number
  /** how far the eye leans after the spot it looks at, from where it floats, in meters */
  private readonly lean = new Vector3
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
  /** how far it had turned and vanished as it was turned active again while it was done, which it turns back from over a glance’s turn, and the seconds since */
  private resumed: {
    since: number
    turn: Turn
  } | undefined
  /** how much of its X-ray the spot shows, as it fades in once there */
  private reveal = 0
  /** what it rolls its place by, see {@link placeEye} */
  private readonly rolls: ReadonlyArray<number>
  /** whether it has the work’s X-ray to show */
  private seen = false
  /** what its arrival moves: the eye and the painting it comes out of */
  private readonly stage: ArrivalStage
  /** how far it has turned to stare at whoever watches as they stand close, see `feel.closeRange`, from 0 while it doesn’t to 1 */
  private staring = 0
  private readonly trail: Array<TrailSample> = []
  /** how far it has turned to the name plate and to whoever watches as it is done, and how far it has vanished, as its last update left it */
  private turn = unturned
  /** seconds since the gaze began, counting on until the eye pops in, which it waits for the work’s X-ray no longer than `feel.xrayPatience` of, see {@link expectXray} */
  private waited = 0
  /** whether the eye waits for the work’s X-ray before it pops in, see {@link expectXray} */
  private waiting = false

  /** A gaze on the work, as `visuals` show it, rolled from `seed`, on a work that has hung for `hung` seconds by now, long enough to show it at once unless told, its eye coming out of the work and going back into it the way `arrival` has it, or else the next one the game rolls once it pops in, see {@link nextEyeArrival}. */
  constructor(readonly visuals: GazeVisuals, readonly work: GazedWork, seed: number, hung = Infinity, private arrival?: EyeArrival) {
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

  /** whether it is done: the caption written and its minimum up, from when the work’s name plate rolls to the caption, which it watches, until it is gone, unless it is turned active again meanwhile */
  get done() {
    return this.finished !== undefined
  }

  /** whether it has vanished, which only one that is done does */
  get gone() {
    return this.finished !== undefined && this.arrival !== undefined && this.finished >= leavingAfter() + this.arrival.vanish
  }

  /** how brightly its beam shines, from 0 while the eye pops in, glances at whoever watches, watches the name plate or vanishes to 1 while it skims the work, as its last update left it */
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

  /**
   * Has the eye wait for the work’s X-ray before it pops in, so its spot shows the X-ray from the first rather than dark: once the work has hung for `feel.delay` seconds, it pops in only once the X-ray is there, it won’t come (see {@link missXray}) or `feel.xrayPatience` seconds have passed since the gaze began, showing dark until it comes, if at all.
   * A wireframe is drawn in about a tenth of a second, which the delay covers on a work just hung; a radiograph an AI paints (`?xray_engine=ai`) takes about ten seconds, unless it was painted ahead, like a fusion’s result as it flipped out of its portal.
   */
  expectXray() {
    this.waiting = true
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

  /** Lets the gaze know the work’s X-ray won’t come, so its eye waits for it no longer, unless it has one to show already. */
  missXray() {
    if (!this.seen) {
      this.missed = true
    }
  }

  /** Shows the work’s X-ray in the spot, a wireframe unless its `look` says otherwise, fading it in the first time, and lets the eye know where the work is busy. */
  see(mask: WireframeMask, look: XrayLook = 'wireframe') {
    if (mask === this.mask) {
      return
    }
    this.mask = mask
    this.look = look
    this.visuals.spot.show(mask)
    this.path.saliency = saliencyOf(mask)
    this.seen = true
  }

  /** Lets the gaze know the work’s hues, of which its light takes the one absent from the work, see `feel.light`. */
  tint(hues: Hues | undefined) {
    this.hues = hues
  }

  /**
   * Moves the gaze on by `delta` seconds, with whoever watches at `viewer` and the box the work’s name plate takes up at `plate`, in the work’s space: until the work has hung for `feel.delay` seconds and, where it waits for the work’s X-ray, see {@link expectXray}, until that is there, nothing shows of it; then, while `active`, and in any case until it has been there for `feel.minimum` seconds, it appears and skims the work, otherwise it is {@link done}, watches the name plate roll to the caption, flies to it, stares at it from up close and vanishes, until it is {@link gone}; turned active again meanwhile, it turns back to the work, flies back if it flew off and skims on. Without a name plate, it stays where it floats and keeps looking where it looked while it would watch one.
   */
  update(delta: number, viewer: Vector3Like, active: boolean, plate?: Box3) {
    const step = clamp(delta, 0, 0.1)
    const {moments} = this
    moments.length = 0
    // Nothing shows of it until the work has hung a while and its X-ray is there, also if the caption is written meanwhile.
    if (this.age === 0 && !this.due(step)) {
      return
    }
    // It finds its place as it pops in, where nothing stands in its way as things stand by then, like whoever just hung the work.
    this.place ??= placeEye(this.work, this.rolls)
    if (this.age === 0) {
      this.anchor.copy(this.place.home)
    }
    // Only an eye that pops in takes a roll, so one whose work left its wall before that costs none.
    this.arrival ??= nextEyeArrival()
    const {arrival} = this
    // It regards whoever watches only while it perceives them, turning its regard to them and away gently as they come and go.
    this.perceived = this.perceives(viewer)
    const perceiving = this.perceived ? 1 : 0
    this.regard = this.regard === undefined ? perceiving : perceiving + (this.regard - perceiving) * Math.exp(-step / regardTime)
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
    const size = this.size
    const ball = eyeRadiusOf(size)
    // Where it flies to stare at the name plate from up close, the shorter way from where it floats.
    const plateAt = plate?.getCenter(plateMiddle)
    const nearAt = plate && nearPlate(plate, this.place.home, ball, near)
    this.finish(step, active || this.age < feel.minimum, Boolean(nearAt), arrival)
    const stared = this.stareAt(step, this.perceived && perceptualDistance(this.middle, viewer) <= feel.closeRange)
    if (this.seen) {
      this.reveal = Math.min(1, this.reveal + step / revealing)
    }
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
    const glanced = this.glancing(arrival)
    // It darts on only while it looks at the work: popped in, glancing at nobody, staring at nobody and not done.
    const darting = this.path.dart
    this.path.update(step, radius, appeared >= 0.9 && this.glanced === 'none' && this.staring === 0 && this.finished === undefined)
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
    const {flown, plate: watching, vanished, viewer: farewell} = this.turned(arrival)
    // It looks at whoever watches now and then while it skims, all along while they stand close and before it vanishes, or at the work’s middle where it perceives nobody; a glance it lost them during it ends.
    const glance = Math.max(glanced * this.regard, stared * this.regard, farewell)
    const {settled} = this.path
    const power = smoothstep(0.7, 1, appeared) * (1 - smoothstep(0, 0.3, vanished)) * (1 - glance) ** 2 * (1 - watching) ** 2 * (1 - flown) ** 2
    this.beaming = power
    // Where the eye looks on the work, in meters from its middle.
    const spotX = (this.path.point.x - 0.5) * width
    const spotY = (this.path.point.y - 0.5) * height
    // The eye floats in front of the work, drifting about and leaning after what it looks at, or flies to the name plate to stare at it from up close, drifting less there.
    const [a, b, c, d] = this.phases
    const time = this.clock
    const wander = feel.wander * size * (nearAt ? lerp(1, steadied, clamp(flown, 0, 1)) : 1)
    const {home} = this.place
    this.lean.lerp(target.set((spotX - home.x) * feel.lean, (spotY - home.y) * feel.lean, 0), 1 - Math.exp(-leaning * step))
    this.anchor.copy(home).add(this.lean)
    if (nearAt && flown > 0) {
      this.anchor.lerp(nearAt, flown)
    }
    eye.position.set(wander * sway.x * Math.sin(time * 0.31 + a), wander * sway.y * Math.sin(time * 0.43 + b), wander * sway.z * Math.sin(time * 0.23 + c)).add(this.anchor)
    const startled = this.startled() * feel.startle
    eye.scale.setScalar(ball * (1 + Math.min(startling.swell * startled, swelling)))
    // It turns between the spot, the name plate and whoever watches.
    target.set(spotX, spotY, imageDepth)
    eye.quaternion.setFromRotationMatrix(facing.lookAt(target, eye.position, up))
    if (watching > 0) {
      toPlate.setFromRotationMatrix(facing.lookAt(target.copy(plateAt ?? target), eye.position, up))
      eye.quaternion.slerp(toPlate, watching)
    }
    toViewer.setFromRotationMatrix(facing.lookAt(target.copy(viewer), eye.position, up))
    if (this.regard < 1) {
      toMiddle.setFromRotationMatrix(facing.lookAt(target.copy(this.middle), eye.position, up))
      toViewer.slerpQuaternions(toMiddle, toViewer, this.regard)
    }
    eye.quaternion.slerp(toViewer, glance)
    // It comes out of the work’s image as it pops in and goes back into it as it vanishes, wherever it floats and looks by then.
    arrival.move(this.stage, ball, appeared, vanished)
    // Its pupil narrows as it rests on a spot, as if it focused, the more as it stares at the name plate from up close, widens to look at whoever watches and opens wide for a moment as it notices the caption is written.
    const peered = nearAt ? peering * smoothstep(0.6, 1, flown) : 0
    eye.uniforms.pupil.value = 0.38 - (0.08 * settled + peered) * (1 - glance) + 0.03 * glance + startling.pupil * startled + 0.012 * Math.sin(time * 1.3 + d)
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
    // The spot shows as far as the beam lights it, dark until the work’s X-ray is there to fade in, narrowing a little as the eye darts on, and the spots it moved on from fade behind it.
    const shown = radius * (0.88 + 0.12 * settled)
    spot.uniforms.spot.value.set(spotX, spotY, shown, power)
    spot.uniforms.reveal.value = this.reveal
    spot.uniforms.feather.value = feel.feather
    spot.uniforms.lines.value = this.look === 'radiograph' ? feel.radiograph : feel.lines
    spot.uniforms.rim.value = feel.rim
    spot.uniforms.scanlines.value = feel.scanlines
    spot.uniforms.sway.value = feel.sway
    spot.uniforms.swayRate.value = feel.swayRate
    spot.uniforms.clock.value = time
    this.follow(spotX, spotY, shown, power)
  }

  /** Whether the eye may pop in by now, counting `step` seconds more: once the work has hung for `feel.delay` seconds and, where it waits for the work’s X-ray, see {@link expectXray}, once that is there, it won’t come or the gaze ran out of patience for it. */
  private due(step: number) {
    this.hung += step
    this.waited += step
    if (this.waiting && (this.seen || this.missed || this.waited >= feel.xrayPatience)) {
      this.waiting = false
    }
    return this.hung >= feel.delay && !this.waiting
  }

  /** Counts the seconds since it was done while it isn’t `skimming`, telling the moments it notices the caption is written, flies to the name plate and gets there, if it `flies` to one, looks at whoever watches a last time and begins to vanish by its `arrival`; told to skim again while done, it turns back from wherever it had turned and flies back. */
  private finish(step: number, skimming: boolean, flies: boolean, arrival: EyeArrival) {
    if (this.resumed) {
      this.resumed.since += step
    }
    if (skimming) {
      if (this.finished !== undefined) {
        this.resumed = {
          since: 0,
          turn: this.turn,
        }
        this.finished = undefined
        // Its next glance at whoever watches waits as long as any.
        if (this.glanced === 'none') {
          this.nextGlance = this.rollGlance(this.clock)
        }
      }
      return
    }
    const before = this.finished ?? -Infinity
    const finished = (this.finished ?? 0) + step
    this.finished = finished
    const told: Array<[number, GazeMoment]> = [[feel.notice, {kind: 'notice'}]]
    if (flies) {
      told.push([flyingAfter(), {kind: 'fly'}], [flyingAfter() + feel.approach, {kind: 'arrive'}])
    }
    told.push([staredAfter(), {kind: 'glance'}], [leavingAfter(), {
      kind: 'leave',
      arrival,
    }])
    for (const [at, moment] of told) {
      if (before < at && finished >= at) {
        this.moments.push(moment)
      }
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

  /** How much the eye looks at whoever watches by now, as it glances at them now and then while it skims the work, telling the moments it turns to them and back: darting on, it lands on its spot first, done, it begins no glance, though one it began goes on, and perceiving nobody or staring at them already, it skips it. */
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
      if (this.finished !== undefined || this.path.dart) {
        this.nextGlance = this.clock
        return 0
      }
      // Perceiving nobody, it skips the glance, and so it does staring at whoever watches already.
      if (!this.perceived || this.staring) {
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
   * Whether the eye perceives whoever watches at `viewer`, in the work’s space: in front of the work, no farther from its middle than `feel.perception` to walk, as `perceptualDistance` has it, wherever on the work the eye floats, and in sight from where it does, also from up close to the name plate.
   * The work’s space is the world’s turned about the upright, so climbing counts as it does there, while the legs on the floor run along the wall and out of it.
   */
  private perceives(viewer: Vector3Like) {
    if (viewer.z <= this.work.front || perceptualDistance(this.middle, viewer) > feel.perception) {
      return false
    }
    return this.work.sees?.(this.anchor, viewer) ?? true
  }

  /** When the eye glances at whoever watches next, some seconds after `from`: `feel.glanceEvery` on average, never sooner than a quarter of that. */
  private rollGlance(from: number) {
    const every = Math.max(feel.glanceEvery, 0.5)
    return from + every * (0.25 - 0.75 * Math.log(Math.max(1e-6, this.random())))
  }

  /**
   * How much the eye stares at whoever watches by now, while they stand `close`, see `feel.closeRange`, telling the moments it turns to them and back, each taking a glance’s turn: it begins only while it skims, once it has looked on from the work’s middle, glances at nobody and rests on its spot, and turns back once they step back or it notices the caption is written.
   */
  private stareAt(step: number, close: boolean) {
    const kept = close && (this.finished ?? -Infinity) < feel.notice
    const before = this.staring
    const turning = before > 0 ? kept : kept && this.finished === undefined && this.path.darts > 0 && !this.path.dart && this.glanced === 'none'
    this.staring = clamp(before + (turning ? step : -step) / glanceTurn, 0, 1)
    if (before === 0 && this.staring > 0) {
      this.moments.push({kind: 'glance'})
    } else if (before > 0 && this.staring === 0) {
      this.moments.push({kind: 'return'})
    }
    return smoothstep(0, 1, this.staring)
  }

  /** How much it starts right now, 0–1, as it noticed the caption is written: wide-eyed at once, settling soon after. */
  private startled() {
    const since = (this.finished ?? -Infinity) - feel.notice
    if (!(since >= 0)) {
      return 0
    }
    return smoothstep(0, startling.rise, since) * 3 ** -(Math.max(0, since - startling.rise) / startling.fade)
  }

  /** How far it has turned to the name plate and to whoever watches as it is done, how far it has flown to the plate and how far it has vanished, or still turns and flies back from as it was turned active again meanwhile, flying back the way it flies there, as long, without swinging past where it floats. */
  private turned({vanish}: EyeArrival) {
    let turn = this.finished === undefined ? unturned : finishing(this.finished, vanish)
    const {resumed} = this
    if (resumed) {
      const left = 1 - smoothstep(0, glanceTurn, resumed.since)
      const back = ease(flying, clamp(resumed.since / Math.max(feel.approach, 1e-3), 0, 1))
      turn = {
        plate: Math.max(turn.plate, resumed.turn.plate * left),
        flown: Math.max(turn.flown, resumed.turn.flown * (1 - back)),
        viewer: Math.max(turn.viewer, resumed.turn.viewer * left),
        vanished: Math.max(turn.vanished, resumed.turn.vanished * left),
      }
      if (resumed.since >= Math.max(glanceTurn, feel.approach)) {
        this.resumed = undefined
      }
    }
    this.turn = turn
    return turn
  }
}
