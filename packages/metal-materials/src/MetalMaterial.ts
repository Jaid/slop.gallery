import type {MetalFinish, MetalTint} from './MetalFinish.ts'
import type {MetalGraph} from './metalGraph.ts'
import type {Texture} from 'three/webgpu'

import {Color, LinearSRGBColorSpace, MeshPhysicalNodeMaterial, Vector4} from 'three/webgpu'

import metalGraph from './metalGraph.ts'

export type MetalMaterialOptions = {
  /** what it reflects instead of the scene’s environment, like a softly lit studio whose softboxes draw long, crisp highlights along rails; the material borrows it and never disposes it */
  environment?: Texture | null
  /** how strongly it reflects its own `environment`, 1 by default; the scene’s has a strength of its own, `Scene.environmentIntensity` */
  environmentIntensity?: number
  /** the graph to run, built by `createMetalGraph` from a mask of nodes of its own, like a geometry’s attributes; build it once and hand it to every material that shares it */
  graph?: MetalGraph
  /** the name of a vec2 attribute of the geometry telling how deep in a hole through the metal a point lies, which shows dark scale instead, and how freshly honed or polished it is, which keeps it bright and free of patina */
  mask?: string
}

const setTint = (target: Color, tint: MetalTint) => {
  if (typeof tint === 'number') {
    target.setHex(tint)
  } else {
    target.setRGB(...tint, LinearSRGBColorSpace)
  }
}

/**
 * A physically based metal whose whole look is a {@link MetalFinish}: gold, steel, brass, bronze or iron, polished or worn, brushed, turned or hammered, lacquered, patinated or blotched.
 *
 * Every instance runs one shader graph, built once per page, and reads its finish from uniforms, so any number of finishes compile one pipeline (one per mask attribute, and as many as three makes per lighting, shadow receiving and the like), and a new finish never compiles anything. Assigning {@link finish} changes the look live.
 *
 * Its patterns follow the local position in meters, so they stay put on an object that moves and need neither UVs nor tangents; fine relief fades to its average before it could shimmer.
 */
export default class MetalMaterial extends MeshPhysicalNodeMaterial {
  /** the nodes it shares with every metal of the same mask, to build on */
  readonly graph: MetalGraph

  // The uniforms, as objects: three tells materials apart by whether their numbers are 0, which would split finishes into builds of their own.
  readonly grimeColor = new Color
  readonly metalColor = new Color
  readonly metalGrain = new Vector4
  readonly metalMasking = new Vector4
  readonly metalPatina = new Vector4
  readonly metalRelief = new Vector4
  readonly metalSurface = new Vector4
  readonly metalWear = new Vector4
  readonly patinaColor = new Color
  readonly patinaSurface = new Vector4
  readonly wearColor = new Color
  #finish: MetalFinish
  constructor(finish: MetalFinish, {environment = null, environmentIntensity = 1, graph, mask}: MetalMaterialOptions = {}) {
    super()
    this.graph = graph ?? metalGraph(mask)
    this.envMap = environment
    this.envMapIntensity = environmentIntensity
    this.colorNode = this.graph.reflectance
    this.metalnessNode = this.graph.metalness
    this.roughnessNode = this.graph.roughness
    this.normalNode = this.graph.normal
    this.clearcoatNode = this.graph.clearcoat
    this.clearcoatRoughnessNode = this.graph.clearcoatRoughness
    this.#finish = finish
    this.finish = finish
  }

  /** what it looks like, which can change at any time without compiling anything */
  get finish() {
    return this.#finish
  }

  set finish(finish: MetalFinish) {
    this.#finish = finish
    const {grain, grime, hammer, lacquer, patina, wear} = finish
    this.name = finish.title
    setTint(this.metalColor, finish.color)
    this.metalSurface.set(finish.roughness, finish.metalness ?? 1, lacquer?.amount ?? 0, lacquer?.roughness ?? 0)
    setTint(this.wearColor, wear?.color ?? finish.color)
    this.metalWear.set(wear?.amount ?? 0, wear?.scale ?? 1, wear?.roughness ?? 0, 0)
    setTint(this.patinaColor, patina?.color ?? finish.color)
    this.metalPatina.set(patina?.coverage ?? 0, patina?.scale ?? 1, patina?.softness ?? 0.06, patina?.freckles ?? 0)
    this.patinaSurface.set(patina?.roughness ?? finish.roughness, patina?.metalness ?? 1, patina?.opacity ?? 1, 0)
    this.metalGrain.set(...grain?.frequency ?? [0, 0, 0], grain?.depth ?? 0)
    this.metalRelief.set(grain?.roughness ?? 0, hammer?.scale ?? 0, hammer?.depth ?? 0, hammer?.roughness ?? 0)
    setTint(this.grimeColor, grime?.color ?? finish.color)
    this.metalMasking.set(finish.polish ?? 0.14, grime?.amount ?? 0, grime?.roughness ?? finish.roughness, grime?.metalness ?? 0)
  }

  static override get type() {
    return 'MetalMaterial'
  }
}
