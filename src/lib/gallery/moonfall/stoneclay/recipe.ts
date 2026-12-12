import type StableRandom from 'stable-random'

const goldenAngle = Math.PI * (3 - Math.sqrt(5))
/** A family gives the rolls their middle values. Spread, fusion, noise, facets and flattening are percentages, as in the Stoneclay study. */
const families = [
  {
    family: 'Meld',
    count: 8,
    spread: 81,
    blend: 50,
    noise: 55,
    cut: 44,
    flat: 26,
  },
  {
    family: 'River',
    count: 5,
    spread: 42,
    blend: 92,
    noise: 23,
    cut: 15,
    flat: 69,
  },
  {
    family: 'Crag',
    count: 11,
    spread: 71,
    blend: 44,
    noise: 78,
    cut: 89,
    flat: 14,
  },
  {
    family: 'Colony',
    count: 14,
    spread: 99,
    blend: 24,
    noise: 26,
    cut: 0,
    flat: 21,
  },
] as const

export type Recipe = ReturnType<typeof rollRecipe>
export type Blob = ReturnType<typeof arrange>[number]

/** How far a plane facing the unit direction (x, y, z) lies from a blob’s middle when it just touches the unweathered ellipsoid. */
export function supportRadius({cos, sin, a, b, c}: Blob, x: number, y: number, z: number) {
  return Math.hypot((x * cos + z * sin) * a, y * b, (z * cos - x * sin) * c)
}

/** Roll each stone independently. Most are Meld, with an occasional river pebble or crag and the odd cluster whose blobs are barely fused. */
export default function rollRecipe(random: StableRandom) {
  const family = random.makeChild('family').rollItem(families, {weights: [60, 18, 15, 7]})
  const vary = (key: 'blend' | 'cut' | 'flat' | 'noise' | 'spread') => Math.max(0, Math.min(100, random.makeChild(key).vary(family[key], 9)))
  const count = random.makeChild('count').varyInteger(family.count, 2)
  const spread = vary('spread')
  const cut = vary('cut')
  const blobs = arrange(random.makeChild('clay'), count, spread)
  const planes = cut === 0 ? [] : Array.from({length: 13}, (_, i) => {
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
      limit: support * (1.095 - cut * own.makeChild('slice').vary(0.00385, 0.0011)),
    }
  })
  return {
    blobs,
    planes,
    edge: 0.18 - cut * 0.00145,
    family: family.family,
    length: 0.11 + 0.14 * random.makeChild('length').roll() ** 1.6,
    noise: vary('noise'),
    seam: 0.006 + vary('blend') * 0.0068,
    seed: random.makeChild('grain').rollInteger(0x7F_FF_FF_FF),
    squash: 1 - vary('flat') * 0.0076,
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
