import type {Reverberation} from '#src/lib/audio/transformers/reverberation.ts'
import type {Range} from 'ambience-emitter'

import {hertz} from '#src/lib/audio/pitch.ts'
import {inRoom} from '#src/lib/audio/transformers/reverberation.ts'

import PulsedAmbience from '../base/PulsedAmbience.ts'

/** something a flight of steps plays: which eighth after its start it falls on, which MIDI note it is and what plays it */
type Step = {
  eighth: number
  kind: 'landing' | 'light' | 'step'
  note: number
}

/** beats per minute, the pace of somebody taking stairs lightly */
const tempo = 100
/** seconds per eighth note, the pulse */
const eighth = 60 / tempo / 2
/** F major pentatonic from F3, as MIDI notes: the stairs themselves, octave after octave */
const scale = [53, 55, 57, 60, 62]
/** The note of a stair, counted from the F at the bottom. */
const stair = (degree: number) => scale[degree % scale.length] + 12 * Math.floor(degree / scale.length)
/** the low F the stairs stand on */
const ground = 41
/** the flights of steps */
const flights = {
  /** how many steps a flight has, and the lowest stair it may start from */
  steps: [7, 11] as Range,
  start: [1, 4] as Range,
  /** the share of flights that go straight up instead of two steps up and one back, and of flights that come down instead */
  straight: 0.3,
  down: 0.25,
  /** eighths of rest after a flight */
  rest: [6, 12] as Range,
}
/** the two chords held softly under the steps, each for sixteen eighths, as MIDI notes: F and B flat */
const drones = [[41, 53, 60], [46, 53, 58]]
/** a stairwell of wood and plaster round the steps, closer than the dome over the listener */
const stairwell: Reverberation = {
  decay: 1.3,
  predelay: 0.014,
  brightness: [6000, 1900],
  early: [[0.012, 0.3], [0.026, 0.2]],
  wet: 0.25,
}

/** The Antechamber’s daisy steps: a marimba taking the stairs, flight after flight up a pentatonic scale, mostly two steps up and one back in a skipping rhythm, a soft low note on the landing and a glockenspiel glinting above it where the light comes in, sometimes straight up, sometimes back down, over two chords held softly, with a rest between the flights. */
export default class DaisyStepsAmbience extends PulsedAmbience {
  /** the flight being taken: what it plays, how many eighths it lasts with its rest and the step of the pulse it began at */
  private flight?: {
    length: number
    start: number
    steps: ReadonlyArray<Step>
  }

  constructor() {
    super({
      id: 'mood-antechamber',
      title: 'Daisy steps',
      gain: 0.45,
    })
  }

  protected override get stepLength() {
    return eighth
  }

  protected override pulse(time: number, index: number) {
    if (index % 16 === 0) {
      for (const note of drones[index / 16 % drones.length]) {
        this.swell(time, 17 * eighth, 0.0035, hertz(note), {
          attack: 1.5,
          release: 1.5,
          type: 'triangle',
        })
      }
    }
    if (!this.flight || index - this.flight.start >= this.flight.length) {
      this.flight = {
        ...this.climb(),
        start: index,
      }
    }
    for (const step of this.flight.steps) {
      if (step.eighth === index - this.flight.start) {
        this.strike(time, step)
      }
    }
  }

  protected override route(level: GainNode, context: BaseAudioContext) {
    return inRoom(level, context, stairwell)
  }

  /** Lays out the next flight: its steps in a skipping rhythm, a long step and two short ones, what waits at its end and the rest after it. */
  private climb() {
    const count = Math.round(this.vary(flights.steps))
    const start = Math.round(this.vary(flights.start))
    const straight = Math.random() < flights.straight
    const down = Math.random() < flights.down
    // Two stairs up and one back, or one after the other; the same way back for coming down.
    const stairs = Array.from({length: count}, (_, index) => start + (straight ? index : Math.floor(index / 3) + index % 3))
    if (down) {
      stairs.reverse()
    }
    const steps: Array<Step> = []
    let at = 0
    for (const [index, degree] of stairs.entries()) {
      steps.push({
        eighth: at,
        kind: 'step',
        note: stair(degree),
      })
      at += index % 3 === 0 ? 2 : 1
    }
    steps.push({
      eighth: at + 1,
      kind: 'landing',
      note: ground,
    })
    if (!down) {
      // On the landing, where the light comes in: an octave above the last stair and two stairs on.
      const top = stairs.at(-1)! + scale.length
      steps.push({
        eighth: at + 1,
        kind: 'light',
        note: stair(top),
      }, {
        eighth: at + 2,
        kind: 'light',
        note: stair(top + 2),
      })
    }
    return {
      steps,
      length: at + 3 + Math.round(this.vary(flights.rest)),
    }
  }

  /** Plays a step of a flight: a bar of the marimba with the thud of its mallet, a bar of the glockenspiel for the light, or the landing’s low, soft note. */
  private strike(time: number, {kind, note}: Step) {
    const frequency = hertz(note)
    if (kind === 'light') {
      this.chirp(time, 1.8, 0.004, frequency)
      this.chirp(time, 0.5, 0.0008, frequency * 2.76)
      return
    }
    if (kind === 'landing') {
      this.chirp(time, 2.4, 0.012, frequency)
      this.chirp(time, 0.8, 0.003, frequency * 2)
      return
    }
    this.chirp(time, 0.7, 0.009, frequency)
    this.chirp(time, 0.1, 0.0027, frequency * 4)
    this.burst(time, 0.02, 0.0035, 400, 1.5)
  }
}
