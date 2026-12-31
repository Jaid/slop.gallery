/**
 * A sawtooth of so many `partials` at a phase in radians, its upper ones dampened from the `bright`th on.
 * With its `pitch`, its frequency as a share of the sample rate, it leaves out the partials the rate has no room for, which would come back as wrong notes. As it rises, they fade out one by one, so nothing clicks.
 */
export default function saw(phase: number, partials: number, bright: number, pitch = 0) {
  const twice = 2 * Math.cos(phase)
  const fall = Math.exp(-2 / bright ** 2)
  // The next partial after a whole number of them fades in with what room there is, until it has all of its own.
  const room = pitch ? Math.max(1, 0.49 / pitch - 1) : Infinity
  const last = Math.min(partials, room)
  // Each partial and its share follow from the one before, sparing thousands of sines a frame.
  let step = Math.exp(-1 / bright ** 2)
  let share = 1
  let before = 0
  let wave = Math.sin(phase)
  let sample = 0
  let number = 1
  for (; number <= last; number++) {
    share *= step
    step *= fall
    sample += wave / number * share
    const next = twice * wave - before
    before = wave
    wave = next
  }
  if (number <= partials) {
    sample += wave / number * share * step * (last % 1)
  }
  return sample
}
