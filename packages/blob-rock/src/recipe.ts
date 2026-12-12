import type {Shape} from './presets.ts'
import type StableRandom from 'stable-random'

const goldenAngle = Math.PI * (3 - Math.sqrt(5))
export type Recipe = ReturnType<typeof rollRecipe>
export type Blob = ReturnType<typeof arrange>[number]

/** How far a plane facing the unit direction (x, y, z) lies from a blob’s middle when it just touches the unweathered ellipsoid. */
export function supportRadius({cos, sin, a, b, c}: Blob, x: number, y: number, z: number) {
  return Math.hypot((x * cos + z * sin) * a, y * b, (z * cos - x * sin) * c)
}

export default function rollRecipe(random: StableRandom, {blobs: count, spread, facets, noise, fusion, flatten}: Shape, length: number) {
  const blobs = arrange(random.makeChild('clay'), count, spread)
  const planes = facets === 0 ? [] : Array.from({length: 13}, (_, i) => {
    const own = random.makeChild(['press', i])
    const y = (i + 0.5) * 2 / 13 - 1
    const angle = i * goldenAngle + own.makeChild('turn').rollRadius(0.48)
    const x = Math.sqrt(1 - y * y) * Math.cos(angle)
    const z = Math.sqrt(1 - y * y) * Math.sin(angle)
    const support = Math.max(...blobs.map(blob => blob.x * x + blob.y * y + blob.z * z + supportRadius(blob, x, y, z)))
    return {
      x,
      y,
      z,
      limit: support * (1.095 - facets * own.makeChild('slice').vary(0.00385, 0.0011)),
    }
  })
  return {
    blobs,
    planes,
    edge: 0.18 - facets * 0.00145,
    length,
    noise,
    seam: 0.006 + fusion * 0.0068,
    seed: random.makeChild('grain').rollInteger(0x7F_FF_FF_FF),
    squash: 1 - flatten * 0.0076,
  }
}

/** The core has nominal radius 1. Each blob has its own three radii, turn about y and offset into the noise. */
function arrange(random: StableRandom, count: number, spread: number) {
  const phase = random.makeChild('phase').roll() * Math.PI * 2
  const squat = random.makeChild('squat').vary(0.98, 0.22)
  const depth = random.makeChild('depth').vary(0.86, 0.2)
  const bend = random.makeChild('bend').rollRadius(1.48)
  // The first pair sets the bend of the spine. Stagger the rest around the core in a spiral.
  return Array.from({length: count}, (_, i) => {
    const own = random.makeChild(i)
    const r = i ? own.makeChild('radius').vary(i < 3 ? 0.62 : 0.45, 0.21) : 1
    const angle = (i <= 2 ? Math.PI * i + bend * (i - 1.5) : phase + i * goldenAngle) + own.makeChild('angle').rollRadius(0.46)
    const rise = own.makeChild('rise').vary(i < 3 ? 0.12 : 0.26, 0.68)
    const d = i ? (0.72 + r * 0.78) * (0.24 + 0.0076 * spread) * own.makeChild('distance').vary(1, 0.095) : 0
    const reach = d * Math.sqrt(1 - rise ** 2)
    const turn = own.makeChild('turn').rollRadius(1.3)
    return {
      x: Math.cos(angle) * reach * 1.12,
      y: rise * d * squat,
      z: Math.sin(angle) * reach * depth,
      a: r * own.makeChild('width').vary(1.12, 0.14),
      b: r * squat * own.makeChild('height').vary(1, 0.12),
      c: r * depth,
      turn,
      cos: Math.cos(turn),
      sin: Math.sin(turn),
      r,
      offset: own.makeChild('offset').roll() * 81,
    }
  })
}
