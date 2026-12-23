import type {FrameSurface} from './frameAttributes.ts'
import type {MetalFinish} from 'metal-materials'
import type {Node} from 'three/webgpu'

import MetalMaterial from 'metal-materials'
import hsl from 'okhsl'

import {heightNormal, riseNormal} from '#src/lib/materials/filters.ts'

import {acrossPixel, scattered} from './carving.ts'
import {frameSurface as readSurface} from './frameAttributes.ts'
import frameMetalGraph, {createFrameMetalGraph} from './frameMetalGraph.ts'
import frameStudio from './frameStudio.ts'

/** what a metal looks like */
export type Metal = {
  /** the reflectance of the bright metal, as packed sRGB */
  bright: number
  /** the darker, duller metal in the hollows and patches, as packed sRGB */
  dull: number
  /** a corrosion in the hollows, like verdigris or rust, which is no metal at all */
  patina?: {
    amount: number
    color: number
  }
  roughness: number
  /** hammer dimples or casting grain, in meters of relief */
  texture?: number
}

type Float = Node<'float'>

export const bronze: Metal = {
  bright: hsl.integer(72, 54, 67),
  dull: hsl.integer(63, 51, 36),
  roughness: 0.34,
  patina: {
    amount: 0.6,
    color: hsl.integer(167, 55, 46),
  },
  texture: 0.00003,
}
export const brass: Metal = {
  bright: hsl.integer(84, 62, 75),
  dull: hsl.integer(79, 60, 47),
  roughness: 0.25,
}
export const blackIron: Metal = {
  bright: hsl.integer(68, 3, 24),
  dull: hsl.integer(68, 3, 10),
  roughness: 0.55,
  patina: {
    amount: 0.35,
    color: hsl.integer(47, 64, 26),
  },
  texture: 0.0003,
}
export const satinSteel: Metal = {
  bright: hsl.integer(248, 5, 76),
  dull: hsl.integer(248, 4, 59),
  roughness: 0.28,
}

export type FrameMetalOptions = {
  /** whether it samples the relief of its `finish` all across every pixel, see `acrossPixel`, so even one as fine as the pixels neither glitters nor blurs; its `height` must take no derivatives of its own then */
  antialiased?: boolean
  /** a pattern of its own over the metal, like an etching: how much of the bright metal shows, 0 to 1, and a relief */
  finish?: (surface: FrameSurface) => {
    brightness?: Float
    height?: Float
    hollow?: Float
    roughness?: Float
  }
  metal: Metal
}

/** A metal of frames as a finish of the gallery’s shared metal: rubbed bright on its ridges and in patches, dull in its hollows, where any patina gathers instead. */
export function frameMetalFinish({bright, dull, patina, roughness, texture}: Metal): MetalFinish {
  return {
    title: 'Frame metal',
    color: bright,
    roughness,
    polish: 0.06,
    reflections: 1,
    wear: {
      amount: 0.7,
      color: dull,
      roughness: 0.05,
      scale: 11,
    },
    grain: texture ? {
      depth: texture,
      frequency: texture > 0.0001 ? [140, 140, 140] : [600, 600, 600],
      roughness: 0,
    } : undefined,
    grime: patina ? {
      amount: patina.amount,
      color: patina.color,
      roughness: 0.8,
    } : {
      amount: 0.7,
      color: dull,
      metalness: 1,
      roughness: roughness + 0.15,
    },
  }
}

/**
 * Metal for frames, a metal of the gallery’s shared kind (see {@link frameMetalFinish}): wholly metallic, so a lamp’s color can’t flatten it into paint, rubbed bright on its ridges and dull in its hollows, where any patina gathers. It mirrors the frames’ dim studio.
 *
 * Without a pattern of its own, it shares its pipeline with every other frame metal and the gilding without relief.
 */
export default class FrameMetalMaterial extends MetalMaterial {
  constructor({antialiased = false, finish, metal}: FrameMetalOptions) {
    const surface = readSurface()
    const custom = finish?.(surface)
    super(frameMetalFinish(metal), {
      environment: frameStudio,
      graph: custom?.hollow ? createFrameMetalGraph(surface.cavity, custom.hollow) : frameMetalGraph(),
    })
    if (!custom) {
      return
    }
    const {graph} = this
    if (custom.brightness) {
      this.colorNode = graph.reflectance.mul(custom.brightness)
    }
    if (custom.roughness) {
      this.roughnessNode = graph.roughness.add(custom.roughness)
    }
    if (custom.height && antialiased) {
      const {rise, spread} = acrossPixel(point => finish!(point).height!)
      this.normalNode = riseNormal(rise, heightNormal(graph.relief))
      this.roughnessNode = scattered(this.roughnessNode as Float, spread)
    } else if (custom.height) {
      this.normalNode = heightNormal(graph.relief.add(custom.height))
    }
  }
}
