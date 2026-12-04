import type {PartyOffset} from '../lib/partySite.ts'

/** 0 = a gingerbread dancer, 1 = a gumdrop, 2 = a puff of flour and sugar dust, 3 = a glint of sugar, 4 = a crumb */
export type GingerbreadKind = 0 | 1 | 2 | 3 | 4

/** a dancer, a sweet or a speck of the gingerbread burst */
export type GingerbreadPiece = {
  /** where a puff or glint bursts out toward, as an angle around the origin in the wall’s plane: 0 to the right along the wall, a quarter turn up */
  angle: number
  /** how high a dancer or gumdrop arcs on its way to its spot, in meters, or how far above the floor a crumb starts falling */
  arc: number
  /** how far into the jig’s beat a dancer hops, in beats, so its neighbors hop between its hops */
  beat: number
  /** which of the colors of its kind it takes, 0–1 */
  color: number
  /** seconds after the burst that it comes out */
  delay: number
  /** how far a puff or glint sinks over its life, in meters */
  fall: number
  /** seconds a dancer or gumdrop takes to be tossed to its spot, or a crumb to fall to the floor */
  flight: number
  kind: GingerbreadKind
  /** seconds it stays, from coming out to being gone */
  life: number
  /** how far a puff or glint flies out into the room, in meters */
  out: number
  /** sets its looks, its twinkle and, for a dancer, when it crumbles apart from the others’, 0–1 */
  phase: number
  /** how far a puff or glint flies out from the origin along the wall’s plane, in meters */
  reach: number
  /** its size, in meters: a dancer’s height, a gumdrop’s width, a puff’s breadth as it comes out */
  size: number
  /** how much it turns as it flies: a dancer’s tumble in turns, its sign the way round, a glint’s or crumb’s spin in radians a second */
  spin: number
  /** where a dancer, gumdrop or crumb lands, along the wall and out into the room from the origin, in meters */
  spot: readonly [along: number, out: number]
}

/** when the jig starts once every dancer has landed, how long its beat lasts and how many beats it dances, the last of them settling into a held pose with every arm raised */
export const jig = {
  start: 0.95,
  beat: 0.34,
  beats: 8,
} as const
/** seconds after the burst that the first dancer starts crumbling and the first gumdrop melting, how much later the last ones do and how long each dancer takes to fall apart; a gumdrop melts in about as long */
export const crumbling = {
  start: 3.82,
  stagger: 0.45,
  seconds: 0.62,
} as const
/** seconds until the last crumb has faded on the floor */
export const gingerbreadDone = crumbling.start + crumbling.stagger + crumbling.seconds + 0.18

const goldenRatio = (Math.sqrt(5) - 1) / 2
/** deterministic, evenly spread pseudo-random fractions */
const sequence = (index: number, seed: number) => (index * goldenRatio + seed) % 1
const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
/** ease in and out, as a tossed dancer slows into its spot */
const eased = (value: number) => {
  const share = clamp01(value)
  return share * share * (3 - 2 * share)
}
/** how fast each kind of burst speck shoots out at first, the larger the sooner it slows down, and how fast it drifts on afterward, in meters a second, by {@link GingerbreadKind} */
const bursts = [[0, 0], [0, 0], [2.2, 0.08], [3, 0.15], [0, 0]] as const
/** where the dancers land: two wings of three coming forward on either side of the ground a fusion’s result comes down on, which spreads about a meter out from the origin over the first meter along the wall, so none of them stands on the result while they dance round it */
const danceSpots: ReadonlyArray<readonly [number, number]> = [[-1.65, 0.55], [-1.3, 0.85], [-0.95, 1.1], [0.95, 1.1], [1.3, 0.85], [1.65, 0.55]]
/** where the gumdrops land, scattered among the dancers’ feet in the wings and in front of that ground */
const gumdropSpots: ReadonlyArray<readonly [number, number]> = [[-1.45, 0.95], [-1.12, 0.6], [-0.82, 1.25], [-0.25, 1.52], [0.25, 1.52], [0.82, 1.25], [1.12, 0.6], [1.45, 0.95], [0, 1.68]]

/** Seconds after the burst that a dancer or gumdrop lands on its spot. */
export const landsAt = (piece: GingerbreadPiece) => piece.delay + piece.flight
/** Seconds after the burst that a dancer starts crumbling or a gumdrop melting, each at a moment of its own. */
export const crumblesAt = (piece: GingerbreadPiece) => crumbling.start + piece.phase * crumbling.stagger

/**
 * Six gingerbread dancers tossed out of the origin one after another, the inner pair first and the outer ones last, tumbling through the air to their spots on the floor in two wings, where they land, dance the jig hopping in turn with their neighbors and at last hold a pose, arms raised, before they crumble.
 * Their hops are half a beat apart down the line, so the dance ripples from dancer to dancer.
 */
export const gingerbreadDancers: ReadonlyArray<GingerbreadPiece> = danceSpots.map((spot, index): GingerbreadPiece => {
  const delay = 0.05 + Math.abs(index - 2.5) * 0.055 + sequence(index, 0.41) * 0.02
  const phase = sequence(index * 7, 0.23)
  return {
    kind: 0,
    angle: 0,
    arc: 0.3 + sequence(index * 3, 0.67) * 0.22,
    beat: index % 2 * 0.5,
    color: sequence(index * 11, 0.13),
    delay,
    fall: 0,
    flight: 0.58 + sequence(index * 5, 0.83) * 0.14,
    life: crumbling.start + phase * crumbling.stagger + crumbling.seconds - delay,
    out: spot[1],
    phase,
    reach: 0,
    size: 0.46 + sequence(index * 13, 0.37) * 0.08,
    spin: (index % 2 === 0 ? 1 : -1) * (0.75 + sequence(index * 17, 0.59) * 0.5),
    spot,
  }
})
/** Nine gumdrops tossed out among the dancers, which bounce where they land and melt away as the dancers crumble. */
const gumdrops: ReadonlyArray<GingerbreadPiece> = gumdropSpots.map((spot, index): GingerbreadPiece => {
  const delay = 0.08 + index / gumdropSpots.length * 0.3 + sequence(index, 0.71) * 0.04
  const phase = sequence(index * 7, 0.51)
  return {
    kind: 1,
    angle: 0,
    arc: 0.22 + sequence(index * 3, 0.31) * 0.2,
    beat: 0,
    color: sequence(index * 11, 0.79),
    delay,
    fall: 0,
    flight: 0.5 + sequence(index * 5, 0.19) * 0.16,
    life: crumbling.start + phase * crumbling.stagger + crumbling.seconds * 0.95 - delay,
    out: spot[1],
    phase,
    reach: 0,
    size: 0.1 + sequence(index * 13, 0.63) * 0.05,
    spin: (sequence(index * 17, 0.43) < 0.5 ? 1 : -1) * (1 + sequence(index * 19, 0.29) * 2),
    spot,
  }
})
/** the pieces of one kind of speck, spread evenly round the origin by the golden angle */
const specks = (kind: GingerbreadKind, count: number, describe: (index: number) => Omit<GingerbreadPiece, 'angle' | 'beat' | 'kind' | 'spot'>) => Array.from({length: count}, (_, index): GingerbreadPiece => ({
  kind,
  angle: index * Math.PI * (3 - Math.sqrt(5)) + kind * 1.1,
  beat: 0,
  spot: [0, 0],
  ...describe(index),
}))
/** puffs of flour and sugar dust the burst throws up, which swell and thin out where the dancers were tossed from */
const puffs = specks(2, 18, index => ({
  arc: 0,
  color: sequence(index * 23, 0.47),
  delay: index / 18 * 0.25 + sequence(index, 0.17) * 0.04,
  fall: 0.15 + sequence(index * 11, 0.73) * 0.35,
  flight: 0,
  life: 0.9 + sequence(index * 3, 0.53) * 0.6,
  out: 0.3 + sequence(index * 7, 0.39) * 1,
  phase: sequence(index * 31, 0.61),
  reach: 0.25 + sequence(index * 5, 0.89) * 0.85,
  size: 0.24 + sequence(index * 13, 0.27) * 0.3,
  spin: 0,
}))
/** glints of sugar sparkling through the burst as the dancers fly out */
const glints = specks(3, 70, index => ({
  arc: 0,
  color: sequence(index * 23, 0.03),
  delay: index / 70 * 0.8 + sequence(index, 0.23) * 0.05,
  fall: 0.25 + sequence(index * 11, 0.67) * 0.85,
  flight: 0,
  life: 1.2 + sequence(index * 3, 0.71) * 1.1,
  out: 0.3 + sequence(index * 7, 0.11) * 1.9,
  phase: sequence(index * 31, 0.87),
  reach: 0.3 + sequence(index * 5, 0.53) * 1.7,
  size: 0.024 + sequence(index * 13, 0.41) * 0.026,
  spin: (sequence(index * 17, 0.39) < 0.5 ? 1 : -1) * (2 + sequence(index * 19, 0.57) * 4),
}))
/** six crumbs off every dancer, which drop to its feet as it falls apart and lie there a moment */
const crumbs: ReadonlyArray<GingerbreadPiece> = gingerbreadDancers.flatMap((dancer, dancerIndex) => Array.from({length: 6}, (_, index): GingerbreadPiece => {
  const order = dancerIndex * 6 + index
  const delay = crumblesAt(dancer) + sequence(order, 0.33) * 0.35
  return {
    kind: 4,
    angle: 0,
    arc: 0.08 + sequence(order * 3, 0.77) * dancer.size * 0.8,
    beat: 0,
    color: sequence(order * 23, 0.91),
    delay,
    fall: 0,
    flight: 0.28 + sequence(order * 5, 0.49) * 0.2,
    life: gingerbreadDone - delay,
    out: dancer.spot[1],
    phase: sequence(order * 31, 0.07),
    reach: 0,
    size: 0.03 + sequence(order * 13, 0.69) * 0.028,
    spin: (sequence(order * 17, 0.21) < 0.5 ? 1 : -1) * (3 + sequence(order * 19, 0.81) * 5),
    spot: [dancer.spot[0] + (sequence(order * 7, 0.57) - 0.5) * dancer.size * 0.75, dancer.spot[1] + (sequence(order * 11, 0.37) - 0.5) * 0.14],
  }
}))

/** Every dancer, gumdrop, puff, glint and crumb of the burst, in the order they are drawn: the dust behind, then the sweets and crumbs, and the dancers in front of them all. */
export const gingerbreadPieces: ReadonlyArray<GingerbreadPiece> = [...puffs, ...glints, ...crumbs, ...gumdrops, ...gingerbreadDancers]
/** the gumdrops among them, as their sound needs them */
export const gingerbreadGumdrops: ReadonlyArray<GingerbreadPiece> = gumdrops

/** How high a dancer’s hop lifts it `when` seconds after the burst, in meters: nothing before the jig or after it, a hop a beat while it dances, settling over its last beat into the held pose. */
export function hopAt(piece: GingerbreadPiece, when: number) {
  const end = jig.start + jig.beats * jig.beat
  if (piece.kind !== 0 || when < jig.start || when > end) {
    return 0
  }
  const finale = clamp01((when - (end - jig.beat)) / jig.beat)
  const phase = ((when - jig.start) / jig.beat + piece.beat) % 1
  return (0.075 + piece.phase * 0.04) * (1 - finale) * Math.max(0, Math.sin(phase * Math.PI)) ** 1.4
}

/**
 * Where a piece lies `seconds` after it came out: a dancer or gumdrop arcs to its spot on the floor and bounces there, and a dancer hops to the jig once it has landed; a puff or glint shoots out of the origin, slows down at once and sinks toward the floor; a crumb drops from its dancer to the floor and lies there.
 * `DancingGingerbread` flies them the same way on the GPU.
 */
export function gingerbreadOffset(piece: GingerbreadPiece, seconds: number, floor: number): PartyOffset {
  const since = Math.max(0, seconds)
  const progress = clamp01(since / piece.life)
  if (piece.kind === 0 || piece.kind === 1) {
    const share = clamp01(since / piece.flight)
    const easedShare = eased(share)
    const resting = floor + piece.size * (piece.kind === 0 ? 0.5 : 0.24)
    const landed = Math.max(0, since - piece.flight)
    const bounce = Math.exp(-3.2 * landed) * (piece.kind === 0 ? 0.035 : 0.085) * Math.abs(Math.sin(landed * (piece.kind === 0 ? 9 : 7)))
    const flying = resting * share ** 1.25 + Math.sin(share * Math.PI) * piece.arc
    const up = since < piece.flight ? flying : resting + bounce + hopAt(piece, piece.delay + since)
    return [piece.spot[0] * easedShare, up, 0.06 + (piece.spot[1] - 0.06) * easedShare]
  }
  if (piece.kind === 4) {
    const share = clamp01(since / piece.flight)
    const landed = Math.max(0, since - piece.flight)
    const bounce = Math.exp(-5 * landed) * 0.02 * Math.abs(Math.sin(landed * 11))
    return [piece.spot[0] + Math.sin(since * 5 + piece.phase * Math.PI * 2) * 0.012 * (1 - share), floor + piece.size * 0.5 + piece.arc * (1 - share * share) + bounce, piece.spot[1]]
  }
  const [rate, drift] = bursts[piece.kind]
  const distance = piece.reach * (1 - Math.exp(-rate * since)) + drift * since
  const sway = piece.kind === 3 ? Math.sin(since * 3.3 + piece.phase * Math.PI * 2) * 0.05 : 0
  const up = Math.max(floor + piece.size * 0.4, Math.sin(piece.angle) * distance - piece.fall * progress ** 1.5)
  return [Math.cos(piece.angle) * distance + sway, up, piece.out * (1 - Math.exp(-1.9 * since)) + 0.06]
}
