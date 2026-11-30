import type {PlanarReflection} from '#src/lib/materials/PlanarMirrorMaterial.ts'
import type {Node} from 'three/webgpu'

import {positionWorld, vec2} from 'three/tsl'

import {heightNormal, insideBy} from '#src/lib/materials/filters.ts'
import PlanarMirrorMaterial from '#src/lib/materials/PlanarMirrorMaterial.ts'

type Float = Node<'float'>

/** The floor’s continuous x/z coordinates (meters) and a conservative pixel width in the same space. */
export function floorCoordinates(center: readonly [number, number]) {
  const point = positionWorld.xz.sub(vec2(...center)).toVar('floorPoint')
  const pixel = point.fwidth().toVar('floorPixel')
  return {
    point,
    footprint: pixel.x.max(pixel.y),
  }
}

/** Box-filter a joint of known width. Use the pixel footprint rather than differentiating the folded distance at the seam. */
export function jointBand(distance: Float, halfWidth: number, footprint: Float) {
  return insideBy(distance.sub(halfWidth), footprint).sub(insideBy(distance.add(halfWidth), footprint))
}

/** A flat Studio floor with procedural relief in meters and an optional planar finish. The slab edge is a separate mesh. */
export default abstract class StudioFloorMaterial extends PlanarMirrorMaterial {
  constructor(name: string, surface: {
    albedo: Node<'vec3'>
    height: Float
    metalness?: Float
    reflection?: PlanarReflection
    roughness: Float
  }) {
    super(null, {
      color: 0xFF_FF_FF,
      envMapIntensity: surface.reflection ? 1 : 0.25,
      reflection: surface.reflection,
      roughness: 0.5,
    })
    this.name = name
    this.colorNode = surface.albedo
    this.normalNode = heightNormal(surface.height)
    this.roughnessNode = surface.roughness
    this.metalnessNode = surface.metalness ?? null
  }
}
