import type {RockForm} from '#src/lib/gallery/moonfall/StrangeRock.ts'
import type {Vec3} from '#src/lib/gallery/types.ts'
import type {RockRequest} from './rocks.worker.ts'
import type {BlobRockOptions} from 'blob-rock'

import {presets} from 'blob-rock/presets'
import {clamp, degreesToRadians} from 'math'
import {Euler, Quaternion, Vector3} from 'three/webgpu'

import {environmentRandom} from '#src/lib/environmentSeed.ts'
import {moonfallCrater} from '#src/lib/gallery/moonfall/config.ts'
import {craterSurface} from '#src/lib/gallery/moonfall/CraterSurface.ts'
import {ejectaBlocks} from '#src/lib/gallery/moonfall/ejecta.ts'
import StrangeRock from '#src/lib/gallery/moonfall/StrangeRock.ts'
import {weldedSurfaceSkin} from '#src/lib/physics/weldedSurface.ts'
import {graphicsProfile, graphicsProfiles} from '#src/lib/rendering/graphicsMode.ts'

/** a strange rock where it lies when a game begins, in the crater’s own frame: its foot’s place and its turn, as Euler angles */
export type LyingRock = Pick<Lie, 'position' | 'rotation'> & {rock: StrangeRock}
/** a part of the crater a strange rock may lie in: a ring round its middle from `from` to `to` meters out, and how likely a rock lies in it compared with the others */
type Zone = {
  from: number
  to: number
  weight: number
}
/** where a rock lies, in the crater’s own frame: where its foot stands and how it is turned, as Euler angles, and its middle and how far it reaches from there at most, which tell what it is clear of */
type Lie = {
  middle: Vec3
  position: Vec3
  radius: number
  rotation: Vec3
}

/** the level shelf just inside the crater’s cut edge, in plain view from all round the rope */
const shelf: Zone = {
  from: 8.3,
  to: 8.9,
  weight: 4,
}
/** the crater’s floor round its peak, its walls up to the crest of its rim, and the shelf */
const zones: ReadonlyArray<Zone> = [
  {
    from: 0.4,
    to: 3.4,
    weight: 3,
  },
  {
    from: 3.4,
    to: shelf.from,
    weight: 2,
  },
  shelf,
]
/** how steep the ground under a rock may be, in radians, and how far it may stray from the plane the rock is laid on, from its highest to its lowest under the rock, as a share of how far the rock’s foot reaches from its middle: the rock tips onto whatever bears it there, a little, instead of sliding off or hanging in the air */
const steepest = degreesToRadians(16)
const unevenness = 0.11
/** how large a circle a triangle of the ground has to hold for a rock to be laid on its middle, in meters, so a good part of the rock’s foot lies on that one plane */
const flatRadius = 0.04
/** how far a rock keeps from the ejecta blocks and how far apart two rocks lie at least, between the balls round them, in meters */
const blockClearance = 0.04
const rockClearance = 0.3
/** how many places a rock tries in its part of the crater before it settles for the shelf, where there is always room */
const tries = 100
const up = new Vector3(0, 1, 0)
/** the balls round the ejecta blocks, which no rock may reach into: their middles and how far they reach from there at most */
const blocks = ejectaBlocks.map(({position, scale, size}) => ({
  position,
  reach: size * Math.max(...scale),
}))
/** the places of each zone a rock may be laid on, found when first asked for */
const spots = new Map<Zone, ReadonlyArray<readonly [x: number, z: number]>>

/** Roll the number of stones and each stone’s own recipe independently of its placement. */
export function rockRecipes(seed: number) {
  const random = environmentRandom(seed).makeChild(['moonfall', 'rocks'])
  const [fewest, most] = moonfallCrater.rocks
  const count = random.makeChild('count').rollInteger(fewest, most)
  return Array.from({length: count}, (_, index) => {
    const own = random.makeChild([index + 1, 'form'])
    const preset = own.makeChild('family').rollItem(['meld', 'river', 'crag', 'colony'] as const, {weights: [60, 18, 15, 7]})
    const shape = presets[preset]
    const vary = (key: string, value: number) => clamp(own.makeChild(key).vary(value, 9), 0, 100)
    return {
      seed,
      id: own.ids,
      length: 0.11 + 0.14 * own.makeChild('length').roll() ** 1.6,
      preset,
      blobs: own.makeChild('count').varyInteger(shape.blobs, 2),
      spread: vary('spread', shape.spread),
      facets: vary('cut', shape.facets),
      noise: vary('noise', shape.noise),
      fusion: vary('blend', shape.fusion),
      flatten: vary('flat', shape.flatten),
    } satisfies BlobRockOptions
  })
}

/** Shape the deal off the render thread as part of loading Moonfall, then lay it out on the page’s crater. */
export async function loadRocks(seed: number, budget = graphicsProfile.rockTriangles) {
  const recipes = rockRecipes(seed)
  // Only Cinematic needs enough samples to justify several workers. Preserve deal order regardless of which batch finishes first.
  const workers = budget > graphicsProfiles.heavy.rockTriangles ? clamp(navigator.hardwareConcurrency - 1, 1, 3) : 1
  const batches = Array.from({length: workers}, (_, i) => castBatch({
    budget,
    recipes: recipes.slice(Math.floor(i * recipes.length / workers), Math.floor((i + 1) * recipes.length / workers)),
  }))
  const forms = await Promise.all(batches)
  return strangeRocks(seed, forms.flat())
}

/**
 * The strange rocks lying loose in Moonfall’s crater in the environment of `seed`: how many, between the fewest and the most of `moonfallCrater.rocks`, the form of each and where each lies, in the crater’s own frame.
 *
 * Every rock is laid on the crater’s ground as it is collided with, along the ground’s slope, on the middle of one of its gentler, larger triangles, where the ground is even enough to bear it, clear of the ejecta blocks and of the other rocks. The first always lies on the shelf inside the crater’s edge, where whoever walks round the rope sees it; each of the others rolls for its part of the crater, which the large ones seldom find a place in but on the shelf.
 */
export default function strangeRocks(seed: number, forms: ReadonlyArray<RockForm>): ReadonlyArray<LyingRock> {
  const random = environmentRandom(seed).makeChild(['moonfall', 'rocks'])
  const lying: Array<Lie> = []
  return forms.map((form, index) => {
    const own = random.makeChild(index + 1)
    const zone = index ? own.makeChild('zone').rollItem(zones, {weights: zones.map(({weight}) => weight)}) : shelf
    const yaw = own.makeChild('yaw').roll() * Math.PI * 2
    let lie: Lie | undefined
    for (let attempt = 0; !lie && attempt < tries * 2; attempt++) {
      const places = spotsOf(attempt < tries ? zone : shelf)
      const [x, z] = places[own.makeChild(['place', attempt]).rollInteger(places.length - 1)]
      lie = lieAt(x, z, form, yaw, lying)
    }
    if (!lie) {
      throw new Error('The crater has no room left for another strange rock.')
    }
    lying.push(lie)
    return {
      rock: new StrangeRock(index + 1, form),
      position: lie.position,
      rotation: lie.rotation,
    }
  })
}

async function castBatch(request: RockRequest) {
  const worker = new Worker(new URL('rocks.worker.ts', import.meta.url), {type: 'module'})
  try {
    return await new Promise<Array<RockForm>>((resolve, reject) => {
      worker.addEventListener('message', ({data}: MessageEvent<Array<RockForm>>) => resolve(data))
      worker.addEventListener('error', event => reject(new Error(event.message)))
      worker.postMessage(request)
    })
  } finally {
    worker.terminate()
  }
}
/** The middles of the gentler, larger triangles of the crater’s ground within the zone. */
function spotsOf(zone: Zone) {
  if (!spots.size) {
    const flats = Map.groupBy(craterSurface().flats(steepest, flatRadius), ([x, z]) => {
      const distance = Math.hypot(x, z)
      return zones.find(({from, to}) => distance >= from && distance < to)
    })
    for (const part of zones) {
      spots.set(part, flats.get(part) ?? [])
    }
  }
  return spots.get(zone)!
}
/** How a rock of the `form`, turned by `yaw` round the ground’s up, lies at the place `(x, z)` of the crater, or undefined where the ground there doesn’t bear it or it isn’t clear of the ejecta blocks and of the rocks `lying` there already. */
function lieAt(x: number, z: number, form: RockForm, yaw: number, lying: ReadonlyArray<Lie>): Lie | undefined {
  const [width, height, depth] = form.size
  const footprint = Math.hypot(width, depth) / 2
  const radius = Math.hypot(width, height, depth) / 2
  const bed = craterSurface().bed(x, z, footprint)
  if (!bed || Math.acos(bed.normal[1]) > steepest || bed.rise + bed.sag > unevenness * footprint) {
    return
  }
  // Over the highest ground under it, and over the skin that keeps whatever lies on the crater’s ground off its triangles.
  const position: Vec3 = [x, bed.height + bed.rise + weldedSurfaceSkin, z]
  const middle: Vec3 = [x, position[1] + height / 2, z]
  const apart = ([otherX, otherY, otherZ]: Readonly<Vec3>) => Math.hypot(otherX - x, otherY - middle[1], otherZ - z)
  if (blocks.some(block => apart(block.position) < block.reach + radius + blockClearance)) {
    return
  }
  if (lying.some(other => apart(other.middle) < other.radius + radius + rockClearance)) {
    return
  }
  // Its own up along the ground’s, then turned round that.
  const tilt = new Quaternion
  tilt.setFromUnitVectors(up, new Vector3(...bed.normal))
  const turn = new Quaternion
  const rotation = new Euler
  rotation.setFromQuaternion(tilt.multiply(turn.setFromAxisAngle(up, yaw)))
  return {
    middle,
    position,
    radius,
    rotation: [rotation.x, rotation.y, rotation.z],
  }
}
