import type {PartyOffset} from '../lib/partySite.ts'

/** 0 = a Christmas cracker tumbling open, 1 = a curled strip of its wrapping, 2 = a piece of confetti, 3 = a bright golden spark */
export type CrackerKind = 0 | 1 | 2 | 3

/** one cracker, ribbon, confetti slip or spark of the Christmas burst */
export type CrackerPiece = {
  /** direction around the portal in its wall’s plane: zero is right and a quarter turn is up */
  angle: number
  /** which festive paper its kind uses, in [0, 1) */
  color: number
  /** seconds after the burst that it appears */
  delay: number
  /** how far it drops during its flight, in meters */
  fall: number
  kind: CrackerKind
  /** seconds it flies before vanishing */
  life: number
  /** distance it sweeps into the room */
  out: number
  /** its individual curl, tumble and twinkle phase */
  phase: number
  /** distance it spreads in the wall’s plane */
  reach: number
  /** characteristic width in meters */
  size: number
  /** tumble speed in radians per second, signed */
  spin: number
}

const goldenRatio = (Math.sqrt(5) - 1) / 2
/** deterministic, evenly spread pseudo-random fractions */
const sequence = (index: number, seed: number) => (index * goldenRatio + seed) % 1
const counts = [18, 44, 160, 72] as const
/** initial burst damping followed by a much gentler drift */
const flight = [[3.8, 0.08], [3.1, 0.13], [4.1, 0.18], [3.5, 0.23]] as const
const pieces = (kind: CrackerKind, describe: (index: number) => Omit<CrackerPiece, 'angle' | 'kind' | 'phase'>) => Array.from({length: counts[kind]}, (_, index): CrackerPiece => ({
  kind,
  angle: index * Math.PI * (3 - Math.sqrt(5)) + kind * 0.73,
  phase: sequence(index * 31, 0.17 + kind * 0.19) * Math.PI * 2,
  ...describe(index),
}))

/** The complete cracker burst: foil crackers pop open first, streamers curl behind them and confetti and sparks fill the gaps. */
export const crackerPieces: ReadonlyArray<CrackerPiece> = [
  ...pieces(0, index => ({
    delay: index / counts[0] * 0.28 + sequence(index, 0.13) * 0.035,
    life: 2.2 + sequence(index * 3, 0.41) * 1.05,
    reach: 0.55 + sequence(index * 5, 0.29) * 1.25,
    out: 0.55 + sequence(index * 7, 0.61) * 1.45,
    fall: 0.45 + sequence(index * 11, 0.83) * 0.95,
    size: 0.17 + sequence(index * 13, 0.37) * 0.08,
    spin: (sequence(index * 17, 0.51) < 0.5 ? 1 : -1) * (2.5 + sequence(index * 19, 0.71) * 3.5),
    color: sequence(index * 23, 0.19),
  })),
  ...pieces(1, index => ({
    delay: 0.04 + index / counts[1] * 0.38 + sequence(index, 0.47) * 0.04,
    life: 2.4 + sequence(index * 3, 0.53) * 1.3,
    reach: 0.45 + sequence(index * 5, 0.91) * 1.4,
    out: 0.4 + sequence(index * 7, 0.33) * 1.65,
    fall: 0.35 + sequence(index * 11, 0.27) * 1.15,
    size: 0.18 + sequence(index * 13, 0.63) * 0.12,
    spin: (sequence(index * 17, 0.11) < 0.5 ? 1 : -1) * (1.4 + sequence(index * 19, 0.43) * 2.4),
    color: sequence(index * 23, 0.77),
  })),
  ...pieces(2, index => ({
    delay: index / counts[2] * 0.62 + sequence(index, 0.59) * 0.08,
    life: 1.8 + sequence(index * 3, 0.37) * 1.65,
    reach: 0.4 + sequence(index * 5, 0.17) * 1.65,
    out: 0.35 + sequence(index * 7, 0.89) * 2,
    fall: 0.5 + sequence(index * 11, 0.47) * 1.15,
    size: 0.035 + sequence(index * 13, 0.21) * 0.045,
    spin: (sequence(index * 17, 0.93) < 0.5 ? 1 : -1) * (3 + sequence(index * 19, 0.31) * 7),
    color: sequence(index * 23, 0.49),
  })),
  ...pieces(3, index => ({
    delay: index / counts[3] * 0.72 + sequence(index, 0.23) * 0.04,
    life: 0.9 + sequence(index * 3, 0.71) * 1.35,
    reach: 0.35 + sequence(index * 5, 0.53) * 1.45,
    out: 0.45 + sequence(index * 7, 0.11) * 1.65,
    fall: 0.15 + sequence(index * 11, 0.67) * 0.75,
    size: 0.025 + sequence(index * 13, 0.87) * 0.035,
    spin: (sequence(index * 17, 0.39) < 0.5 ? 1 : -1) * (2 + sequence(index * 19, 0.57) * 4),
    color: sequence(index * 23, 0.03),
  })),
]

/** seconds until the last streamer has fallen away */
export const crackersDone = Math.max(...crackerPieces.map(({delay, life}) => delay + life))

/**
 * Where a piece lies `seconds` after it burst out: a sharp first impulse spreads it through the portal, then light air resistance leaves it fluttering down toward the floor. The GPU uses the same formula.
 */
export function crackerOffset({angle, fall, kind, life, out, phase, reach, size}: CrackerPiece, seconds: number, floor: number): PartyOffset {
  const since = Math.max(0, seconds)
  const progress = Math.min(1, since / life)
  const [burst, drift] = flight[kind]
  const distance = reach * (1 - Math.exp(-burst * since)) + drift * since
  const flutter = kind === 1 || kind === 2 ? Math.sin(since * (kind === 1 ? 4.1 : 7.2) + phase) * (kind === 1 ? 0.09 : 0.045) : 0
  const along = Math.cos(angle) * distance + flutter
  const rawUp = Math.sin(angle) * distance - fall * progress ** 1.7
  const up = Math.max(floor + size * 0.35, rawUp)
  return [along, up, out * (1 - Math.exp(-1.9 * since)) + 0.06]
}
