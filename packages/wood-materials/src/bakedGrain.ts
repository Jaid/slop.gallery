import type {BufferGeometry} from 'three/webgpu'

import {Float32BufferAttribute} from 'three/webgpu'

/** how many meters along a piece’s fibers and how many across them a point of it lies, by where it lies in the piece’s own frame */
export type GrainMapping = (x: number, y: number, z: number) => readonly [along: number, across: number]

/**
 * Bakes the grain of a piece of wood, as it lies in its own frame, into the vec3 attribute `woodGrain` (along, across, seed), which a `WoodMaterial` reads by default, returning the piece. Pieces baked before they are moved and merged into one mesh each keep a grain of their own.
 *
 * The `seed` is any number that tells the piece from the others, 0 by default.
 */
export function withWoodGrain<T extends BufferGeometry>(geometry: T, mapping: GrainMapping, seed = 0) {
  const position = geometry.getAttribute('position')
  const grain = new Float32Array(position.count * 3)
  for (let index = 0; index < position.count; index++) {
    const [along, across] = mapping(position.getX(index), position.getY(index), position.getZ(index))
    grain.set([along, across, seed], index * 3)
  }
  geometry.setAttribute('woodGrain', new Float32BufferAttribute(grain, 3))
  return geometry
}
