import type {PlanarReflection} from '../PlanarMirrorMaterial.ts'
import type {LaidWoodGraph, Timber} from 'wood-materials'

import hsl from 'okhsl'
import {normalWorldGeometry} from 'three/tsl'
import {WoodUniforms} from 'wood-materials'

import PlanarMirrorMaterial from '../PlanarMirrorMaterial.ts'

/** How the finish on a wooden floor shades it and how much of the room it mirrors in heavy mode. */
export type FloorFinish = {
  /** how far a wire brush wore the early wood away, see `WoodFinish.brushed` */
  brushed?: number
  /** the environment’s share of the lighting, by default all of it with the mirror and none without */
  envMapIntensity?: number
  /** the mirror in heavy mode, which the joints and every face but those looking up leave out */
  reflection: Omit<PlanarReflection, 'mask'>
  /** the wood’s roughness with the mirror and without it, in fast mode */
  roughness: {
    matte: number
    mirrored: number
  }
}

/** The satin varnish fills the grain, so the reflection is soft but continuous across a board; without it, the wood turns rougher. */
export const satinVarnish: FloorFinish = {
  roughness: {
    mirrored: 0.5,
    matte: 0.65,
  },
  reflection: {
    strength: 0.025,
    grazingStrength: 0.25,
    loss: 3.2,
  },
}

/**
 * Wood laid piece by piece, as boards or parquet, that mirrors the room in heavy mode.
 *
 * The mirror runs on from piece to piece and only breaks at the joints, which stay matte. Every floor laid the same way shares one `graph`, whatever its layout and timber, which live in the `wood` uniforms.
 */
export default abstract class LaidWoodMaterial extends PlanarMirrorMaterial {
  readonly wood = new WoodUniforms

  constructor(graph: LaidWoodGraph, timber: Timber, reflections: boolean, readonly finish: FloorFinish) {
    const {brushed, envMapIntensity, reflection} = finish
    const roughness = reflections ? finish.roughness.mirrored : finish.roughness.matte
    super(null, {
      color: hsl.integer(0, 0, 100),
      envMapIntensity,
      roughness,
      reflection: reflections ? {
        ...reflection,
        mask: graph.joint.oneMinus().mul(normalWorldGeometry.y.step(0.5)),
      } : undefined,
    })
    this.name = timber.title
    this.wood.setFinish({
      brushed,
      roughness,
      timber,
    })
    this.colorNode = graph.color
    this.roughnessNode = graph.roughness
    this.normalNode = graph.normal
  }
}
