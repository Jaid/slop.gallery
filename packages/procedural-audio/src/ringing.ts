import {clamp} from 'math'

/** something that rings when it is struck, like a bell, a chime or a glass */
export type RingingBody = {
  /** the knock of every strike, a tick of bright noise: how loud, of how loud the strike sets the body ringing, and how many seconds it lasts */
  click?: readonly [level: number, seconds: number]
  /** the tones it rings: in hertz, as a share of how loud it rings and in the seconds each takes to die away by 60 dB */
  modes: ReadonlyArray<readonly [frequency: number, level: number, decay: number]>
  /** where between the ears it rings, from −1 (left) to 1 (right) */
  pan?: number
}
/** a body being struck: seconds into the buffer, the index of the body and how hard (0–1) */
export type Strike = readonly [time: number, body: number, strength: number]
export type RingOptions = {
  /** the level the loudest sample is raised or lowered to, by default as loud as the strikes make it */
  peak?: number
}

/**
 * A buffer of `bodies` ringing as `strikes` strike them, stereo if any of them is panned, else mono, ending once the last of them has died away by 60 dB: every mode of a body is a resonator, which each strike sets ringing. A body struck again while it still rings rings on with the new strike instead of starting over, which is what makes a bell rattled by its pellet sound like one bell.
 * A strike as hard as 1 rings each mode at its level. At 48 kHz, rendering takes Chrome about a millisecond for every seven seconds the modes ring altogether and the first few times several times as long, until it is compiled, so render buffers ahead and a few at a time, not while they are due.
 */
export function ringBuffer(context: BaseAudioContext, bodies: ReadonlyArray<RingingBody>, strikes: ReadonlyArray<Strike>, {peak}: RingOptions = {}) {
  const {sampleRate} = context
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
  const length = Math.max(1, Math.ceil(seconds * sampleRate))
  const stereo = bodies.some(({pan}) => pan)
  const buffer = context.createBuffer(stereo ? 2 : 1, length, sampleRate)
  const left = buffer.getChannelData(0)
  // A mono buffer’s only channel takes what either ear would.
  const right = stereo ? buffer.getChannelData(1) : undefined
  // what one body rings, sample by sample, cleared again after every body
  const ring = new Float64Array(length)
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
      for (const [at, strength] of kicks) {
        // White noise, its first difference, which tilts it toward the highs, dying away linearly.
        let previous = 0
        for (let offset = 0; offset < clickSamples && at + offset < length; offset++) {
          const white = Math.random() * 2 - 1
          ring[at + offset] += (white - previous) * strength * click * (1 - offset / clickSamples)
          previous = white
        }
        end = clamp(at + clickSamples, end, length)
      }
    }
    for (const [frequency, level, decay] of modes) {
      if (frequency >= sampleRate / 2) {
        continue
      }
      // A two-pole resonator: struck by 1, it rings a sine at the level, losing 60 dB over the decay. Between strikes, it only rings on, so a strike is a kick to it on its sample rather than an input read on every one.
      const angle = 2 * Math.PI * frequency / sampleRate
      const radius = 10 ** (-3 / (decay * sampleRate))
      const feedback = 2 * radius * Math.cos(angle)
      const damping = radius * radius
      const gain = level * Math.sin(angle)
      const stop = Math.min(length, last + Math.ceil(decay * sampleRate))
      end = Math.max(end, stop)
      let previous = 0
      let beforeThat = 0
      let sample = first
      for (const [at, strength] of kicks) {
        for (; sample < at; sample++) {
          const value = feedback * previous - damping * beforeThat
          beforeThat = previous
          previous = value
          ring[sample] += value
        }
        const value = feedback * previous - damping * beforeThat + gain * strength
        beforeThat = previous
        previous = value
        ring[sample] += value
        sample++
      }
      for (; sample < stop; sample++) {
        const value = feedback * previous - damping * beforeThat
        beforeThat = previous
        previous = value
        ring[sample] += value
      }
    }
    // A balance rather than a pan law: in the middle, it rings fully in both ears.
    const toLeft = 1 - Math.max(0, pan)
    const toRight = 1 + Math.min(0, pan)
    for (let sample = first; sample < end; sample++) {
      left[sample] += ring[sample] * toLeft
      if (right) {
        right[sample] += ring[sample] * toRight
      }
      ring[sample] = 0
    }
  }
  if (peak !== undefined) {
    let loudest = 0
    for (let sample = 0; sample < length; sample++) {
      loudest = Math.max(loudest, Math.abs(left[sample]), Math.abs(right?.[sample] ?? 0))
    }
    if (loudest) {
      const scale = peak / loudest
      for (let sample = 0; sample < length; sample++) {
        left[sample] *= scale
        if (right) {
          right[sample] *= scale
        }
      }
    }
  }
  return buffer
}
