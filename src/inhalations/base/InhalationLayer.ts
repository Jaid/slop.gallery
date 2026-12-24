import type {PortalFrame} from '#src/lib/gallery/fusion/portalFrame.ts'
import type {FusionTiming} from '#src/lib/gallery/fusion/timing.ts'
import type {Node} from 'three/webgpu'

import {clamp, fade} from 'math'
import hsl from 'okhsl'
import {attribute, cameraWorldMatrix, cross, float, mix, positionGeometry, smoothstep, uniform, vec3, vec4} from 'three/tsl'
import {AdditiveBlending, Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3} from 'three/webgpu'

import {unpackOkhsl} from '#src/lib/color.ts'
import {chargePeak, chargePinch} from '#src/lib/gallery/fusion/charge.ts'
import {inhalationProgress} from '#src/lib/gallery/fusion/intro.ts'
import TransparentSpriteOutputsNode from '#src/lib/rendering/TransparentSpriteOutputsNode.ts'

/** a length in meters in a node graph: a number, or a node that tells it */
type Size = Node<'float'> | number

/** the numbers of every instance laid out so far, by layer: they never change, so only the first portal of a game has to work them out */
const laid = new Map<string, Float32Array>

/** One draw at the ember, between the room’s warp and the disc: an inhalation, or what it leaves behind. Draws unlit for warmup before the portal knows its position or palette. */
export default abstract class InhalationLayer extends InstancedMesh<PlaneGeometry, MeshBasicNodeMaterial> {
  /** 0 as the ember snaps open, 1 when the first ingredient takes the stage */
  readonly aftermath = uniform(0)
  /** 0 at the burst, 1 when the first ingredient takes the stage */
  readonly age = uniform(0)
  /** the {@link aftermath} slowing down, for whatever coasts on by itself */
  protected readonly coast = this.aftermath.oneMinus().pow2().oneMinus()
  readonly gain = uniform(0)
  protected readonly normal = uniform(new Vector3(0, 0, 1))
  readonly radius = uniform(0)
  protected readonly right = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz
  readonly rim = uniform(new Color)
  /** 0 at the burst, 1 as Vacuum pinches the ember the hardest */
  readonly story = uniform(0)
  /** 0 as the ember is pinched the hardest, 1 as it snaps open */
  readonly swell = uniform(0)
  protected readonly tangent = uniform(new Vector3(1, 0, 0))
  readonly tint = uniform(new Color)
  protected readonly upward = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz
  private readonly inks: Array<{
    color: Color
    lightness: number
    luminance: number
    saturation: number
  }> = []

  protected constructor(name: string, count: number, steps = 1) {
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
    this.name = name
    material.name = name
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

  /** How far something has fallen into the swelling ember, from 0 to 1 and ever faster. The `order` from 0 to 1 tells who goes first. */
  protected fallen(order: Node<'float'> = float(0)) {
    return this.swell.sub(order.mul(0.35)).div(0.6).saturate().pow2()
  }

  /** How far something left behind has vanished, from 0 to 1, a little before the first ingredient shows. The `order` from 0 to 1 tells who goes first, each taking the given share of the {@link aftermath}. */
  protected gone(order: Node<'float'>, share = 0.4) {
    const start = order.mul(0.94 - share)
    return smoothstep(start, start.add(share), this.aftermath)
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

  /** So many fixed numbers for every instance. The first layer of its name works them out, all later ones share them. */
  protected laidOut(name: string, size: number, prepare: () => (index: number) => ArrayLike<number>) {
    const key = `${this.name}:${name}`
    const known = laid.get(key)
    if (known) {
      return known
    }
    const values = prepare()
    const data = new Float32Array(this.count * size)
    for (let index = 0; index < this.count; index++) {
      data.set(values(index), index * size)
    }
    laid.set(key, data)
    return data
  }

  /** The {@link age} by the fusion’s clock, for one with a pace of its own under Vacuum of the given power. */
  protected pace(progress: number, _power: number) {
    return progress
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

  /** Lays the quad out along a piece of the curve, `width` meters across and turned to the eye. The curve runs from 0 to 1 over the quad and answers in the room’s axes, like `at` does. Quads that share an end join without a gap, as both look equally far `ahead` there to tell where the curve leads. */
  protected ribbon(curve: (along: Node<'float'>) => Node<'vec3'>, width: Size, ahead: number) {
    const along = positionGeometry.x.add(0.5)
    const point = curve(along)
    const side = cross(cross(this.right, this.upward), curve(along.add(ahead)).sub(point))
    return point.add(side.div(side.length().max(1e-6)).mul(positionGeometry.y.mul(width)))
  }

  /** Four fixed numbers for every instance. */
  protected seeds(name: string, values: (index: number) => readonly [number, number, number, number]) {
    this.geometry.setAttribute(name, new InstancedBufferAttribute(this.laidOut(name, 4, () => values), 4))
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
  update(elapsed: number, timing: FusionTiming, radius: number, strength = 1, power = 0) {
    const progress = inhalationProgress(elapsed, timing)
    const age = this.pace(progress, power)
    this.visible = strength > 0 && age > 0 && age < 1
    if (this.visible) {
      this.age.value = age
      this.story.value = clamp(progress / chargePinch, 0, 1)
      this.swell.value = clamp((progress - chargePinch) / (chargePeak - chargePinch), 0, 1)
      this.aftermath.value = clamp((progress - chargePeak) / (1 - chargePeak), 0, 1)
      this.radius.value = radius
      this.gain.value = strength * fade(clamp(Math.min(age, 1 - age) / 0.06, 0, 1))
    }
  }
}
