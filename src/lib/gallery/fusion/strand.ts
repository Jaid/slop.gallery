import type {Grip} from './grip.ts'
import type {Node} from 'three/webgpu'

import {cameraPosition, cross, exp, float, max, min, mix, mx_noise_float, sin, smoothstep, uniform, vec2, vec3, vec4} from 'three/tsl'
import {AdditiveBlending, Color, Matrix4, MeshBasicNodeMaterial, Vector2, Vector3, Vector4} from 'three/webgpu'

import TransparentSpriteOutputsNode from '../../rendering/TransparentSpriteOutputsNode.ts'

type Scalar = Node<'float'>
type Light = Node<'vec3'>

/** how far a knot’s glow reaches, in meters: the ribbon reaches as far beyond the knot and widens to it around the knot, so the glow fades out round inside it rather than ending at its edges */
export const lead = 0.22
/** how wide the ribbon is at a width of 1, in meters */
const breadth = 0.32
/** how far around its knot it keeps to what it grips, in meters, which covers the knot’s glow, so the faces it passes on its way there at a glance don’t cut it */
const gripReach = 0.36
/** how deep inside what it grips it fades in from, and over how many meters, so it never shows on a face it doesn’t enter through */
const fadeIn = {
  from: 0.003,
  over: 0.006,
}
/** how far beyond the face it enters through it fades in over, in meters */
const entering = 0.001
/** how close to the face it enters through the knot’s glow fades out from, in meters, so the face cuts no edge into it */
const glowFade = 0.04
/** a bell curve over `distance`, 1 at 0 and about 0.37 at `size` */
export const bell = (distance: Scalar, size: Scalar | number) => {
  const scaled = distance.div(size)
  return exp(scaled.mul(scaled).negate())
}

/** what every strand of a tether has, whole or torn */
export const strandUniforms = () => ({
  /** how the room bends what it holds on to, see `alongWith`: its twist, pull and reach, or 0 for glass, which draws after the room */
  bend: uniform(new Vector3),
  /** where the room’s ripple runs and how far it shifts the view */
  ripple: uniform(new Vector2),
  /** seconds, which drive its writhing */
  clock: uniform(0),
  /** the radius of the portal’s disc, in meters */
  disc: uniform(0),
  /** how brightly it glows; 0 hides it */
  energy: uniform(0),
  /** how far the beads and the threads have run along it into the portal, in radians of their pattern */
  flow: uniform(0),
  /** its color at the portal */
  rim: uniform(new Color),
  /** its color at the knot */
  swirl: uniform(new Color),
  /** how brightly the knot glows */
  knot: uniform(0),
  /** how thick it is, about 1 */
  width: uniform(1),
  /** the portal’s middle */
  to: uniform(new Vector3),
  /** the box of what it grips in its own space, see `GripVolume` */
  boxMin: uniform(new Vector3),
  boxMax: uniform(new Vector3),
  /** the sphere of what it grips in its own space: its middle and its radius */
  ball: uniform(new Vector4),
  /** the face of what it grips that it enters through, in its own space, as a plane facing the portal */
  entry: uniform(new Vector4),
  /** from the world into the space of what it grips */
  toGripped: uniform(new Matrix4),
  /** how many meters a unit of the space of what it grips is long, or 0 while it grips nothing */
  unit: uniform(0),
})
export type StrandUniforms = ReturnType<typeof strandUniforms>

/** The material of light that a strand and what comes off it are made of. */
export function strandMaterial(name: string) {
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    // It hides behind the work where that shows, see `unhidden`.
    depthTest: false,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  })
  material.name = name
  material.blending = AdditiveBlending
  material.mrtNode = new TransparentSpriteOutputsNode
  return material
}

/** How wide the ribbon is `along` meters from the knot toward the portal: as wide as the knot’s glow around the knot. */
export const breadthAt = (along: Scalar, width: Scalar) => width.mul(breadth).max(smoothstep(lead + 0.1, 0, along).mul(lead * 2))

/** Across the strand at `point`, running along `direction`, so that its front faces the camera, and the way out of that. */
export function facing(point: Light, direction: Light) {
  const side = cross(cameraPosition.sub(point), direction).normalize()
  return {
    side,
    bend: cross(side, direction).normalize(),
  }
}

/** How far the strand writhes off its course at the `share` of its length, by up to `reach` meters, pinned at both ends. */
export function writhing({bend, side}: ReturnType<typeof facing>, share: Scalar, clock: Scalar, offset: Scalar, reach: Scalar) {
  return side.mul(mx_noise_float(vec3(share.mul(3.2), clock.mul(2.3), offset)))
    .add(bend.mul(mx_noise_float(vec3(share.mul(3.2), clock.mul(2.1), offset.add(7.1)))))
    .mul(sin(share.mul(Math.PI)).mul(reach))
}

/**
 * The light of a strand `along` meters from its near end, a knot, and `across` meters off its middle: beads run along it into the portal and two threads twist around its core as they go, `spread` times as far apart as usual, with a white-hot knot at the near end.
 * `tone` is how far from the knot toward the portal it lies as far as its color goes, 0 to 1, and `gone` how many meters are missing before its near end, which keeps the beads in place.
 */
export function strandLight({flow, knot, rim, swirl, width}: Pick<StrandUniforms, 'flow' | 'knot' | 'rim' | 'swirl' | 'width'>, {across, along, gone = float(0), spread = float(1), tone}: {
  across: Scalar
  along: Scalar
  gone?: Scalar
  spread?: Scalar
  tone: Scalar
}) {
  const place = along.add(gone)
  const beads = sin(place.mul(9).sub(flow)).mul(0.5).add(0.5).pow(6)
  const twist = sin(place.mul(22).sub(flow.mul(1.4))).mul(width).mul(spread).mul(0.032)
  const threads = bell(across.sub(twist), width.mul(0.006)).add(bell(across.add(twist), width.mul(0.006)))
  const strand = bell(across, width.mul(0.014)).mul(1.1).add(bell(across, width.mul(0.045)).mul(0.4))
  const body = mix(swirl, rim, tone).mul(strand.mul(beads.mul(1.6).add(0.5)).add(threads.mul(beads.add(0.6)).mul(1.2))).mul(smoothstep(0, 0.06, along)).mul(1.7)
  const fromKnot = vec2(along, across).length()
  const glow = mix(swirl, vec3(1), 0.55).mul(bell(fromKnot, 0.028).mul(2.2).add(bell(fromKnot, 0.085).mul(0.6))).mul(smoothstep(lead, lead * 0.7, fromKnot)).mul(knot).mul(2.5)
  return {
    body,
    glow,
  }
}

/** Around its knot at `from`, a strand only shows inside what it grips and in front of the face it enters through, never through another, and wherever it is `free` of it. `glow` is how much shows of the knot’s glow. */
export function gripped({ball, boxMax, boxMin, entry, toGripped, unit}: StrandUniforms, at: Light, from: Light, free: Scalar = float(0)) {
  const point = toGripped.mul(vec4(at, 1)).xyz
  const fromMin = point.sub(boxMin)
  const toMax = boxMax.sub(point)
  // in meters, negative outside
  const inside = min(min(min(fromMin.x, fromMin.y), min(fromMin.z, toMax.x)), min(min(toMax.y, toMax.z), ball.w.sub(point.distance(ball.xyz)))).mul(unit)
  const beforeEntry = point.dot(entry.xyz).add(entry.w).mul(unit)
  const shown = max(max(smoothstep(fadeIn.from, fadeIn.from + fadeIn.over, inside), smoothstep(0, entering, beforeEntry)), free)
  const gripping = smoothstep(gripReach, gripReach * 0.8, at.distance(from)).mul(unit.sign())
  return {
    glow: float(1).sub(float(1).sub(smoothstep(0, glowFade, beforeEntry.abs())).mul(gripping)),
    kept: float(1).sub(float(1).sub(shown).mul(gripping)),
  }
}

/** Keeps a strand to what it grips around its knot, see {@link Grip}, or lets it show everywhere while it grips nothing. */
export function keepTo({ball, boxMax, boxMin, entry, toGripped, unit}: StrandUniforms, grip: Grip | undefined) {
  if (!grip) {
    unit.value = 0
    return
  }
  const {box, sphere} = grip.volume
  unit.value = grip.unit
  toGripped.value.copy(grip.toLocal)
  boxMin.value.copy(box.min)
  boxMax.value.copy(box.max)
  // A sphere far larger than the box bounds nothing.
  ball.value.set(sphere?.center.x ?? 0, sphere?.center.y ?? 0, sphere?.center.z ?? 0, sphere?.radius ?? 1e6)
  entry.value.set(grip.entry.normal.x, grip.entry.normal.y, grip.entry.normal.z, grip.entry.constant)
}

/** Has a strand follow how the room bends now, if what it holds does: `warp` is that of the room, nothing where it doesn’t. */
export function follow({bend, ripple}: Pick<StrandUniforms, 'bend' | 'ripple'>, warp: Record<'front' | 'pull' | 'reach' | 'ripple' | 'twist', {value: number}> | undefined) {
  if (!warp) {
    bend.value.setScalar(0)
    ripple.value.set(0, 0)
    return
  }
  bend.value.set(warp.twist.value, warp.pull.value, warp.reach.value)
  ripple.value.set(warp.front.value, warp.ripple.value)
}
