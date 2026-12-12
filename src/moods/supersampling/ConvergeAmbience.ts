import type {NoiseBed, Range} from 'ambience-emitter'

import {AmbienceLoop} from 'ambience-emitter'

/** faint air, like a machine thinking far away */
const beds: ReadonlyArray<NoiseBed> = [
  {
    filter: 'bandpass',
    frequency: 500,
    q: 0.5,
    stages: 2,
    volume: 0.006,
    sway: [0.1, 0.4],
  },
]
/** the pictures being rendered one after another */
const frames = {
  /** seconds a picture takes from its first noisy samples until the next one begins */
  duration: [9, 12] as Range,
  /** the share of that after which it has converged */
  settling: 0.55,
  /** the notes the chord of a picture may stand on, in Hz: D, G, A, C and B flat */
  roots: [146.83, 196, 110, 130.81, 116.54],
  /** the chord every picture converges to, as pure ratios of its root and how loud each is: root, fifth, octave, third, twelfth and the major seventh above them */
  partials: [[1, 0.012], [3 / 2, 0.008], [2, 0.007], [5 / 2, 0.006], [3, 0.004], [15 / 4, 0.003]] as ReadonlyArray<readonly [ratio: number, volume: number]>,
  /** how many cents off its pure pitch a tone starts, either way */
  blur: [25, 70] as Range,
  /** the grains of noise that light up before a picture has converged */
  grains: 46,
}

/** The Supersampling Orb’s convergence: one picture after another rendered sample by sample, each beginning as grain, a hiss of noise and fireflies under a chord whose tones are all a little off and beat against each other, which thin out while the tones glide into pure intervals, until the picture stands clean and still with a glint of two high tones, before the next one begins on another root. */
export default class ConvergeAmbience extends AmbienceLoop {
  /** when the next picture begins, in the audio context’s time */
  private nextFrame = 0
  /** which root the last picture stood on */
  private root = 0

  constructor() {
    super({
      id: 'mood-supersampling',
      title: 'Converge',
      gain: 0.5,
    })
  }

  protected override get beds() {
    return beds
  }

  protected override schedule(from: number, until: number) {
    // A fresh start or timers held back skip the pictures that were due meanwhile.
    if (this.nextFrame < from) {
      this.nextFrame = from
    }
    while (this.nextFrame < until) {
      this.nextFrame = this.render(this.nextFrame)
    }
  }

  /** Renders one picture from `time` on and returns when the next one begins. */
  private render(time: number) {
    const duration = this.vary(frames.duration)
    const settled = duration * frames.settling
    // Any root but the last one.
    this.root = (this.root + 1 + Math.floor(Math.random() * (frames.roots.length - 1))) % frames.roots.length
    const root = frames.roots[this.root]
    for (const [ratio, volume] of frames.partials) {
      const pure = root * ratio
      const blurred = pure * 2 ** ((Math.random() < 0.5 ? -1 : 1) * this.vary(frames.blur) / 1200)
      const tone = new OscillatorNode(this.context, {frequency: blurred})
      tone.frequency.setValueAtTime(blurred, time)
      tone.frequency.exponentialRampToValueAtTime(pure, time + settled)
      // It stands for a while once it is pure, and rings on into the next picture’s grain.
      this.play(tone, time, duration + 2.5, volume, {
        attack: 1.2,
        release: 3,
      })
    }
    // The grain: a hiss that dies away as the samples add up, and fireflies, most of them early.
    this.burst(time, settled, 0.012, 2600, 0.4, 0.05)
    for (let index = 0; index < frames.grains; index++) {
      const at = time + settled * Math.random() ** 2
      this.burst(at, 0.004, this.vary([0.004, 0.014]) * (1 - (at - time) / settled), this.vary([5000, 9000]), 1)
    }
    // Converged: a glint, three and four octaves above the root.
    this.chirp(time + settled, 1.6, 0.002, root * 8)
    this.chirp(time + settled + 0.08, 1.2, 0.0015, root * 12)
    return time + duration
  }
}
