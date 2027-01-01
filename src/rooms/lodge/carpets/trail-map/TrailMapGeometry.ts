import type {Point} from '../lib/SquaredPaper.ts'

import hsl from 'okhsl'
import StableRandom from 'stable-random'
import {CatmullRomCurve3, Vector3} from 'three/webgpu'

import {dyes} from '../lib/palette.ts'
import {place, symmetrical} from '../lib/SquaredPaper.ts'
import contours, {isInside, relax, signedArea} from './contours.ts'
import Felt from './Felt.ts'
import {elevationAt, extent, grid, layerHeight, pathDistance, survey} from './terrain.ts'

/** the layers from the valley up */
const layerDyes = [
  hsl.integer(152, 48, 17),
  hsl.integer(140, 52, 38),
  hsl.integer(116, 58, 53),
  hsl.integer(86, 66, 65),
  hsl.integer(58, 78, 54),
  hsl.integer(36, 78, 35),
  hsl.integer(240, 16, 50),
  hsl.integer(88, 26, 91),
]
const pine = hsl.integer(146, 92, 27)
const thread = hsl.integer(88, 42, 87)
const ember = hsl.integer(36, 96, 46)
/** the cabin the trail sets out from */
const cabin: Point = [-1.22, -0.06]
const compass: Point = [0.44, 1]
/** the way from the cabin round the lake and up to the summit */
const trail: ReadonlyArray<Point> = [[-1.13, 0], [-1.06, 0.2], [-0.84, 0.4], [-0.46, 0.44], [-0.1, 0.36], [0.12, 0.12], [0.2, -0.16], [0.42, -0.24], [0.6, -0.1], [0.42, 0.06], [0.48, 0.24], [0.72, 0.22]]
const roundedTrail = new CatmullRomCurve3(trail.map(([x, z]) => new Vector3(x, 0, z))).getSpacedPoints(160).map(({x, z}): Point => [x, z])
/** how high an appliqué stands on whatever it lies on */
const applique = 0.0026
const tree = symmetrical([[0.042, 0], [0.018, 0.013], [0.02, 0.008], [-0.006, 0.02], [-0.004, 0.012], [-0.03, 0.026], [-0.03, 0.005], [-0.042, 0.005]])
const star: ReadonlyArray<Point> = Array.from({length: 16}, (_, corner) => {
  const reach = corner % 2 ? 0.032 : (corner % 4 ? 0.07 : 0.13)
  const angle = corner / 16 * Math.PI * 2
  return [Math.cos(angle) * reach, Math.sin(angle) * reach]
})
/** The height of the land under an outline where it is highest. */
const highest = (outline: ReadonlyArray<Point>) => layerHeight(Math.floor(Math.max(...outline.map(([x, z]) => elevationAt(x, z)))))

type Sew = (outline: ReadonlyArray<Point>, dye: number, lift?: number) => void

/** The layers of the land as felt cut along its contours, with the trail sewn across them and trees, a cabin and a compass sewn on. */
export default function createTrailMapGeometry() {
  const felt = new Felt
  const {columns, elevation} = survey()
  for (const [layer, dye] of layerDyes.entries()) {
    const loops = contours(elevation, columns, layer, {
      cell: grid,
      origin: [-extent[0], -extent[1]],
    }).map(loop => relax(loop, 0.022)).filter(loop => Math.abs(signedArea(loop)) > 0.0025)
    const holes = loops.filter(loop => signedArea(loop) < 0)
    const outlines = loops.filter(loop => signedArea(loop) > 0)
    for (const outline of outlines) {
      felt.add([outline, ...holes.filter(hole => isInside(hole[0], outline))], {
        dye,
        from: layer ? layerHeight(layer - 1) - 0.0004 : 0.0005,
        rim: layer ? 0.005 : 0.009,
        to: layerHeight(layer),
      })
    }
  }
  const sew = (outline: ReadonlyArray<Point>, dye: number, lift = 0) => {
    const ground = highest(outline) + lift
    felt.add([outline], {
      dye,
      from: ground - 0.0006,
      rim: 0.0022,
      to: ground + applique,
    })
  }
  sewTrail(sew)
  sewTrees(sew)
  // The cabin stands the way a map shows it, its roof toward the fire.
  sew(place([[-0.062, -0.052], [0.062, -0.052], [0.062, 0.03], [-0.062, 0.03]], cabin), dyes.charcoal)
  sew(place([[-0.088, 0.018], [0.088, 0.018], [0.03, 0.082], [-0.03, 0.082]], cabin), ember, applique)
  sew(place([[-0.018, -0.046], [0.018, -0.046], [0.018, 0.002], [-0.018, 0.002]], cabin), dyes.ochre, applique)
  sew(place(star, compass, 1.3), thread)
  sew(place([[0.118, 0], [0.026, 0.02], [0.02, 0], [0.026, -0.02]], compass, 1.3, Math.PI / 2), ember, applique)
  return felt.build()
}

/** Running stitches along the trail, and a cross where it ends. */
function sewTrail(sew: Sew) {
  const stitch = symmetrical([[-0.021, 0], [-0.017, 0.0065], [0.017, 0.0065], [0.021, 0]])
  const along = roundedTrail.slice(1).map((point, index) => Math.hypot(point[0] - roundedTrail[index][0], point[1] - roundedTrail[index][1]))
  const total = along.reduce((sum, length) => sum + length, 0)
  const count = Math.round((total - 0.055) / 0.066)
  const at = (way: number): Point => {
    let rest = way
    const index = Math.max(0, along.findIndex(length => (rest -= length) <= 0))
    const share = 1 + rest / along[index]
    const [[ax, az], [bx, bz]] = [roundedTrail[index], roundedTrail[index + 1]]
    return [ax + (bx - ax) * share, az + (bz - az) * share]
  }
  for (let index = 0; index < count; index++) {
    const middle = (index + 0.5) / count * (total - 0.055)
    const [from, to] = [at(middle - 0.01), at(middle + 0.01)]
    sew(place(stitch, at(middle), 1, Math.atan2(to[1] - from[1], to[0] - from[0])), thread)
  }
  const bar: ReadonlyArray<Point> = [[-0.05, -0.0095], [0.05, -0.0095], [0.05, 0.0095], [-0.05, 0.0095]]
  const summit = trail.at(-1)!
  sew(place(bar, summit, 1, Math.PI / 4), ember)
  sew(place(bar, summit, 1, -Math.PI / 4), ember, 0.0008)
}
/** Stands of pines on the lower slopes, clear of the water, the trail and each other. */
function sewTrees(sew: Sew) {
  const random = new StableRandom({seed: 'pines'})
  const planted: Array<Point> = []
  for (let attempt = 0; attempt < 2600 && planted.length < 64; attempt++) {
    const x = (random.next().roll() * 2 - 1) * extent[0]
    const z = (random.next().roll() * 2 - 1) * extent[1]
    const elevation = elevationAt(x, z)
    // Woods grow together and thin out upward.
    const wood = Math.sin(x * 3.3 + 0.6) * Math.sin(z * 3.9 - 0.9)
    const isSoil = elevation > 1.06 && elevation < 2.94
    if (!isSoil || wood < 0.08 || planted.some(([px, pz]) => Math.hypot(px - x, (pz - z) * 0.8) < 0.115)) {
      continue
    }
    const outline = place(tree, [x, z], 1.2 + random.next().roll() * 0.5, Math.PI / 2)
    const layers = new Set(outline.map(([px, pz]) => Math.floor(elevationAt(px, pz))))
    const isClear = layers.size === 1 && !layers.has(0) && pathDistance(roundedTrail, x, z) > 0.085 && Math.hypot(x - cabin[0], z - cabin[1]) > 0.17 && Math.hypot(x - compass[0], z - compass[1]) > 0.25
    if (!isClear) {
      continue
    }
    planted.push([x, z])
    sew(outline, pine)
  }
}
