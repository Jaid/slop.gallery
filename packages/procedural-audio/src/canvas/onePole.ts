/** What {@link lowPass} holds back, falling off by 6 dB an octave below `frequency` hertz. Tuned below hearing, it takes the offset off a lopsided wave, like a distorted one. */
export function highPass(sampleRate: number, frequency: number) {
  const low = lowPass(sampleRate, frequency)
  return (sample: number) => sample - low(sample)
}

/** One pole of a low pass, falling off by 6 dB an octave above `frequency` hertz, to run a channel through sample by sample. */
export function lowPass(sampleRate: number, frequency: number) {
  const share = 1 - Math.exp(-2 * Math.PI * frequency / sampleRate)
  let held = 0
  return (sample: number) => held += share * (sample - held)
}
