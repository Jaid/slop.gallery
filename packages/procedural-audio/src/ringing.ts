import {clamp} from 'math'

import {seededNoise} from './noise.ts'

/** something that rings when it is struck, like a bell, a chime or a glass */
export type RingingBody = {
  /** the knock of every strike, a tick of bright noise: how loud, of how loud the strike sets the body ringing, and how many seconds it lasts */
  click?: readonly [level: number, seconds: number]
  /** the tones it rings: in hertz, as a share of how loud it rings, in the seconds each takes to die away by 60 dB and, for one that swells in like a rubbed bowl instead of sounding at once, the time constant of its onset in seconds */
  modes: ReadonlyArray<readonly [frequency: number, level: number, decay: number, attack?: number]>
  /** where between the ears it rings, from −1 (left) to 1 (right) */
  pan?: number
}
/** a body being struck: seconds into the buffer, the index of the body and how hard (0–1) */
export type Strike = readonly [time: number, body: number, strength: number]
export type RingOptions = {
  /** seconds it lasts, however long it would ring, fading out over the last sixth of them; by default until the last mode has died away by 60 dB */
  duration?: number
  /** the level the loudest sample is raised or lowered to, by default as loud as the strikes make it */
  peak?: number
  /** what the knocks are made from: the same seed makes the same ones, while without one, they differ every time */
  seed?: string
}

/** strikes as the samples they land on and how hard they are, in order, at least one */
type Kicks = ReadonlyArray<readonly [sample: number, strength: number]>

/**
 * The samples of `bodies` ringing as `strikes` strike them, for the left and the right ear if any of them is panned, else a single channel, ending once the last of them has died away by 60 dB: every mode of a body is a resonator, which each strike sets ringing. A body struck again while it still rings rings on with the new strike instead of starting over, which is what makes a bell rattled by its pellet sound like one bell.
 * A strike as hard as 1 rings each mode at its level. It needs no audio context, so it runs in a worker or a script as well.
 */
export function ring(sampleRate: number, bodies: ReadonlyArray<RingingBody>, strikes: ReadonlyArray<Strike>, {duration, peak, seed}: RingOptions = {}) {
  const struck = new Map<number, Array<Strike>>
  for (const strike of strikes) {
    const own = struck.get(strike[1])
    if (own) {
      own.push(strike)
    } else {
      struck.set(strike[1], [strike])
    }
  }
  let seconds = 0
  for (const [index, own] of struck) {
    const last = Math.max(...own.map(([time]) => time))
    const {click: [, knock] = [0, 0], modes} = bodies[index]
    seconds = Math.max(seconds, last + knock, ...modes.map(([, , decay]) => last + decay))
  }
  const length = Math.max(1, duration === undefined ? Math.ceil(seconds * sampleRate) : Math.round(duration * sampleRate))
  const stereo = bodies.some(({pan}) => pan)
  const left = new Float32Array(length)
  // A single channel takes what either ear would.
  const right = stereo ? new Float32Array(length) : undefined
  // what one body rings, sample by sample, cleared again after every body
  const ringing = new Float64Array(length)
  for (const [index, own] of struck) {
    const {click: [click, knock] = [0, 0], modes, pan = 0} = bodies[index]
    const clickSamples = Math.max(1, Math.round(knock * sampleRate))
    // Strikes landing on the same sample strike it together.
    const kicks: Array<[sample: number, strength: number]> = []
    for (const [time, , strength] of own.toSorted(([a], [b]) => a - b)) {
      const at = Math.min(length - 1, Math.floor(time * sampleRate))
      const previous = kicks.at(-1)
      if (previous?.[0] === at) {
        previous[1] += strength
      } else {
        kicks.push([at, strength])
      }
    }
    const first = kicks[0][0]
    const last = kicks.at(-1)![0]
    let end = last + 1
    if (click) {
      const hiss = seed === undefined ? () => Math.random() * 2 - 1 : seededNoise(`${seed}:${index}`)
      for (const [at, strength] of kicks) {
        // White noise, its first difference, which tilts it toward the highs, dying away linearly.
        let previous = 0
        for (let offset = 0; offset < clickSamples && at + offset < length; offset++) {
          const white = hiss()
          ringing[at + offset] += (white - previous) * strength * click * (1 - offset / clickSamples)
          previous = white
        }
        end = clamp(at + clickSamples, end, length)
      }
    }
    // Within a given duration, whatever is louder than −100 dB rings on instead of ending 60 dB down.
    const depth = duration === undefined ? 1 : 5 / 3
    const sound = (frequency: number, level: number, radius: number, lifetime: number) => {
      const stop = Math.min(length, last + Math.ceil(lifetime * depth))
      end = Math.max(end, stop)
      resonate(ringing, kicks, 2 * Math.PI * frequency / sampleRate, level, radius, stop)
    }
    for (const [frequency, level, decay, attack] of modes) {
      if (frequency >= sampleRate / 2) {
        continue
      }
      const samples = decay * sampleRate
      const radius = 10 ** (-3 / samples)
      if (!attack) {
        sound(frequency, level, radius, samples)
        continue
      }
      // Less the same tone dying away faster, it swells in from silence.
      const faster = radius * Math.exp(-1 / (attack * sampleRate))
      sound(frequency, level * radius, radius, samples)
      sound(frequency, -level * faster, faster, -3 / Math.log10(faster))
    }
    // A balance rather than a pan law: in the middle, it rings fully in both ears.
    const toLeft = 1 - Math.max(0, pan)
    const toRight = 1 + Math.min(0, pan)
    for (let sample = first; sample < end; sample++) {
      left[sample] += ringing[sample] * toLeft
      if (right) {
        right[sample] += ringing[sample] * toRight
      }
      ringing[sample] = 0
    }
  }
  const channels = right ? [left, right] : [left]
  if (duration !== undefined) {
    const tail = Math.floor(length / 6)
    for (const channel of channels) {
      for (let sample = 0; sample < tail; sample++) {
        channel[length - 1 - sample] *= (sample / tail) ** 2 * (3 - 2 * sample / tail)
      }
    }
  }
  if (peak !== undefined) {
    let loudest = 0
    for (const channel of channels) {
      for (let sample = 0; sample < length; sample++) {
        loudest = Math.max(loudest, Math.abs(channel[sample]))
      }
    }
    if (loudest) {
      const scale = peak / loudest
      for (const channel of channels) {
        for (let sample = 0; sample < length; sample++) {
          channel[sample] *= scale
        }
      }
    }
  }
  return channels
}

/**
 * What {@link ring} makes of `bodies` and `strikes`, as a buffer of `context`, stereo if any body is panned, else mono.
 * At 48 kHz, rendering takes Chrome about a millisecond for every seven seconds the modes ring altogether, twice as long for modes with an attack, and the first few times several times as long, until it is compiled, so render buffers ahead and a few at a time, not while they are due.
 */
export function ringBuffer(context: BaseAudioContext, bodies: ReadonlyArray<RingingBody>, strikes: ReadonlyArray<Strike>, options?: RingOptions) {
  const channels = ring(context.sampleRate, bodies, strikes, options)
  const buffer = context.createBuffer(channels.length, channels[0].length, context.sampleRate)
  for (const [index, channel] of channels.entries()) {
    buffer.getChannelData(index).set(channel)
  }
  return buffer
}

/** Adds a two-pole resonator to `samples`: struck by 1, it rings a sine at `level`, turning by `angle` and shrinking by `radius` every sample, until `stop`. Between strikes, it only rings on, so a strike is a kick to it on its sample rather than an input read on every one. */
function resonate(samples: Float64Array, kicks: Kicks, angle: number, level: number, radius: number, stop: number) {
  const feedback = 2 * radius * Math.cos(angle)
  const damping = radius * radius
  const gain = level * Math.sin(angle)
  let previous = 0
  let beforeThat = 0
  for (let kick = 0; kick < kicks.length; kick++) {
    const [at, strength] = kicks[kick]
    const struck = feedback * previous - damping * beforeThat + gain * strength
    beforeThat = previous
    previous = struck
    samples[at] += struck
    const until = kick + 1 < kicks.length ? kicks[kick + 1][0] : stop
    for (let sample = at + 1; sample < until; sample++) {
      const value = feedback * previous - damping * beforeThat
      beforeThat = previous
      previous = value
      samples[sample] += value
    }
  }
}
