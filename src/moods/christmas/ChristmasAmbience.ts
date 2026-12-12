import type {Reverberation} from '#src/lib/audio/transformers/reverberation.ts'
import type {NoiseBed, OneShots, Range} from 'ambience-emitter'
import type {Position, RingingBody, Strike} from 'procedural-audio'

import {AmbienceLoop} from 'ambience-emitter'
import {clamp} from 'math'
import {ringBuffer} from 'procedural-audio'

import {reverberationImpulse} from '#src/lib/audio/transformers/reverberation.ts'

/** the air of a still winter night high over the roofs: a soft breeze that wanders a little and a thin draft above it. A single band-pass falls off only 6 dB per octave and lets the white noise through as hiss, so each one is cascaded. */
const beds: ReadonlyArray<NoiseBed> = [
  {
    filter: 'bandpass',
    frequency: 380,
    q: 0.7,
    stages: 3,
    volume: 0.024,
    sway: [0.1, 0.75],
    drift: [0.05, 500],
  },
  {
    filter: 'bandpass',
    frequency: 1050,
    q: 1.4,
    stages: 2,
    volume: 0.0025,
    sway: [0.25, 0.9],
    drift: [0.07, 700],
  },
]
/** the open night sky everything rings out in: long and dark, the highs dying first */
const sky: Reverberation = {
  brightness: [6000, 1400],
  decay: 2.2,
  predelay: 0.03,
  early: [[0.05, 0.18], [0.11, 0.1]],
  wet: 0.3,
}
/** the round Santa’s sleigh flies over the roofs without end: circling the listener, now sweeping close by or right overhead, now far off, its circle wandering all the while, so it comes closest from another side every lap */
const round = {
  /** meters a second it flies at, on a circle as large as the middle of its sizes */
  speed: 17,
  /** meters from its circle’s middle it flies at, swinging between these */
  radius: [20, 32] as Range,
  /** meters its circle’s middle lies off the listener, swinging between these */
  offset: [8, 24] as Range,
  /** meters over the listener it flies at, swinging between these */
  height: [12, 26] as Range,
  /** seconds each of those takes to swing back and forth once, about */
  swing: [30, 75] as Range,
  /** seconds its circle’s middle takes to wander once round the listener, about */
  drift: [80, 160] as Range,
  /** seconds from the loop setting in until the sleigh is closest for the first time */
  arrival: 3,
  /** meters within which the sleigh sounds its fullest; farther off, every layer is quieter by a power of its own of how much farther it is, see {@link presence} */
  close: 20,
  /** the hearing of its flight, which takes the highs once it is far off and only a little of the level, as each layer swells by itself */
  hearing: {
    near: 40,
    far: 400,
  },
}
/** how the flight is laid out: leg after leg, each heard along a way of its own */
const legs = {
  /** seconds a leg lasts */
  length: 8,
  /** seconds a leg’s way stays open after the next one has taken over, over which its whoosh gives way to the next one’s */
  overlap: 0.5,
  /** seconds ahead of the window being scheduled a leg is laid out, so all of it lies ahead */
  ahead: 1,
}
/** seconds the team takes for a stride of its gallop, picked anew whenever the loop starts: the bells, the hooves and the sparkles all keep time with it */
const strides: Range = [0.47, 0.53]
/** a strap of bells and how a shake rings them */
type HarnessSpec = {
  /** how far apart the two halves of every tone of a bell ring at most, as a share of it: no bell is quite round, so each of its tones rings as two close together, which beat */
  beat?: number
  /** how many bells hang on it */
  bells: number
  /** seconds a pellet takes to strike its shell again after it struck it, at least and at most */
  bounce: Range
  /** the pellet knocking against its shell: how loud, of the ring it strikes, and for how many seconds */
  click?: readonly [level: number, seconds: number]
  /** how far off its pitch a bell hangs at most, as a share of it, and its tones half as far off theirs */
  detune: number
  /** hertz the largest and the smallest bell ring at */
  pitch: Range
  /** how many shakes are rendered ahead for every context, all a little different */
  shakes: number
  /** seconds the first strikes of a shake spread over, most of them early */
  spread: number
  /** how many times a pellet strikes its shell in a shake, bouncing back, every strike a little more than half as hard as the one before */
  strikes: number
  /** how likely every bell rings in a shake */
  struck: number
  /** the tones a bell rings: multiples of its pitch, shares of its level and seconds each takes to die away, which a larger bell rings longer */
  tones: ReadonlyArray<readonly [ratio: number, level: number, decay: number]>
}
/** a rhythm kept with the gallop: when in every stride something strikes, how hard, and how loud it sounds */
type Rhythm = {
  /** when in a stride it strikes, as a share of the stride, and how hard */
  beats: ReadonlyArray<readonly [share: number, accent: number]>
  /** how likely a beat jolts it, and how much harder that strikes it */
  jolt: readonly [chance: number, factor: number]
  /** seconds a beat comes late at most, as no team keeps time like a clock */
  lateness: number
  /** how much more quickly than the presence it swells, as its power */
  power: number
  /** how much softer than its accent a beat comes at most, as a share */
  slack: number
  volume: number
}
/** the sleigh bells of the harness: the strap they hang on, how they jingle and how every sleigh tunes them */
type SleighBells = {
  harness: HarnessSpec
  jingle: Rhythm
  /** the factor a sleigh pitches its bells by, as every sleigh has bells of its own */
  tuning: Range
  /** how far apart in pitch its shakes are at most, as a share */
  wobble: number
}

/** the sleigh bells: a short strap of four of the same size, each ringing many tones for a while, the high ones the loudest, shaken hard once a stride, all at once, with a light shake just before and just after */
const sleighBells: SleighBells = {
  harness: {
    bells: 4,
    pitch: [2200, 2360],
    tones: [[1, 0.38, 1], [1.93, 0.53, 0.8], [2.32, 0.81, 0.75], [3.31, 0.62, 0.55], [3.84, 1, 0.5], [4.21, 0.64, 0.45], [4.92, 1, 0.35], [5.37, 0.81, 0.3], [6.35, 0.6, 0.16]],
    beat: 0.004,
    detune: 0.015,
    click: [1.2, 0.0025],
    shakes: 8,
    struck: 1,
    spread: 0.05,
    strikes: 6,
    bounce: [0.006, 0.02],
  },
  jingle: {
    beats: [[0, 1], [0.53, 0.15], [0.76, 0.14]],
    jolt: [0.05, 1.3],
    lateness: 0.015,
    slack: 0.25,
    power: 1.1,
    volume: 0.08,
  },
  tuning: [0.94, 1.06],
  wobble: 0.004,
}
/** the sparkle of magic the sleigh trails: a strap of tiny bells far above the sleigh bells */
const sparkles: HarnessSpec = {
  bells: 20,
  pitch: [11_000, 17_500],
  tones: [[1, 1, 0.4], [1.27, 0.4, 0.25]],
  detune: 0.03,
  shakes: 6,
  struck: 0.8,
  spread: 0.24,
  strikes: 3,
  bounce: [0.01, 0.03],
}
/** how the sparkles jingle, a stride behind the sleigh: twice a stride, the second softer */
const sparkle: Rhythm = {
  beats: [[0, 1], [0.5, 0.62]],
  jolt: [0.08, 1.6],
  lateness: 0.025,
  slack: 0.15,
  power: 2,
  volume: 0.042,
}
/** the reindeer’s hooves while the team touches down: three thuds a stride, just after the bells, the last the heaviest */
const hooves: Rhythm = {
  beats: [[0.14, 0.8], [0.3, 0.65], [0.44, 1]],
  jolt: [0, 1],
  lateness: 0.01,
  slack: 0.3,
  power: 1.2,
  volume: 0.48,
}
/** how a hoof strikes: a dull knock over a deeper thump, both of noise, no tone in either, like a hoof on packed snow */
const hoofbeat = {
  /** how far off its pitch every hoof strikes at most, as a share */
  detune: 0.1,
  /** the knock and the thump: hertz each is tuned to, how sharply, seconds it lasts and a share of the volume */
  knock: {
    frequency: 220,
    q: 0.8,
    seconds: 0.07,
    level: 1,
  },
  thump: {
    frequency: 110,
    q: 1.2,
    seconds: 0.1,
    level: 1.6,
  },
}
/** the team touching down now and then: running a few strides, then lifting off and floating on again, so its hooves sound only for a moment every so often */
const touchdowns = {
  /** seconds the team floats between touchdowns */
  aloft: [12, 26] as Range,
  /** seconds from the loop setting in until it first touches down */
  first: [5, 9] as Range,
  /** strides it runs each time, the first starting on a stride */
  strides: [3, 5] as Range,
  /** strides its hooves take to strike in full as it lands, and to fall silent as it lifts off */
  landing: 0.5,
  liftoff: 1,
}
/** the air the sleigh rushes through: a band of noise that rises as the sleigh comes closer and sinks as it leaves, with a hiss above it */
const whoosh = {
  /** hertz the band is tuned to far away and close by, rising between them with the presence */
  frequency: [200, 800] as Range,
  /** octaves the band rises above that while the sleigh heads straight for the listener, and sinks below while it heads straight away */
  skew: 0.3,
  /** the factor a sleigh tunes its whole whoosh by, picked anew whenever the loop starts */
  tuning: [0.85, 1.15] as Range,
  q: 0.8,
  stages: 2,
  power: 1.2,
  volume: 0.08,
  /** the hiss: the factor of the band’s tuning it is tuned to, how sharp it is, the power of the presence it swells by and how loud it is */
  air: {
    tuning: 2.2,
    q: 0.7,
    power: 2,
    volume: 0.005,
  },
}
/** points a second of the curves the whoosh follows */
const curveRate = 30

/** a leg of the flight, laid out at once: what the sleigh sounds along it, heard from where it is, and what it trails, heard from where it was a stride before */
type Leg = {
  start: number
  team: OneShots
  trail: OneShots
}
/** the flight while the loop plays */
type Flight = {
  /** where the sleigh is at `time`, in the context’s seconds */
  at: (time: number) => Position
  /** when the next touchdown is due, which then sets in with the next stride */
  landing: number
  /** the legs laid out that may still sound, each ending where the next one starts */
  legs: Array<Leg>
  /** when the next leg starts */
  next: number
  /** when the first stride set in */
  origin: number
  /** seconds a stride takes */
  stride: number
  /** the touchdowns planned that may still sound, each from the stride it sets in with to the one it ends before */
  touchdowns: Array<readonly [start: number, end: number]>
  /** the factor the bells are pitched by */
  tuning: number
  /** the factor the whoosh is tuned by */
  whoosh: number
}
/** a harness rendered for a context: its bells and as many shakes of them as are ready */
type Harness = {
  bells: ReadonlyArray<RingingBody>
  shakes: Array<AudioBuffer>
}

const harnesses = new WeakMap<BaseAudioContext, Map<HarnessSpec, Harness>>
/** How present the sleigh is `distance` meters away, 0–1: fully within {@link round.close}, and inversely to its distance beyond. */
function presence(distance: number) {
  return Math.min(1, round.close / Math.max(distance, Number.EPSILON))
}
/** A factor at random up to `share` above or below 1. */
function off(share: number) {
  return 1 + (Math.random() * 2 - 1) * share
}
/** The bells of a harness made to `spec`, from the largest to the smallest, each a little out of tune. They all hang in the middle: the sleigh is heard from one point, so its flyby takes it in mono anyway. */
function hangBells(spec: HarnessSpec): ReadonlyArray<RingingBody> {
  const [lowest, highest] = spec.pitch
  return Array.from({length: spec.bells}, (_, index) => {
    const pitch = lowest * (highest / lowest) ** (index / (spec.bells - 1)) * off(spec.detune)
    const size = Math.sqrt(lowest / pitch)
    return {
      modes: spec.tones.flatMap(([ratio, level, decay]) => {
        const frequency = pitch * ratio * off(spec.detune / 2)
        if (!spec.beat) {
          return [[frequency, level, decay * size] as const]
        }
        // the two halves, one louder than the other, as far apart as this bell is out of round
        const apart = spec.beat * (0.3 + Math.random() * 0.7) / 2
        const louder = 0.55 + Math.random() * 0.3
        return [[frequency * (1 - apart), level * louder, decay * size] as const, [frequency * (1 + apart), level * (1 - louder), decay * size] as const]
      }),
      click: spec.click,
    }
  })
}
/** One shake of `bells`, rendered for `context` as `spec` says: most of the bells ring, each pellet striking its shell a few times, ever softer. */
function renderShake(context: BaseAudioContext, bells: ReadonlyArray<RingingBody>, spec: HarnessSpec) {
  const strikes: Array<Strike> = []
  for (const index of bells.keys()) {
    if (Math.random() > spec.struck) {
      continue
    }
    let time = spec.spread * Math.random() ** 1.4
    let strength = 0.5 + Math.random() * 0.5
    for (let strike = 0; strike < spec.strikes; strike++) {
      strikes.push([time, index, strength])
      time += spec.bounce[0] + Math.random() * (spec.bounce[1] - spec.bounce[0])
      strength *= 0.6
    }
  }
  return ringBuffer(context, bells, strikes, {peak: 1})
}
/** the straps every context renders shakes of */
const straps = [sleighBells.harness, sparkles]
/** The shakes of both straps rendered for `context` so far: the first of each at once, then one more each time, of the strap furthest from all it should have, as rendering one takes a few milliseconds and the first ones longer. */
function shakesFor(context: BaseAudioContext) {
  let rendered = harnesses.get(context)
  if (rendered) {
    const fill = (spec: HarnessSpec) => rendered!.get(spec)!.shakes.length / spec.shakes
    const lacking = straps.filter(spec => fill(spec) < 1).toSorted((a, b) => fill(a) - fill(b)).at(0)
    if (lacking) {
      const strap = rendered.get(lacking)!
      strap.shakes.push(renderShake(context, strap.bells, lacking))
    }
  } else {
    rendered = new Map(straps.map(spec => {
      const bells = hangBells(spec)
      return [spec, {
        bells,
        shakes: [renderShake(context, bells, spec)],
      }]
    }))
    harnesses.set(context, rendered)
  }
  return {
    bells: rendered.get(sleighBells.harness)!.shakes,
    sparkles: rendered.get(sparkles)!.shakes,
  }
}

/** The Christmas Orb’s Christmas Eve: Santa’s sleigh circling over the roofs. It flies round and round the listener, now sweeping close by or right overhead, now far off, its sleigh bells jingling with every stride of the team, which touches down now and then for a few strides, the air whooshing past, all of it rising in pitch as it comes closer and falling as it leaves and trailing a sparkle of magic, over the breeze of a still winter night and ringing out in it. */
export default class ChristmasAmbience extends AmbienceLoop {
  /** the flight while it plays */
  private flight?: Flight

  constructor() {
    super({
      id: 'mood-christmas',
      title: 'Christmas Eve',
      gain: 0.29,
    })
  }

  protected override get beds() {
    return beds
  }

  /** Lets the loop ring out in the night sky, under itself. */
  protected override route(level: GainNode, context: BaseAudioContext) {
    const outlet = new GainNode(context)
    const convolver = new ConvolverNode(context, {
      buffer: reverberationImpulse(context, sky),
      disableNormalization: true,
    })
    level.connect(outlet)
    level.connect(convolver).connect(new GainNode(context, {gain: sky.wet})).connect(outlet)
    return outlet
  }

  protected override schedule(from: number, until: number) {
    this.flight ??= this.takeOff(from)
    const {flight} = this
    const shakes = shakesFor(this.context)
    while (flight.next < until + legs.ahead) {
      flight.legs.push(this.fly(flight, flight.next))
      flight.next += legs.length
    }
    // A leg whose next one has started by now sounds nothing more.
    flight.legs = flight.legs.filter((_, index, all) => (all[index + 1]?.start ?? Infinity) > from)
    while (flight.landing < until) {
      const start = flight.origin + Math.ceil((flight.landing - flight.origin) / flight.stride) * flight.stride
      const end = start + Math.round(this.vary(touchdowns.strides)) * flight.stride
      flight.touchdowns.push([start, end])
      flight.landing = end + this.vary(touchdowns.aloft)
    }
    flight.touchdowns = flight.touchdowns.filter(([, end]) => end > from)
    const {jingle, wobble} = sleighBells
    for (const [time, strength] of this.beats(flight, jingle, from, until)) {
      this.shake(this.legAt(flight, time).team, time, jingle.volume * strength, flight.tuning * off(wobble), shakes.bells)
    }
    for (const [time, strength] of this.beats(flight, hooves, from, until)) {
      const footing = this.footing(flight, time)
      if (footing) {
        this.hoof(this.legAt(flight, time).team, time, hooves.volume * strength * footing)
      }
    }
    // The trail sounds from where the sleigh was a stride before, so it shakes a stride later, too.
    for (const [time, strength] of this.beats(flight, sparkle, from, until)) {
      this.sparkle(this.legAt(flight, time).trail, time + flight.stride, sparkle.volume * strength, shakes.sparkles)
    }
  }

  override stop(fade?: number) {
    super.stop(fade)
    // The legs’ one-shots belong to what just stopped; the next start takes off anew.
    this.flight = undefined
  }

  /** The beats of `rhythm` falling within `from`–`until` of the strides the team gallops: when each strikes and how hard, the sleigh’s presence by then taken in. */
  private *beats(flight: Flight, rhythm: Rhythm, from: number, until: number) {
    for (let index = Math.max(0, Math.floor((from - flight.origin) / flight.stride)); ; index++) {
      const downbeat = flight.origin + index * flight.stride
      if (downbeat >= until) {
        return
      }
      for (const [share, accent] of rhythm.beats) {
        const time = downbeat + share * flight.stride
        if (time < from || time >= until) {
          continue
        }
        const jolt = Math.random() < rhythm.jolt[0] ? rhythm.jolt[1] : 1
        yield [time + Math.random() * rhythm.lateness, accent * jolt * (1 - Math.random() * rhythm.slack) * presence(Math.hypot(...flight.at(time))) ** rhythm.power] as const
      }
    }
  }

  /** Lays out the leg of the flight from `start` on: the ways the sleigh and its trail are heard along, a stride apart, each open a little past the leg, and the air whooshing along it. */
  private fly(flight: Flight, start: number): Leg {
    const duration = legs.length + legs.overlap
    const course = {
      at: (seconds: number) => flight.at(start + seconds),
      hearing: round.hearing,
    }
    const team = this.flyby(start, duration, course)
    this.whoosh(team, flight, start, duration)
    return {
      start,
      team,
      trail: this.flyby(start + flight.stride, duration, course),
    }
  }

  /** How firmly the team runs at `time`, 0–1: not at all while it floats, in full while it touches down, rising as it lands and falling as it lifts off. */
  private footing(flight: Flight, time: number) {
    let footing = 0
    for (const [start, end] of flight.touchdowns) {
      const landed = (time - start) / (touchdowns.landing * flight.stride)
      const lifting = (end - time) / (touchdowns.liftoff * flight.stride)
      footing = Math.max(footing, clamp(Math.min(landed, lifting), 0, 1))
    }
    return footing
  }

  /** One hoofbeat at `time` as loud as `volume`: a dull knock over a deeper thump. */
  private hoof(team: OneShots, time: number, volume: number) {
    const pitch = off(hoofbeat.detune)
    for (const {frequency, level, q, seconds} of [hoofbeat.knock, hoofbeat.thump]) {
      team.burst(time, seconds, volume * level, frequency * pitch, q, 0.002)
    }
  }

  /** The leg that sounds what happens at `time`. */
  private legAt(flight: Flight, time: number) {
    return flight.legs.findLast(leg => leg.start <= time) ?? flight.legs[0]
  }

  /** One shake of the harness at `time` as loud as `volume`, `rate` times as high as it was rendered. */
  private shake(team: OneShots, time: number, volume: number, rate: number, shakes: ReadonlyArray<AudioBuffer>) {
    team.sample(time, shakes[Math.floor(Math.random() * shakes.length)], volume, rate)
  }

  /** One shake of the sparkles at `time` as loud as `volume`. */
  private sparkle(trail: OneShots, time: number, volume: number, shakes: ReadonlyArray<AudioBuffer>) {
    trail.sample(time, shakes[Math.floor(Math.random() * shakes.length)], volume)
  }

  /** A value swinging smoothly between the ends of `range` and back over about one of {@link round.swing}, set off anywhere in its swing: two waves, so no swing is quite like the last. */
  private swinging([low, high]: Range) {
    const period = this.vary(round.swing)
    const [first, second] = [Math.random(), Math.random()].map(share => share * 2 * Math.PI)
    return (time: number) => (low + high) / 2 + (high - low) / 2 * (0.7 * Math.sin(2 * Math.PI * time / period + first) + 0.3 * Math.sin(2 * Math.PI * time / (period * 0.47) + second))
  }

  /** The flight from `from` on: a circle round a middle that lies off the listener, both wandering, and the sleigh closest by {@link round.arrival}, on the near side of the middle. */
  private takeOff(from: number): Flight {
    const radius = this.swinging(round.radius)
    const offset = this.swinging(round.offset)
    const height = this.swinging(round.height)
    const arrival = from + round.arrival
    // The middle wanders round the listener one way, the sleigh flies round the middle either way.
    const drift = 2 * Math.PI / this.vary(round.drift) * (Math.random() < 0.5 ? 1 : -1)
    const turn = round.speed / ((round.radius[0] + round.radius[1]) / 2) * (Math.random() < 0.5 ? 1 : -1)
    const aside = Math.random() * 2 * Math.PI
    return {
      at: time => {
        const middle = aside + drift * (time - arrival)
        const angle = aside + Math.PI + turn * (time - arrival)
        return [offset(time) * Math.cos(middle) + radius(time) * Math.cos(angle), height(time), offset(time) * Math.sin(middle) + radius(time) * Math.sin(angle)]
      },
      landing: from + this.vary(touchdowns.first),
      legs: [],
      next: from,
      origin: from,
      stride: this.vary(strides),
      touchdowns: [],
      tuning: this.vary(sleighBells.tuning),
      whoosh: this.vary(whoosh.tuning),
    }
  }

  /** The whoosh along a leg from `start` for `duration` seconds: the band rising with the presence, higher still while the sleigh heads for the listener and lower while it heads away, and the hiss above it, swelling in and dying out over the legs’ overlap while the leg before dies out and the next one swells in. */
  private whoosh(team: OneShots, flight: Flight, start: number, duration: number) {
    const [far, near] = whoosh.frequency
    const points = Math.max(2, Math.ceil(duration * curveRate) + 1)
    const times = Array.from({length: points}, (_, index) => start + index / (points - 1) * duration)
    const distance = (time: number) => Math.hypot(...flight.at(time))
    const shares = times.map(time => presence(distance(time)))
    // how straight the sleigh heads for the listener, 1, or away from it, −1: how quickly it comes closer, of how fast it flies
    const heading = times.map(time => {
      const [before, after] = [flight.at(time - 0.05), flight.at(time + 0.05)]
      const speed = Math.hypot(after[0] - before[0], after[1] - before[1], after[2] - before[2])
      return (distance(time - 0.05) - distance(time + 0.05)) / Math.max(speed, Number.EPSILON)
    })
    // equal in power through the overlaps, as the two whooshes are noise of their own
    const fades = times.map(time => Math.sin(Math.PI / 2 * Math.min(1, (time - start) / legs.overlap, (start + duration - time) / legs.overlap)))
    const frequencies = shares.map((share, index) => flight.whoosh * far * (near / far) ** share * 2 ** (whoosh.skew * heading[index]))
    team.sweep(start, duration, whoosh.volume, {
      frequencies,
      levels: shares.map((share, index) => share ** whoosh.power * fades[index]),
      q: whoosh.q,
      stages: whoosh.stages,
    })
    team.sweep(start, duration, whoosh.air.volume, {
      frequencies: frequencies.map(frequency => frequency * whoosh.air.tuning),
      levels: shares.map((share, index) => share ** whoosh.air.power * fades[index]),
      q: whoosh.air.q,
    })
  }
}
