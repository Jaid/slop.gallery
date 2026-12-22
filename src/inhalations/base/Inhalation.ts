import type {PortalFrame} from '#src/lib/gallery/fusion/portalFrame.ts'
import type {FusionTiming} from '#src/lib/gallery/fusion/timing.ts'
import type {InhalationId} from '../choice.ts'
import type {Node} from 'three/webgpu'

import {clamp, fade} from 'math'
import hsl from 'okhsl'
import {attribute, cameraWorldMatrix, cross, mix, positionGeometry, uniform, vec3, vec4} from 'three/tsl'
import {AdditiveBlending, Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3} from 'three/webgpu'

import {unpackOkhsl} from '#src/lib/color.ts'
import {inhalationProgress} from '#src/lib/gallery/fusion/intro.ts'
import TransparentSpriteOutputsNode from '#src/lib/rendering/TransparentSpriteOutputsNode.ts'

/** a length in meters in a node graph: a number, or a node that tells it */
type Size = Node<'float'> | number

/** Fixed rolls for one particle or strand. Nothing advances a random stream as the portal draws. */
export const roll = (index: number, salt: number) => {
  const hash = Math.sin(index * 17.153 + salt * 103.7) * 43_758.5453
  return hash - Math.floor(hash)
}

/** One draw at the ember, between the room’s warp and the disc. Draws unlit for warmup before the portal knows its position or palette. */
export default abstract class Inhalation extends InstancedMesh<PlaneGeometry, MeshBasicNodeMaterial> {
  /** 0 at the burst, 1 when the first ingredient takes the stage */
  readonly age = uniform(0)
  readonly gain = uniform(0)
  protected readonly normal = uniform(new Vector3(0, 0, 1))
  readonly radius = uniform(0)
  protected readonly right = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz
  readonly rim = uniform(new Color)
  protected readonly tangent = uniform(new Vector3(1, 0, 0))
  readonly tint = uniform(new Color)
  protected readonly upward = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz
  private readonly inks: Array<{
    color: Color
    lightness: number
    luminance: number
    saturation: number
  }> = []

  protected constructor(readonly design: InhalationId, count: number, steps = 1) {
    const material = new MeshBasicNodeMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
      forceSinglePass: true,
      side: DoubleSide,
      toneMapped: false,
      transparent: true,
    })
    material.mrtNode = new TransparentSpriteOutputsNode
    super(new PlaneGeometry(1, 1, steps), material, count)
    this.name = `fusion-portal-inhale-${design}`
    material.name = this.name
    material.opacityNode = this.gain
    // Warm the pipeline without shading the full field of particles behind the loading screen.
    this.scale.setScalar(0)
    this.renderOrder = -0.5
    this.frustumCulled = false
  }

  /** A point in the wall’s frame, from the portal’s middle: `x` along the wall to the right, `y` up and `z` out into the room, in meters. */
  protected at(x: Size, y: Size, z: Size) {
    return this.tangent.mul(x).add(vec3(0, y, 0)).add(this.normal.mul(z))
  }

  override dispose() {
    this.geometry.dispose()
    this.material.dispose()
    super.dispose()
  }

  /** A shade of the fusion’s hue with a fixed linear light output, even above white. */
  protected ink(saturation: number, lightness: number, luminance: number) {
    const color = new Color
    this.inks.push({
      color,
      saturation,
      lightness,
      luminance,
    })
    return uniform(color)
  }

  /** Once at handoff, from the fusion’s packed sRGB color rather than the lightened swirl. */
  paint(source: number) {
    const [hue] = unpackOkhsl(source)
    this.tint.value.setHex(hsl.integer(hue, 97, 68))
    this.rim.value.setHex(hsl.integer(hue, 70, 90))
    for (const {color, saturation, lightness, luminance} of this.inks) {
      color.setHex(hsl.integer(hue, saturation, lightness))
      const current = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b
      color.multiplyScalar(luminance / current)
    }
  }

  /** The prepared mesh moves to its wall without rebuilding its shader or geometry. */
  place(frame: PortalFrame) {
    this.scale.setScalar(1)
    this.normal.value.fromArray(frame.normal)
    this.tangent.value.fromArray(frame.tangent)
  }

  protected seeds(name: string, values: (index: number) => readonly [number, number, number, number]) {
    const data = new Float32Array(this.count * 4)
    for (let index = 0; index < this.count; index++) {
      data.set(values(index), index * 4)
    }
    this.geometry.setAttribute(name, new InstancedBufferAttribute(data, 4))
    return attribute<'vec4'>(name, 'vec4')
  }

  /** Lays the quad out from `from` to `to`, `width` meters across and turned to the eye round that line: `positionGeometry.x` runs from −0.5 at `from` to 0.5 at `to`. */
  protected segment(from: Node<'vec3'>, to: Node<'vec3'>, width: Size) {
    const side = cross(cross(this.right, this.upward), to.sub(from))
    const across = side.div(side.length().max(1e-5))
    return mix(from, to, positionGeometry.x.add(0.5)).add(across.mul(positionGeometry.y.mul(width)))
  }

  /** Lays the quad out facing the camera round `center`, `size` meters across. */
  protected sprite(center: Node<'vec3'>, size: Size) {
    return center.add(this.right.mul(positionGeometry.x).add(this.upward.mul(positionGeometry.y)).mul(size))
  }

  /** Advances by the fusion clock alone, so even a jump backward restores every particle. */
  update(elapsed: number, timing: FusionTiming, radius: number, strength = 1) {
    const age = inhalationProgress(elapsed, timing)
    this.visible = strength > 0 && age > 0 && age < 1
    if (this.visible) {
      this.age.value = age
      this.radius.value = radius
      this.gain.value = strength * fade(clamp(Math.min(age, 1 - age) / 0.06, 0, 1))
    }
  }
}
