import type {PortalFrame} from '../portalFrame.ts'
import type {FusionTiming} from '../timing.ts'
import type {TrailDesign} from './choice.ts'
import type {Writer} from './Trace.ts'
import type {Node} from 'three/webgpu'

import {mulberry32} from 'math/random'
import {attribute, cameraPosition, cameraViewMatrix, cameraWorldMatrix, cross, exp, float, positionGeometry, rotate, smoothstep, step, uniform, varying, vec4} from 'three/tsl'
import {AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, Vector3} from 'three/webgpu'

import TransparentSpriteOutputsNode from '../../../rendering/TransparentSpriteOutputsNode.ts'
import {unhidden} from '../ribbonDepth.ts'
import Trace, {impression} from './Trace.ts'

export type Scalar = Node<'float'>
type Print = ReturnType<Trace['at']> & {
  dice: [number, number, number, number]
}
type Light = Node<'vec3'>
type Age = ReturnType<Ink['age']>
type Strip = Age & {
  /** Across the strip in meters. */
  y: Scalar
}
type Stamp = Age & {
  axis: Light
  center: Light
  dice: Node<'vec4'>
  /** Across the camera-facing quad, from −1 to 1. */
  p: Node<'vec2'>
}

export const bell = (distance: Scalar, radius: Scalar | number) => exp(distance.div(radius).pow2().negate())
const face = (point: Node<'vec2'>) => cameraWorldMatrix.mul(vec4(point, 0, 0)).xyz
/**
 * Where the camera saw the point as it was laid down. Invert warpSource at that instant. Otherwise the room’s own moving lens still reels the entire wake in at release, even with perfectly stationary world-space geometry.
 * The lens only changes the projected position. Retain the depth of the mark; reproject for whatever camera draws it, including a mirror or a viewer moving around the paused scene.
 */
function asLaid(point: Light, center: Light, warp: Light) {
  const view = cameraViewMatrix.mul(vec4(point, 1))
  const portal = cameraViewMatrix.mul(vec4(center, 1))
  const scale = view.z.negate().max(0.001).div(portal.z.negate().max(0.001))
  const from = view.xy.sub(portal.xy.mul(scale))
  const radius = from.length().div(scale.mul(warp.z.max(0.001))).min(1)
  // r · (1 + pull · (1 − r)²) = radius. Two Newton steps suffice throughout the whirl (pull ≤ 0.3).
  let r = radius
  for (let i = 0; i < 2; i++) {
    const grip = warp.y.mul(r.oneMinus())
    const error = r.mul(grip.mul(r.oneMinus()).add(1)).sub(radius)
    r = r.sub(error.div(grip.mul(r.mul(3).oneMinus()).add(1)))
  }
  const amount = r.oneMinus().pow2()
  const seen = rotate(from, amount.mul(warp.x).negate()) as unknown as Node<'vec2'>
  const shift = seen.div(amount.mul(warp.y).add(1)).sub(from)
  return point.add(face(shift.mul(smoothstep(0.01, 0.08, view.z.max(portal.z).negate()))))
}
/** Widen a subpixel thread to the pixel footprint without making it brighter. */
export const line = (distance: Scalar, radius: Scalar | number) => {
  const aa = distance.fwidth().mul(0.42)
  const width = aa.pow2().add(typeof radius === 'number' ? radius ** 2 : radius.pow2()).sqrt()
  return bell(distance, width).mul(radius).div(width)
}

function stripGeometry(trace?: Trace) {
  const marks = trace?.marks ?? [0, 1].map(x => ({
    point: new Vector3(x, 0, 0),
    meters: x,
    at: 0,
    warp: new Vector3,
  }))
  const positions = []
  const strokes = []
  const tangents = []
  const curvatures = []
  const lenses = []
  const indices = []
  const before = new Vector3
  const after = new Vector3
  const tangent = new Vector3
  const bend = new Vector3
  for (const [i, mark] of marks.entries()) {
    const {point, meters, at} = mark
    const a = marks[Math.max(0, i - 1)]
    const b = marks[Math.min(marks.length - 1, i + 1)]
    before.subVectors(point, a.point).normalize()
    after.subVectors(b.point, point).normalize()
    tangent.addVectors(before, after).normalize()
    bend.subVectors(after, before).multiplyScalar(2 / Math.max(b.meters - a.meters, 1e-5))
    for (const side of [-1, 1]) {
      positions.push(point.x, point.y, point.z)
      strokes.push(meters, at, side)
      tangents.push(tangent.x, tangent.y, tangent.z)
      curvatures.push(bend.x, bend.y, bend.z)
      lenses.push(mark.warp.x, mark.warp.y, mark.warp.z)
    }
    const j = i * 2
    if (j) {
      indices.push(j - 2, j, j - 1, j - 1, j, j + 1)
    }
  }
  const geometry = new BufferGeometry
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('stroke', new Float32BufferAttribute(strokes, 3))
  geometry.setAttribute('heading', new Float32BufferAttribute(tangents, 3))
  geometry.setAttribute('bend', new Float32BufferAttribute(curvatures, 3))
  geometry.setAttribute('atBend', new Float32BufferAttribute(lenses, 3))
  geometry.setIndex(indices)
  return geometry
}

/** Static marks. One strip and/or one instanced draw per ingredient, driven solely by how far the pen got and how long since it lifted. */
export default class Ink extends Group {
  /** seconds into the fusion, for marks that keep moving on their own while they show, like twinkling stars, following the playhead in either direction */
  readonly clock = uniform(0)
  readonly dry = uniform(0)
  readonly energy = uniform(0)
  readonly offset
  private readonly center = uniform(new Vector3)
  private readonly head = uniform(0)
  private readonly meshes: Array<{
    geometry: (trace?: Trace) => BufferGeometry
    mesh: Mesh<BufferGeometry, MeshBasicNodeMaterial>
  }> = []
  private readonly now = uniform(0)
  private readonly seed: number
  private trace?: Trace

  constructor(readonly design: TrailDesign, index: number) {
    super()
    this.name = `fusion-trail-${design}`
    this.offset = uniform(index * 9.4)
    this.seed = 3727 + index * 2027
  }

  dispose() {
    this.removeFromParent()
    for (const {mesh} of this.meshes) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }

  /** Stamps are prepositioned, including their randomness. Even a grain left on the previous lap keeps its identity. */
  stamps(density: number, place: (mark: Print, up: Vector3) => void, draw: (stamp: Stamp) => {
    color: Light
    shift: Light
  }) {
    const geometryOf = (trace?: Trace) => {
      const state = mulberry32.create(this.seed)
      const random = () => mulberry32.sample(state)
      const total = trace ? Math.ceil(density * trace.length) : 1
      const centers = new Float32Array(total * 4)
      const axes = new Float32Array(total * 4)
      const seeds = new Float32Array(total * 4)
      const bends = new Float32Array(total * 3)
      for (let index = 0; trace && index < total; index++) {
        const mark: Print = {
          ...trace.at((index + 0.1 + 0.8 * random()) / total * trace.length),
          dice: [random(), random(), random(), random()],
        }
        place(mark, trace.up)
        const {point, direction, meters, at} = mark
        centers.set([point.x, point.y, point.z, meters], index * 4)
        axes.set([direction.x, direction.y, direction.z, at], index * 4)
        seeds.set(mark.dice, index * 4)
        mark.warp.toArray(bends, index * 3)
      }
      const geometry = new InstancedBufferGeometry
      geometry.setIndex([0, 1, 2, 0, 2, 3])
      geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
      geometry.setAttribute('printCenter', new InstancedBufferAttribute(centers, 4))
      geometry.setAttribute('printAxis', new InstancedBufferAttribute(axes, 4))
      geometry.setAttribute('printSeed', new InstancedBufferAttribute(seeds, 4))
      geometry.setAttribute('atBend', new InstancedBufferAttribute(bends, 3))
      geometry.instanceCount = total
      return geometry
    }
    const center = attribute<'vec4'>('printCenter', 'vec4')
    const axis = attribute<'vec4'>('printAxis', 'vec4')
    const age = this.age(center.w, axis.w)
    const {shift, color} = draw({
      ...age,
      center: center.xyz,
      axis: axis.xyz,
      dice: attribute<'vec4'>('printSeed', 'vec4'),
      p: positionGeometry.xy,
    })
    // Disappear before rasterization, not by discarding transparent fragments from thousands of quads.
    const lit = step(1e-6, age.live)
    const offset = shift.mul(lit)
    const bend = attribute<'vec3'>('atBend', 'vec3')
    const position = asLaid(center.xyz.add(offset), this.center, bend)
    this.layer(geometryOf, position, color.mul(varying(age.live)))
  }

  /** Turn the ribbon to the eye but limit its width at tight bends by its measured curvature in projection. */
  strip(radius: number, draw: (strip: Strip) => Light) {
    const stroke = attribute<'vec3'>('stroke', 'vec3')
    const view = cameraPosition.sub(positionGeometry).normalize()
    const projected = cross(view, attribute<'vec3'>('heading', 'vec3'))
    const speed = projected.length().max(1e-5)
    const side = projected.div(speed)
    const swing = cross(view, attribute<'vec3'>('bend', 'vec3')).dot(cross(side, view)).abs()
    const limit = speed.pow2().mul(0.8).div(swing.max(1e-5)).max(1e-5)
    const span = float(radius).div(float(radius).div(limit).pow(4).add(1).pow(0.25))
    const width = stroke.z.mul(span)
    const position = positionGeometry.add(side.mul(width))
    const age = this.age(varying(stroke.x), varying(stroke.y))
    const y = varying(width).div(varying(span)).mul(radius)
    const color = draw({
      ...age,
      y,
    }).mul(age.live).mul(smoothstep(radius * 0.84, radius, y.abs()).oneMinus())
    this.layer(stripGeometry, asLaid(position, this.center, attribute<'vec3'>('atBend', 'vec3')), color)
  }

  /** Warm the materials on one unlit quad each. Only the seized ingredient knows the geometry of the actual stroke. */
  update(writer: Writer | undefined, frame: PortalFrame, timing: FusionTiming, elapsed: number, canceledAt?: number) {
    const state = writer && impression(writer.orbit.index, elapsed, timing, canceledAt)
    this.visible = !!state
    this.energy.value = state?.energy ?? 0
    if (!writer || !state) {
      return
    }
    if (!this.trace) {
      this.trace = new Trace(frame, timing, writer)
      this.center.value.copy(this.trace.center)
      for (const {mesh, geometry} of this.meshes) {
        mesh.geometry.dispose()
        mesh.geometry = geometry(this.trace)
      }
    }
    this.head.value = this.trace.written(state.writing)
    this.now.value = state.writing
    this.dry.value = state.dry
    this.clock.value = elapsed
  }

  /** As the hand speeds up, draw a longer stroke but don’t let it wind over itself. At release both clocks stop, leaving only `dry` to eat through the marks. */
  private age(meters: Scalar, born: Scalar) {
    const behind = this.head.sub(meters)
    const age = behind.mul(0.17).add(this.now.sub(born).mul(1.55)).saturate()
    const live = smoothstep(0, 0.125, behind).mul(smoothstep(0, 0.09, meters)).mul(smoothstep(0.32, 1, age).oneMinus())
    return {
      meters,
      age,
      live,
    }
  }

  private layer(geometry: (trace?: Trace) => BufferGeometry, position: Light, color: Light) {
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      side: DoubleSide,
      forceSinglePass: true,
    })
    material.blending = AdditiveBlending
    material.name = `${this.name}-${this.meshes.length}`
    material.mrtNode = new TransparentSpriteOutputsNode
    material.positionNode = position
    material.colorNode = color.mul(this.energy).mul(unhidden)
    material.opacityNode = float(1)
    const mesh = new Mesh(geometry(), material)
    mesh.name = material.name
    mesh.frustumCulled = false
    // Already bent as the work and orb were when they wrote the marks, not by the room’s later pull or recoil.
    mesh.renderOrder = -0.5
    this.meshes.push({
      mesh,
      geometry,
    })
    this.add(mesh)
  }
}
