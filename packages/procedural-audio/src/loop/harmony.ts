import type StableRandom from 'stable-random'

/** a few notes that sound together, as ratios to the root */
export type Chord = ReadonlyArray<number>

/** Chords within pentatonic scales in just intonation, major, minor and open, the first of each being home. As the tails of notes overlap freely across chord changes, no two notes of a scale are closer than a whole tone. */
export const scales: ReadonlyArray<ReadonlyArray<Chord>> = [
  [[1, 5 / 4, 3 / 2], [1, 5 / 4, 5 / 3], [1, 9 / 8, 3 / 2], [9 / 8, 3 / 2, 5 / 3]],
  [[1, 6 / 5, 3 / 2], [6 / 5, 3 / 2, 9 / 5], [1, 4 / 3, 3 / 2], [1, 6 / 5, 9 / 5]],
  [[1, 9 / 8, 3 / 2], [1, 4 / 3, 3 / 2], [1, 4 / 3, 16 / 9], [1, 9 / 8, 4 / 3]],
]

/** seconds a chord lasts, roughly, since a whole number of them has to fill the loop */
const chordLength = 7

/** The chords of a loop of `duration` seconds, all of one scale, coming home with every fourth. */
export function progression(random: StableRandom, duration: number): ReadonlyArray<Chord> {
  const [home, ...others] = random.makeChild('scale').rollItem(scales)
  return Array.from({length: Math.max(1, Math.round(duration / chordLength))}, (_, index) => (index % 4 ? random.makeChild(['chord', index]).rollItem(others) : home))
}

/** `frequency` moved by octaves into the one that begins at `lowest`. */
export function register(frequency: number, lowest: number) {
  return frequency * 2 ** Math.ceil(Math.log2(lowest / frequency) - 1e-9)
}
