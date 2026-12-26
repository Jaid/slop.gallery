import type {Grains} from '#src/portal_rings/base/Grains.ts'
import type {RingInputs} from '#src/portal_rings/index.ts'
import type {Node} from 'three/webgpu'

import {cameraProjectionMatrix, cameraViewMatrix, cameraWorldMatrix, float, hash, instanceIndex, max, mix, modelWorldMatrix, positionGeometry, screenSize, select, smoothstep, uv, varying, vec2, vec4} from 'three/tsl'
import {CustomBlending, DoubleSide, Mesh, MeshBasicNodeMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ZeroFactor} from 'three/webgpu'

import {bell} from '#src/portal_rings/lib/ringNodes.ts'

import TransparentSpriteOutputsNode from '../../rendering/TransparentSpriteOutputsNode.ts'
import {drawOrder} from './drawOrder.ts'

/** how many a swarm draws while its ring doesn’t show, as few as keep three from building it anew once it does */
const idle = 2
/** the least a grain reaches on the screen, in pixels, below which it would flicker */
const finest = 1.5

/** One swarm of a portal ring’s grains, a draw of its own right before the glow, so what the ring covers hides them too, or after it for those that lie `over` it. */
export default class RingGrains extends Mesh<PlaneGeometry, MeshBasicNodeMaterial> {
  private readonly swarm: number

  /**
   * @param shown whether the latest shockwave is one the ring draws
   * @param disc the radius of the portal’s disc in meters
   * @param circle the radius in meters of the circle the ring is drawn in
   */
  constructor(name: string, {count, draw, over, sprite}: Grains, inputs: Omit<RingInputs, 'angle' | 'rho'>, {circle, disc, shown}: {
    circle: Node<'float'>
    disc: Node<'float'>
    shown: Node<'bool'>
  }) {
    const material = new MeshBasicNodeMaterial({
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      depthWrite: false,
      fog: false,
      forceSinglePass: true,
      side: DoubleSide,
      toneMapped: false,
      transparent: true,
    })
    super(new PlaneGeometry(2, 2), material)
    this.name = name
    material.name = name
    this.swarm = count
    this.count = idle
    this.frustumCulled = false
    this.renderOrder = over ? drawOrder.over : 1
    const roll = (salt: number) => hash(instanceIndex.add(salt * 65_537))
    const {at, light, look, size, solid, streak} = draw({
      ...inputs,
      index: instanceIndex,
      roll,
      share: float(instanceIndex).add(roll(0)).div(count),
    })
    const [right, upward, toward] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([x, y, z]) => cameraWorldMatrix.mul(vec4(x, y, z, 0)).xyz)
    const placed = (point: Node<'vec3'>) => right.mul(point.x).add(upward.mul(point.y)).add(toward.mul(point.z)).mul(circle)
    const seen = (point: Node<'vec3'>) => cameraViewMatrix.mul(modelWorldMatrix.mul(vec4(point, 1))).xyz
    const head = placed(at).toVar('grainHead')
    const view = seen(head).toVar('grainView')
    const pixels = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y).mul(0.5).div(view.z.negate().max(0.05))
    const wanted = circle.mul(size).max(1e-6)
    const reach = max(wanted, float(finest).div(pixels)).toVar('grainReach')
    const faded = wanted.div(reach).min(1)
    // The disc hides what is behind the portal.
    const hidden = smoothstep(-0.01, -0.06, at.z).mul(smoothstep(1.02, 0.94, at.xy.length().mul(circle).div(disc.max(1e-4))))
    const {x: across, y: up} = positionGeometry
    const corner = uv().mul(2).sub(1)
    let place: Node<'vec3'> = head.add(right.mul(across).add(upward.mul(up)).mul(reach))
    let spot: Node<'float'> | Node<'vec3'> = bell(corner.length(), 0.42).mul(smoothstep(1, 0.75, corner.length()))
    let dim: Node<'float'> = faded.mul(faded)
    if (streak) {
      const tail = head.add(placed(streak)).toVar('grainTail')
      const last = seen(tail)
      const way = last.xy.div(last.z.negate().max(0.05)).sub(view.xy.div(view.z.negate().max(0.05)))
      const far = way.length()
      const heading = select(far.greaterThan(1e-6), way.div(far.max(1e-6)), vec2(1, 0))
      const long = varying(tail.sub(head).length().div(reach))
      const along = right.mul(heading.x).add(upward.mul(heading.y))
      const beside = right.mul(heading.y.negate()).add(upward.mul(heading.x))
      place = mix(head, tail, across.mul(0.5).add(0.5)).add(along.mul(across).add(beside.mul(up)).mul(reach))
      // From its head, in reaches: past 0 along the streak, which thins out toward its tail.
      const passed = uv().x.mul(long.add(2)).sub(1)
      const share = passed.div(long.max(1e-3)).clamp(0, 1).mul(smoothstep(0, 0.5, long))
      const off = vec2(max(passed.negate(), passed.sub(long)).max(0), corner.y.div(share.mul(-0.55).add(1))).length()
      spot = bell(off, 0.42).mul(smoothstep(1, 0.75, off)).mul(share.oneMinus().pow(1.4))
      dim = faded
    }
    let cover: Node<'float'> | undefined
    if (sprite) {
      const drawn = sprite(corner, varying(look ?? vec4(0)))
      spot = drawn.light
      cover = drawn.cover
    } else if (solid !== undefined) {
      cover = spot
    }
    const visible = dim.mul(hidden.oneMinus())
    material.positionNode = select(shown, place, head.mul(0))
    material.colorNode = varying(light.mul(visible)).mul(spot)
    material.opacityNode = cover ? cover.mul(varying(visible.mul(solid ?? 1))).clamp(0, 1) : float(0)
    // Light has no surface: the normal and motion of what is behind stay.
    material.mrtNode = new TransparentSpriteOutputsNode
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }

  /** Draws all of them while the ring shows. */
  show(shown: boolean) {
    this.count = shown ? this.swarm : idle
  }
}
