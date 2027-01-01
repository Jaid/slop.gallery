import type {WoodMask} from './woodGraph.ts'
import type {Node} from 'three/webgpu'

import {visibleDetail} from 'material-graph-kit'
import {float, hash, mx_noise_float, mx_worley_noise_float, texture, vec2, vec3} from 'three/tsl'

import fieldTexture from './fieldTexture.ts'
import {lineNoise, lineStream} from './lineNoise.ts'

/** A point on the face of a piece of wood, in meters, whatever the scale its grain is drawn at. */
export type WoodFace = {
  /** across the fibers */
  across: Float
  /** along the fibers */
  along: Float
  /** how much of the face a pixel covers, which marks have to fade by before they could shimmer */
  footprint: Float
  /** a value from 0 to 1 of the piece’s own, which the wood’s seeds turn too */
  piece: Float
  /** where the point lies on the whole of a laid surface, which runs on from piece to piece, for what was left across the joints, `along` and `across` for wood that isn’t laid */
  place: Node<'vec2'>
}
/**
 * What a tool or the years left on wood: how deep it cut, as `relief` in meters, the `shade` of the dirt that settled in it, 1 where the wood stayed clean, and how much rougher it left the finish, below 0 where it polished it.
 *
 * Woods with the same marks share one graph, told apart by the function itself, so make it once and hand it to every material that wears it.
 */
export type WoodMarks = (face: WoodFace) => Pick<WoodMask, 'roughness'> & Required<Pick<WoodMask, 'relief' | 'shade'>>
type Float = Node<'float'>

const unit = (node: Float) => node.mul(0.5).add(0.5)

/** The scoops an adze leaves on hewn timber, `length` by `width` meters each and `depth` deep, meeting in crisp ridges, each cut by a stroke of its own. */
export const adzeMarks = ({depth = 0.011, length = 0.19, width = 0.08} = {}): WoodMarks => ({across, along, footprint, piece}) => {
  const offset = piece.mul(83)
  const waver = mx_noise_float(vec2(along.mul(2.1), across.mul(6)).add(offset)).mul(0.25)
  // The distance to the nearest stroke’s middle, squared, is a round scoop, and where two scoops meet stands a ridge.
  const scoop = mx_worley_noise_float(vec2(along.div(length).add(offset), across.div(width).add(waver).add(offset.mul(1.7)))).toVar('adzeScoop')
  const visible = visibleDetail(footprint, width * 0.7)
  return {
    relief: scoop.mul(scoop).mul(depth).mul(visible),
    // Handling wears the ridges pale and leaves the smoke in the scoops.
    shade: scoop.smoothstep(0.1, 0.75).mul(0.32).add(0.8).mul(visible).add(float(0.93).mul(visible.oneMinus())),
  }
}

/** The arcs a circular saw’s blade of `radius` meters leaves on rough-sawn boards, `spacing` meters apart, every tooth cutting `depth` deep at most, planed off here and there. */
export const sawMarks = ({depth = 0.0005, radius = 0.42, spacing = 0.012} = {}): WoodMarks => ({across, along, footprint, piece}) => {
  const seed = piece.mul(61)
  const off = across.add(hash(piece.mul(4099).floor()).sub(0.5).mul(0.3))
  const bow = float(radius * radius).sub(off.mul(off)).max(0.0001).sqrt()
  const travel = along.add(bow.mul(hash(piece.mul(9973).floor()).sub(0.5).sign()))
  // The board was fed unevenly.
  const phase = travel.div(spacing).add(lineNoise(travel.mul(1.7), lineStream(piece)).mul(3)).toVar('sawPhase')
  const stroke = phase.floor()
  const cut = hash(stroke.add(4096).add(piece.mul(977).floor())).mul(0.7).add(0.3)
  const edge = phase.fract().sub(0.5).abs().mul(2)
  const patches = unit(mx_noise_float(vec3(along.mul(1.3), across.mul(5), seed))).smoothstep(0.25, 0.65)
  const marks = edge.mul(edge).mul(cut).mul(patches).mul(visibleDetail(footprint, spacing)).toVar('sawMarks')
  return {
    relief: marks.mul(-depth),
    shade: marks.mul(-0.3).add(1.04),
  }
}

/** The cracks green timber tears open along its fibers as it dries, up to `width` meters wide, in `chance` of the cells of its face. */
export const dryingChecks = ({chance = 0.5, width = 0.0035} = {}): WoodMarks => ({across, along, piece}) => {
  const seed = piece.mul(8191).floor()
  // Cracks are thin across the fibers alone, so only that way does a pixel’s size blur them, not where the face runs off along them.
  const pixel = across.fwidth().max(1e-6)
  const row = across.div(0.075).toVar()
  const rowId = row.floor().add(512)
  const column = along.div(1.1).add(hash(rowId.add(seed)))
  const id = column.floor().add(512).mul(1024).add(rowId).add(seed)
  const reach = hash(id.add(41)).mul(0.3).add(0.14)
  const du = column.fract().sub(hash(id.add(67)).mul(0.16).add(0.42)).mul(1.1)
  // Every crack follows the fibers’ wander.
  const path = lineNoise(along.mul(2.6), lineStream(hash(id.add(7)))).mul(0.0045).add(lineNoise(along.mul(34), lineStream(hash(id.add(29)))).mul(0.0007))
  const dv = row.fract().sub(hash(id.add(89)).mul(0.3).add(0.35)).mul(0.075).sub(path)
  const present = hash(id.add(13)).lessThan(chance).select(float(1), float(0))
  const half = float(1).sub(du.div(reach).pow2()).max(0).mul(hash(id.add(101)).mul(0.6).add(0.4)).mul(width / 2)
  // How much of the crack lies in a window a little wider than the pixel, which adds up to its width wherever it runs between the pixels, so a thin one fades evenly instead of breaking into dots.
  const reachOfPixel = pixel.mul(0.75)
  const crack = dv.add(reachOfPixel).min(half).sub(dv.sub(reachOfPixel).max(half.negate())).div(reachOfPixel.mul(2)).clamp(0, 1).mul(present).toVar('woodCheck')
  return {
    // Its depth only shows once it spans a few pixels, as the slope is taken from neighboring ones.
    relief: crack.mul(-0.003).mul(half.mul(2).div(pixel).smoothstep(1.5, 4)),
    shade: crack.mul(-0.86).add(1),
  }
}

/**
 * What years of walking leave on a floor: groups of thin scuffs, running on over the joints, oil worn to a polish in cloudy patches and dirt trodden in beside them.
 *
 * `wear` tells how badly, from barely at 0 to threadbare at 1, as a number for the whole floor or as a node, like the distance from the path everyone takes.
 */
export const scuffs = ({wear = 0.5}: {wear?: Float | number} = {}): WoodMarks => ({place}) => {
  const field = texture(fieldTexture('figure'))
  const look = (angle: number, often: number, warp?: Node<'vec2'>) => {
    const [cos, sin] = [Math.cos(angle) * often, Math.sin(angle) * often]
    const turned = vec2(place.x.mul(cos).sub(place.y.mul(sin)), place.x.mul(sin).add(place.y.mul(cos)))
    return field.sample(warp ? turned.add(warp) : turned) as Node<'vec4'>
  }
  const clouds = look(0.41, 0.14).toVar('scuffClouds')
  const patches = look(-0.75, 0.49).toVar('scuffPatches')
  const grit = look(0, 2.15, vec2(clouds.x, patches.x).mul(0.38)).toVar('scuffGrit')
  const dirt = patches.y.sub(0.5).add(grit.y.sub(0.5).mul(0.58)).add(clouds.y.sub(0.5).mul(0.66)).toVar('scuffDirt')
  const worn = (typeof wear === 'number' ? float(wear) : wear).add(dirt.mul(0.46)).clamp(0, 1).toVar('scuffWear')
  const scratched = patches.w.mul(clouds.y.smoothstep(0.22, 0.94)).add(grit.w.mul(patches.y.smoothstep(0.38, 0.72))).mul(worn.add(0.25)).min(1).toVar('scuffScratches')
  return {
    relief: scratched.mul(-0.00003),
    roughness: dirt.mul(0.095).sub(worn.mul(0.16)).add(scratched.mul(0.2)),
    shade: worn.mul(0.14).add(dirt.mul(0.2)).add(scratched.mul(0.95)).add(0.97),
  }
}

/** Several marks on the same wood, like the cracks of hewn timber. */
export const layerMarks = (...layers: ReadonlyArray<WoodMarks>): WoodMarks => face => layers.map(marks => marks(face)).reduce((below, above) => ({
  relief: below.relief.add(above.relief),
  roughness: (below.roughness ?? float(0)).add(above.roughness ?? float(0)),
  shade: below.shade.mul(above.shade),
}))
