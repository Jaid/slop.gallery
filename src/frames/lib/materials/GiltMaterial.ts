import type {FrameSurface} from './frameAttributes.ts'
import type {MetalFinish} from 'metal-materials'
import type {Node} from 'three/webgpu'

import MetalMaterial from 'metal-materials'
import {clamp, float, metalness as metalnessProperty, mix, roughness as roughnessProperty, vec2} from 'three/tsl'

import {heightNormal, riseNormal} from '#src/lib/materials/filters.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {acrossPixel, scattered} from './carving.ts'
import {frameSurface as readSurface} from './frameAttributes.ts'
import frameMetalGraph, {createFrameMetalGraph} from './frameMetalGraph.ts'
import frameStudio from './frameStudio.ts'

/** carving cut into the gilding, in meters of height over the surface, and how deep it cuts at most, which tells its hollows from its crests */
export type GiltRelief = {
  /** whether it samples the carving all across every pixel, see `acrossPixel`, so even one as fine as the pixels neither glitters nor blurs; `height` must take no derivatives of its own then */
  antialiased?: boolean
  depth: number
  height: (surface: FrameSurface) => Float
}

/** how the leaf looks, see {@link giltFinish} */
export type GiltLook = {
  /** whether tiny pits break up the leaf’s roughness and normal */
  crackle?: boolean
  /** how strongly the leaf mirrors the studio, relative to the default */
  environmentIntensity?: number
  /** how much dirt has settled in the hollows, 0 to 1 */
  grime?: number
  /** the gold leaf’s reflectance in linear RGB */
  leafColor?: readonly [number, number, number]
  /** how far the polished ridges and the matte flats scatter their reflections */
  roughness?: {
    burnished: number
    matte: number
  }
}

export type GiltOptions = GiltLook & {
  /** whether only burnished leaf, at a roughness of 0.25 or less, traces screen-space reflections where the graphics have them, at a fraction of their cost; rougher leaf keeps its studio reflection and its metallic lighting */
  burnishedReflections?: boolean
  /** paint or enamel over the gilding, where its mask is 1 */
  overlay?: (surface: FrameSurface) => {
    color: Node<'vec3'>
    /** surface offset from the gilding, in meters */
    height?: Float
    /** index of refraction of the coating */
    ior?: number
    mask: Float
    roughness?: number
  }
  relief?: GiltRelief
}

type Float = Node<'float'>

/** water gilding’s deep yellow gold, a touch cooler than the shared gold of the fittings */
const waterGold = [0.9, 0.55, 0.2] as const
/** what the dust and old size in the hollows darken the leaf by */
const dirt = [0.42, 0.34, 0.24] as const
let burnishedOutputs: MaterialOutputsNode | undefined

/** Only mirror smooth metal on screen; matte leaf still reflects its studio. One node for every material, so they keep sharing their builds. */
export function burnishedReflectionOutputs() {
  burnishedOutputs ??= new MaterialOutputsNode({metalrough: vec2(roughnessProperty.lessThanEqual(0.25).select(metalnessProperty, 0), roughnessProperty)})
  return burnishedOutputs
}

/**
 * Water gilding as a finish of the gallery’s shared metal: gold leaf burnished bright on the ridges and left matte on the flats, toned unevenly, darkened by dust and old size in the hollows, with fine speckle and, unless told otherwise, a crackle of tiny pits.
 */
export function giltFinish({crackle = true, environmentIntensity = 1, grime = 0.5, leafColor = waterGold, roughness = {
  burnished: 0.12,
  matte: 0.3,
}}: GiltLook = {}): MetalFinish {
  return {
    title: 'Water gilding',
    color: leafColor,
    roughness: roughness.matte,
    polish: roughness.matte - roughness.burnished,
    reflections: environmentIntensity,
    wear: {
      amount: 0.4,
      color: leafColor.map(channel => channel * 0.86) as unknown as readonly [number, number, number],
      roughness: 0.03,
      scale: 4.3,
    },
    grain: {
      depth: 0.00002,
      frequency: [310, 310, 310],
      roughness: 0,
    },
    hammer: crackle ? {
      depth: 0.00003,
      roughness: 0.08,
      scale: 160,
    } : undefined,
    grime: {
      amount: grime,
      color: leafColor.map((channel, index) => channel * dirt[index]) as unknown as readonly [number, number, number],
      metalness: 1,
      roughness: roughness.matte + 0.25,
    },
  }
}

/**
 * Water gilding kept whole, a metal of the gallery’s shared kind (see {@link giltFinish}), mirroring the frames’ dim studio.
 *
 * It reads the frame’s attributes, so it only suits frame geometry. A {@link GiltRelief} carves ornament into it as shading alone, its hollows taking the grime like the moulding’s own. Gilding without relief shares its pipeline with every frame metal.
 */
export default class GiltMaterial extends MetalMaterial {
  constructor({burnishedReflections = false, overlay, relief, ...look}: GiltOptions = {}) {
    const surface = readSurface()
    const seen = relief?.antialiased ? acrossPixel(relief.height) : undefined
    const carved = seen?.height ?? relief?.height(surface).toVar('giltRelief')
    // The carving’s own hollows count like the moulding’s, its crests like its ridges.
    const cavity = relief && carved ? clamp(surface.cavity.add(float(0.5).sub(carved.div(relief.depth)).mul(1.4)), -1, 1) : undefined
    super(giltFinish(look), {
      environment: frameStudio,
      graph: cavity ? createFrameMetalGraph(cavity) : frameMetalGraph(),
    })
    const {graph} = this
    const painted = overlay?.(surface)
    if (painted) {
      const {mask} = painted
      this.colorNode = mix(graph.reflectance, painted.color, mask)
      this.metalnessNode = graph.metalness.mul(mask.oneMinus())
      this.roughnessNode = mix(graph.roughness, float(painted.roughness ?? 0.55), mask)
      if (painted.ior !== undefined) {
        this.iorNode = mix(float(this.ior), float(painted.ior), mask)
      }
    }
    if (seen) {
      this.normalNode = riseNormal(seen.rise, heightNormal(graph.relief.add(painted?.height ?? 0)))
      this.roughnessNode = scattered(this.roughnessNode as Float, seen.spread)
    } else if (carved || painted?.height) {
      this.normalNode = heightNormal(graph.relief.add(carved ?? 0).add(painted?.height ?? 0))
    }
    if (burnishedReflections) {
      this.mrtNode = burnishedReflectionOutputs()
    }
  }
}
