import type {LaidWoodGraph} from './laid.ts'
import type {WoodMarks} from './marks.ts'
import type {BoardLayout, ParquetLayout, WoodFinish} from './WoodFinish.ts'
import type {WoodGraph} from './woodGraph.ts'
import type {WoodAxis} from './WoodUniforms.ts'
import type {Texture} from 'three/webgpu'

import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {createBoardsGraph} from './boards.ts'
import {attributeGrain, axisGrain} from './grains.ts'
import {createParquetGraph} from './parquet.ts'
import {createWoodGraph} from './woodGraph.ts'
import WoodUniforms from './WoodUniforms.ts'

/** where the grain comes from: the `woodGrain` attribute, which `withWoodGrain` bakes into the geometry piece by piece, or one of the mesh’s axes (see {@link axisGrain}) */
export type WoodGrainSource = WoodAxis | 'attribute'

export type WoodMaterialOptions = SharedOptions & ({
  /** the graph to run, built by `createWoodGraph` from a grain, a mask and marks of its own, like a frame’s attributes; build it once and hand it to every material that shares it */
  graph?: WoodGraph
  /** none, as a graph already holds its marks */
  marks?: undefined
} | {
  graph?: undefined
  /** what a tool or the years left on the wood, like `adzeMarks()`, in a graph of its own; make it once and hand it to every material that shares it */
  marks?: WoodMarks
})
type SharedOptions = {
  /** lays the wood as boards in staggered courses, mapped by world position, see {@link createBoardsGraph} */
  boards?: BoardLayout
  /** what it reflects instead of the scene’s environment; the material borrows it and never disposes it */
  environment?: Texture | null
  /** how strongly it reflects its own `environment`, 1 by default; the scene’s has a strength of its own, `Scene.environmentIntensity` */
  environmentIntensity?: number
  /** the light it gets from its surroundings beyond the scene’s lights, which it scatters back in its own color, as linear RGB factors, like the glow of lit plaster on the faces of beams that turn away from every lamp */
  glow?: readonly [red: number, green: number, blue: number]
  /** where the grain comes from, the `woodGrain` attribute by default */
  grain?: WoodGrainSource
  /** lays the wood as parquet, mapped by world position, see {@link createParquetGraph} */
  parquet?: ParquetLayout
}

const builders = {
  attribute: (marks?: WoodMarks) => createWoodGraph(attributeGrain(), {}, {marks}),
  axis: (marks?: WoodMarks) => createWoodGraph(axisGrain(), {}, {marks}),
  boards: createBoardsGraph,
  parquet: createParquetGraph,
}
const unmarked = {}
/** the graphs built so far, by their marks */
const graphs = new WeakMap<typeof unmarked | WoodMarks, Partial<Record<keyof typeof builders, WoodGraph>>>

/** The graph of every wood whose grain comes from `source`, or of all boards or parquet, with the same `marks` or none, built the first time it is asked for. Every axis shares one graph, as the axis is a uniform. */
export function woodGraph(source: 'boards' | 'parquet', marks?: WoodMarks): LaidWoodGraph
export function woodGraph(source?: WoodGrainSource | 'boards' | 'parquet', marks?: WoodMarks): WoodGraph
export function woodGraph(source: WoodGrainSource | 'boards' | 'parquet' = 'attribute', marks?: WoodMarks): WoodGraph {
  const kind = source in builders ? source as keyof typeof builders : 'axis'
  const built = graphs.getOrInsertComputed(marks ?? unmarked, () => ({}))
  built[kind] ??= builders[kind](marks)
  return built[kind]
}

/**
 * Physically based wood whose whole look is a {@link WoodFinish}: a timber, its rings, pores, figure, rays, knots and burl, oiled, waxed, lacquered or brushed.
 *
 * Every instance of a grain and its marks runs one shader graph, built once per page, and reads its finish from uniforms, so any number of timbers and finishes compile one pipeline, and a new finish never compiles anything. Assigning {@link finish} changes the look live.
 *
 * Fine rings and pores fade to their average before they could shimmer; it needs neither UVs nor tangents.
 */
export default class WoodMaterial extends MeshPhysicalNodeMaterial {
  /** the nodes it shares with every wood of the same grain, to build on */
  readonly graph: WoodGraph
  /** its uniforms, as objects: three tells materials apart by whether their numbers are 0, which would split finishes into builds of their own */
  readonly wood = new WoodUniforms
  #finish: WoodFinish
  constructor(finish: WoodFinish, {boards, environment = null, environmentIntensity = 1, glow, grain = 'attribute', graph, marks, parquet}: WoodMaterialOptions = {}) {
    super()
    this.graph = graph ?? woodGraph(boards ? 'boards' : (parquet ? 'parquet' : grain), marks)
    if (boards) {
      this.wood.setBoards(boards)
    } else if (parquet) {
      this.wood.setParquet(parquet)
    } else if (grain !== 'attribute') {
      this.wood.setAxis(grain)
    }
    if (glow) {
      this.wood.glow.setRGB(...glow)
    }
    this.envMap = environment
    this.envMapIntensity = environmentIntensity
    this.colorNode = this.graph.color
    this.roughnessNode = this.graph.roughness
    this.normalNode = this.graph.normal
    this.clearcoatNode = this.graph.clearcoat
    this.clearcoatRoughnessNode = this.graph.clearcoatRoughness
    this.emissiveNode = this.graph.glow
    this.#finish = finish
    this.finish = finish
  }

  /** what it looks like, which can change at any time without compiling anything */
  get finish() {
    return this.#finish
  }

  set finish(finish: WoodFinish) {
    // The uniforms reject a finish they can’t draw before anything else takes it.
    this.wood.setFinish(finish)
    this.#finish = finish
    this.name = finish.title ?? finish.timber.title
  }

  static override get type() {
    return 'WoodMaterial'
  }
}
