import type {PieceRolls} from './rolls.ts'
import type {WoodGraph} from './woodGraph.ts'
import type {Node} from 'three/webgpu'

import {clamp, float, max, mix, normalWorldGeometry, positionWorld, select, texture, vec2, vec3} from 'three/tsl'

import fieldTexture from './fieldTexture.ts'
import {rollsOf} from './rolls.ts'
import {woodProperty} from './woodProperty.ts'

/** The graph of wood laid piece by piece, as boards or parquet, besides where its joints are. */
export type LaidWoodGraph = WoodGraph & {
  /** how much of a joint between two pieces covers the point, from 0 to 1 */
  joint: Float
}
/** One pair of a piece’s edges. */
type Edge = {
  /** how much of a joint lies there, all of it by default, none where boards run unbroken */
  amount?: Float
  /** how far inside the piece the point lies from the nearer of them */
  distance: Float
  /** how much of the way across them a pixel covers */
  pixel: Float
  /** on which side of the piece’s middle it lies, by its sign */
  side: Float
}
type Float = Node<'float'>

/** The streams of chance of the piece numbered `id`, each a value from 0 to 1 of its own. */
export const pieceRandom = (id: Node<'int'>) => rollsOf(id.toUint())

/** How far a pixel moves along a world `axis`, to the right and down, which never jumps where one piece ends and the next begins. */
export const pixelRate = (axis: Node<'vec3'>) => vec2(positionWorld.dFdx().dot(axis), positionWorld.dFdy().dot(axis))

/** What lies over a whole laid surface, from `a` and `b`, its world meters: the `patina` of sun and wear around 1, and how `rough` its edges broke, around 0. */
export function laidWear(a: Float, b: Float) {
  const field = texture(fieldTexture('figure'))
  const place = vec2(a, b).add(woodProperty('joints', 'vec4').y.mod(977))
  const clouds = field.sample(place.mul(0.14)) as Node<'vec4'>
  const grit = field.sample(place.mul(2.15)) as Node<'vec4'>
  return {
    patina: clouds.y.sub(0.5).mul(0.22).add(grit.y.sub(0.5).mul(0.1)).add(1).toVar('laidPatina'),
    rough: grit.y.sub(0.5).add(clouds.x.sub(0.5).mul(0.3)).toVar('laidRough'),
  }
}

/**
 * The joints round a piece and the wear of its edges, which chipped and rounded unevenly: `joint`, how much of a joint covers the point, `shade`, paler on the rubbed arris and darker in its shadow, and `tilts`, how steeply the face rolls off toward each pair of `edges`, which catches the light along them.
 *
 * Bands thinner than a pixel fade to their average instead of crawling.
 */
export function wornEdges(edges: ReadonlyArray<Edge>, footprint: Float, rough: Float) {
  const seam = woodProperty('joints', 'vec4').x
  const bevel = woodProperty('boards', 'vec4').w
  const half = seam.mul(rough.mul(1.3).add(1).max(0.3))
  const chip = rough.mul(bevel).mul(0.6)
  const over = (coverage: (edge: Edge) => Float) => edges.map(edge => coverage(edge).mul(edge.amount ?? float(1))).reduce((one, other) => max(one, other))
  const joint = over(({distance, pixel}) => clamp(float(0.5).sub(distance.sub(half).div(pixel)), 0, 1).mul(half.mul(2).div(pixel).min(1)))
  // The roll reaches about twice as far in as the bevel, steepest at the joint.
  const roll = ({distance}: Edge) => distance.add(chip).smoothstep(bevel.mul(0.25), bevel.mul(2.15)).oneMinus()
  const lip = over(roll)
  const shadow = over(({distance}) => distance.add(chip).smoothstep(0, bevel.mul(1.5)).oneMinus())
  const grime = over(({distance}) => distance.smoothstep(0, bevel.mul(5)).oneMinus())
  const near = footprint.smoothstep(bevel.mul(0.3), bevel.mul(1.3)).oneMinus()
  return {
    joint,
    shade: lip.sub(shadow).mul(0.6).sub(grime.mul(rough.add(0.6)).mul(0.16)).mul(near).add(1),
    tilts: edges.map(edge => roll(edge).mul(edge.side.sign()).mul(0.34).mul(edge.distance.smoothstep(0, edge.pixel.mul(1.5))).mul(near).mul(edge.amount ?? float(1))),
  }
}

/** The short splits that drying left in the ends of some boards, how much of one covers the point, `inset` meters from the nearer end and `across` the board from its middle, whose `rolls` tell where they lie. */
export function endChecks({across, inset, pixel, rolls, rough, side, width}: {
  across: Float
  inset: Float
  /** how much of the way across the board a pixel covers */
  pixel: Float
  rolls: PieceRolls
  rough: Float
  /** which end it is, by its sign */
  side: Float
  width: Float
}) {
  // Three ends in ten, never both of one board.
  const split = rolls(14).add(side.sign().mul(0.25)).fract().step(0.7)
  const reach = rolls(15).mul(0.13).add(0.05)
  const open = inset.div(reach).oneMinus().clamp(0, 1)
  const path = across.sub(rolls(16).sub(0.5).mul(width).mul(0.8)).add(inset.mul(rolls(17).sub(0.5)).mul(0.05)).add(rough.mul(0.0025))
  const half = open.mul(0.0009).add(0.0002)
  return clamp(float(0.5).sub(path.abs().sub(half).div(pixel)), 0, 1).mul(half.mul(2).div(pixel).min(1)).mul(open.smoothstep(0, 0.4)).mul(split)
}

/** The pieces’ `wood` joined into one surface: the seams’ color where a `joint` covers it, here and there paler with dust, as `rough` tells, and every piece a little glossier or duller than the next by `sheen`, a value of its own from 0 to 1. */
export function joinPieces(wood: WoodGraph, joint: Float, rough: Float, sheen: Float): LaidWoodGraph {
  const color = mix(wood.color, woodProperty('color.seam', 'color').mul(rough.mul(1.6).add(1.3).max(0.6)), joint).toVar('laidColor')
  return {
    ...wood,
    color,
    glow: color.mul(woodProperty('glow', 'color')),
    joint,
    roughness: wood.roughness.add(joint.mul(0.1)).add(sheen.sub(0.5).mul(0.08)).clamp(0.02, 1),
  }
}

/**
 * The world directions pieces run along and lie side by side across on the face being drawn: on floors, ceilings and slopes as the layout’s frame in `wood.boardFrame` tells, on faces within 15° of upright standing or level along the face, as `wood.joints.w` tells, so one material lines every wall of a room, whichever way it faces.
 */
export function laidDirections() {
  const frame = woodProperty('boardFrame', 'vec4')
  const n = normalWorldGeometry
  const upright = n.y.abs().lessThan(0.25)
  const standing = woodProperty('joints', 'vec4').w.greaterThan(0.5)
  // An upright face’s level direction, which the right hand turns from its normal round y.
  const level = vec3(n.z, 0, n.x.negate()).normalize()
  const up = vec3(0, 1, 0)
  return {
    along: select(upright, select(standing, up, level), vec3(frame.x, 0, frame.y)),
    across: select(upright, select(standing, level, up), vec3(frame.z, 0, frame.w)),
  }
}
