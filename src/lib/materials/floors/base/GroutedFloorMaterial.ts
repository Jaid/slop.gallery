import type {Node} from 'three/webgpu'

import {color, mix, normalWorldGeometry} from 'three/tsl'

import {heightNormal} from '../../filters.ts'
import PlanarMirrorMaterial from '../../PlanarMirrorMaterial.ts'

/** A floor’s continuous surface, with its joint coverage and relief in meters. */
type FloorSurface = {
  color: Node<'vec3'>
  height: Float
  joint: Float
  roughness: Float
}

type Float = Node<'float'>

/** A procedural floor with a matte joint and an optional share of the common planar reflection. */
export default abstract class GroutedFloorMaterial extends PlanarMirrorMaterial {
  constructor(surface: FloorSurface, {body, grazingStrength, loss, name, reflections, roughness, strength}: {
    body: number
    grazingStrength: number
    loss: number
    name: string
    reflections: boolean
    roughness: number
    strength: number
  }) {
    const top = normalWorldGeometry.y.step(0.5)
    super(null, {
      color: 0xFF_FF_FF,
      roughness,
      reflection: reflections ? {
        grazingStrength,
        loss,
        mask: surface.joint.oneMinus().mul(top),
        strength,
      } : undefined,
    })
    this.name = name
    this.colorNode = mix(color(body), surface.color, top)
    this.roughnessNode = surface.roughness
    this.normalNode = heightNormal(surface.height.mul(top))
  }
}
