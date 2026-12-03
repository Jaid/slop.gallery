import type {PartyOffset} from '../lib/partySite.ts'

/** 0 = a length of tinsel twirling as it falls, 1 = a golden star tumbling out, 2 = a glass bauble bouncing out and fading, 3 = a glint of glitter */
export type TinselKind = 0 | 1 | 2 | 3

/** a strand of tinsel, a star, a bauble or a glint of glitter bursting out of its origin */
export type TinselPiece = {
  /** where it bursts out toward, as an angle around the origin in the wall’s plane: 0 to the right along the wall, a quarter turn up */
  angle: number
  /** which of the colors of its kind it takes, 0–1 */
  color: number
  /** seconds after the burst that it bursts out */
  delay: number
  /** how far it sinks over its life, in meters, as it settles toward the floor */
  fall: number
  kind: TinselKind
  /** seconds it flies, falls and fades away */
  life: number
  /** how far it flies out into the room, in meters */
  out: number
  /** sets its twirl and glints apart from the others’ */
  phase: number
  /** how far it flies out from the origin along the wall’s plane, in meters */
  reach: number
  /** its size, in meters: a strand’s length, a star’s or a bauble’s diameter */
  size: number
  /** how fast it twirls or tumbles, in radians a second, its sign the way round */
  spin: number
}

const goldenRatio = (Math.sqrt(5) - 1) / 2
/** deterministic, evenly spread pseudo-random fractions */
const sequence = (index: number, seed: number) => (index * goldenRatio + seed) % 1
/** how many of each kind burst out */
const counts = [64, 18, 14, 90] as const
/** how fast each kind shoots out at first, the larger the sooner it slows down, and how fast it drifts on afterward, in meters a second */
const bursts = [[2.6, 0.12], [3.4, 0.16], [3, 0.1], [2.4, 0.2]] as const
/** the pieces of one kind, spread evenly round the origin by the golden angle */
const pieces = (kind: TinselKind, describe: (index: number) => Omit<TinselPiece, 'angle' | 'kind' | 'phase'>) => Array.from({length: counts[kind]}, (_, index): TinselPiece => ({
  kind,
  angle: index * Math.PI * (3 - Math.sqrt(5)) + kind * 1.3,
  phase: sequence(index * 31, 0.17 + kind * 0.2) * Math.PI * 2,
  ...describe(index),
}))

/** Every strand, star, bauble and glint of the burst: a shower of tinsel streaming out and twirling down, golden stars tumbling out first, a few baubles bouncing out among them and glitter sparkling throughout. */
export const tinselPieces: ReadonlyArray<TinselPiece> = [
  // strands of tinsel, long, flying out a little later and fluttering down the longest
  ...pieces(0, index => ({
    delay: 0.1 + index / counts[0] * 0.55 + sequence(index, 0.41) * 0.06,
    life: 2.2 + sequence(index * 3, 0.13) * 1.4,
    reach: 0.5 + sequence(index * 5, 0.29) * 1.3,
    out: 0.4 + sequence(index * 7, 0.61) * 1.5,
    fall: 0.6 + sequence(index * 11, 0.83) * 0.9,
    size: 0.14 + sequence(index * 13, 0.37) * 0.12,
    spin: (sequence(index * 17, 0.51) < 0.5 ? 1 : -1) * (3 + sequence(index * 19, 0.71) * 5),
    color: sequence(index * 23, 0.19),
  })),
  // stars, first out and large
  ...pieces(1, index => ({
    delay: index / counts[1] * 0.3 + sequence(index, 0.07) * 0.05,
    life: 1.9 + sequence(index * 3, 0.53) * 0.9,
    reach: 0.6 + sequence(index * 5, 0.91) * 1.1,
    out: 0.5 + sequence(index * 7, 0.33) * 1.4,
    fall: 0.3 + sequence(index * 11, 0.27) * 0.6,
    size: 0.11 + sequence(index * 13, 0.63) * 0.08,
    spin: (sequence(index * 17, 0.11) < 0.5 ? 1 : -1) * (1.5 + sequence(index * 19, 0.43) * 3),
    color: sequence(index * 23, 0.77),
  })),
  // baubles, bouncing out among the stars
  ...pieces(2, index => ({
    delay: 0.05 + index / counts[2] * 0.4 + sequence(index, 0.59) * 0.05,
    life: 1.7 + sequence(index * 3, 0.37) * 0.8,
    reach: 0.4 + sequence(index * 5, 0.17) * 1,
    out: 0.6 + sequence(index * 7, 0.89) * 1.3,
    fall: 0.5 + sequence(index * 11, 0.47) * 0.7,
    size: 0.08 + sequence(index * 13, 0.21) * 0.05,
    spin: (sequence(index * 17, 0.93) < 0.5 ? 1 : -1) * (0.5 + sequence(index * 19, 0.31) * 1),
    color: sequence(index * 23, 0.49),
  })),
  // glints of glitter, everywhere and all the time
  ...pieces(3, index => ({
    delay: index / counts[3] * 0.9 + sequence(index, 0.23) * 0.06,
    life: 1.5 + sequence(index * 3, 0.71) * 1.8,
    reach: 0.3 + sequence(index * 5, 0.53) * 1.9,
    out: 0.3 + sequence(index * 7, 0.11) * 2,
    fall: 0.2 + sequence(index * 11, 0.67) * 0.9,
    size: 0.025 + sequence(index * 13, 0.87) * 0.03,
    spin: (sequence(index * 17, 0.39) < 0.5 ? 1 : -1) * (2 + sequence(index * 19, 0.57) * 4),
    color: sequence(index * 23, 0.03),
  })),
]

/** seconds until the last piece has faded away */
export const tinselDone = Math.max(...tinselPieces.map(({delay, life}) => delay + life))

/**
 * Where a piece lies `seconds` after it burst out: it shoots out from the origin and slows down at once, flies out into the room and sinks ever faster toward the floor, swaying as it goes like something light falling through the air, never below `floor`.
 * `TinselShower` flies them the same way on the GPU.
 */
export function tinselOffset({angle, fall, kind, life, out, phase, reach, size}: TinselPiece, seconds: number, floor: number): PartyOffset {
  const since = Math.max(0, seconds)
  const progress = Math.min(1, since / life)
  const [rate, drift] = bursts[kind]
  const distance = reach * (1 - Math.exp(-rate * since)) + drift * since
  const sway = kind === 0 || kind === 3 ? Math.sin(since * 3.3 + phase) * 0.06 : 0
  const along = Math.cos(angle) * distance + sway
  const rawUp = Math.sin(angle) * distance - fall * progress ** 1.6
  const up = Math.max(floor + size * 0.5, rawUp)
  return [along, up, out * (1 - Math.exp(-1.8 * since)) + 0.06]
}
