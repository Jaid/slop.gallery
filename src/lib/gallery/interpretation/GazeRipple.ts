import type {Node, Vector3Like} from 'three/webgpu'

import {exp, float, mix, uniform, uv} from 'three/tsl'
import {AdditiveBlending, Color, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector4} from 'three/webgpu'

import TransparentSpriteOutputsNode from '#src/lib/rendering/TransparentSpriteOutputsNode.ts'

import feel from './feel.ts'
import {lightOf} from './light.ts'

/** how far the rings run out from where the eye breaks the surface, in its radii */
const reach = 4.5
/** how far in front of the work’s image the rings lie, in meters: over the curator’s spot, which lies 3 mm in front of it */
const lift = 0.0045

/** how far two rings have run out and how strongly they show, and how brightly the surface flashes where the eye breaks it, see {@link GazeRipple.show} */
export type Rings = {
  /** how brightly the surface flashes where the eye breaks it */
  flash: number
  /** how far the second ring has run out, 0–1, as a share of how far it runs, and how strongly it shows, fading out on its way */
  inner: readonly [progress: number, strength: number]
  /** likewise the first, running out ahead of it */
  outer: readonly [progress: number, strength: number]
}

/**
 * Rings of light running out across a work’s image from where the curator’s eye breaks its surface, rising out of it or diving back in, as if the picture were water, fading as they go, in the gaze’s light. It lies flat on the image, in the work’s space, over the spot the eye lights.
 * It draws, nothing showing until told, so it compiles its pipeline along with the rest of the gaze’s visuals.
 */
export default class GazeRipple extends Mesh<PlaneGeometry, MeshBasicNodeMaterial> {
  readonly uniforms = {
    /** the light of the gaze, which the rings glow in */
    color: uniform(new Color(lightOf(feel.light).color)),
    flash: uniform(0),
    /** how far each ring has run out and how strongly it shows: the first’s in x and y, the second’s in z and w */
    rings: uniform(new Vector4),
  }

  constructor() {
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
    material.name = 'gaze-ripple'
    material.blending = AdditiveBlending
    // It lies over the work’s image, whose normal and motion stay as they are.
    material.mrtNode = new TransparentSpriteOutputsNode
    super(new PlaneGeometry(2, 2), material)
    this.name = 'gaze-ripple'
    const {color, flash, rings} = this.uniforms
    const away = uv().sub(0.5).mul(2).length().toVar('rippleAway')
    /** A ring `progress` of the way out, widening and fading as it goes, as strong as `strength`. */
    const ring = (progress: Node<'float'>, strength: Node<'float'>) => {
      const width = mix(float(0.035), float(0.09), progress)
      return exp(away.sub(progress).div(width).pow2().negate()).mul(progress.oneMinus().pow(1.5)).mul(strength)
    }
    const light = ring(rings.x, rings.y).add(ring(rings.z, rings.w)).add(exp(away.div(0.12).pow2().negate()).mul(flash))
    material.colorNode = color.mul(light).mul(1.6)
    // Over the spot, which it ripples.
    this.renderOrder = 2
    this.castShadow = false
    this.raycast = () => {}
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }

  /** Shows nothing. */
  hide() {
    this.uniforms.rings.value.set(0, 0, 0, 0)
    this.uniforms.flash.value = 0
  }

  /** Runs the rings out from `at` on the work’s image, for an eye `radius` meters, as told. */
  show(at: Vector3Like, radius: number, {flash, inner, outer}: Rings) {
    this.position.set(at.x, at.y, at.z + lift)
    this.scale.setScalar(radius * reach)
    this.uniforms.rings.value.set(outer[0], outer[1], inner[0], inner[1])
    this.uniforms.flash.value = flash
  }
}
