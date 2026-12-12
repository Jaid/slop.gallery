import type {FrameSurface} from './frameAttributes.ts'
import type {Node} from 'three/webgpu'
import type {WoodFinish, WoodGraph} from 'wood-materials'

import {select} from 'three/tsl'
import WoodMaterial, {createWoodGraph} from 'wood-materials'

import {frameSurface} from './frameAttributes.ts'
import frameStudio from './frameStudio.ts'

/** a finish of the shared wood, its grime 0.4, its reflections 0.7 and its roughness 0.5 by default, with what the frame’s graph adds to it */
export type FrameWoodOptions = Omit<WoodFinish, 'roughness'> & {
  /** carving or turning cut into the wood, in meters of height over the surface */
  carving?: (surface: FrameSurface) => Float
  roughness?: number
  /** how much light reaches the wood, 1 everywhere by default, less in gaps and shadows painted in, like between slats */
  shade?: (surface: FrameSurface) => Float
}

type Float = Node<'float'>

/**
 * The graph of wood on a frame, its grain running along every member and meeting itself in the miters, as joiners cut them, ornaments carrying their own grain along their x, with the hollows of the moulding darkened by grime and, optionally, carving and shade of its own.
 */
export function createFrameWoodGraph(surface: FrameSurface = frameSurface(), {carving, shade}: Pick<FrameWoodOptions, 'carving' | 'shade'> = {}) {
  const p = surface.position
  return createWoodGraph({
    along: surface.along,
    // Through the member’s section, from its sight edge outward and from its back forward.
    across: select(surface.isOrnament.greaterThan(0.5), surface.across, surface.reach.add(p.z.mul(0.6))),
    piece: surface.piece,
  }, {
    hollow: surface.cavity.smoothstep(0.1, 0.8),
    relief: carving?.(surface),
    shade: shade?.(surface),
  })
}
let shared: WoodGraph | undefined

/**
 * Wood for frames, a finish of the shared wood (see `wood-materials`) on {@link createFrameWoodGraph}, mirroring the frames’ dim studio. Rings, pores, the rays of quartersawn oak, burl and knots fade to their average before they could shimmer.
 *
 * It reads the frame’s attributes, so it only suits frame geometry. Wood without carving or shade of its own shares its pipeline with every other, whatever its timber and finish.
 */
export default class FrameWoodMaterial extends WoodMaterial {
  constructor({carving, grime = 0.4, reflections = 0.7, roughness = 0.5, shade, ...finish}: FrameWoodOptions) {
    const graph = carving || shade ? createFrameWoodGraph(frameSurface(), {
      carving,
      shade,
    }) : shared ??= createFrameWoodGraph()
    super({
      ...finish,
      grime,
      reflections,
      roughness,
    }, {
      environment: frameStudio,
      graph,
    })
  }
}
