import type {Grip} from './grip.ts'
import type {PortalFrame} from './portalFrame.ts'
import type {Node} from 'three/webgpu'

import {cameraPosition, cross, exp, float, max, min, mix, mx_noise_float, positionGeometry, sin, smoothstep, uniform, uv, varying, vec2, vec3, vec4} from 'three/tsl'
import {AdditiveBlending, Color, Matrix4, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3, Vector4} from 'three/webgpu'

import TransparentSpriteOutputsNode from '../../rendering/TransparentSpriteOutputsNode.ts'
/** how far the knot’s glow reaches, in meters: the ribbon reaches as far beyond the knot and widens to it around the knot, so the glow fades out round inside it rather than ending at its edges */
import {unhidden} from './ribbonDepth.ts'

const axis = new Vector3
const arm = new Vector3
const lead = 0.22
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
const bell = (distance: Node<'float'>, size: Node<'float'> | number) => {
  const scaled = distance.div(size)
  return exp(scaled.mul(scaled).negate())
}

/**
 * A strand of light by which a fusion’s portal holds on to something orbiting it at the end of the intro: it lashes out from the portal, grips it with a glowing knot at its far end and pulls taut, while beads and a twisted pair of threads run along it into the portal, until the portal lets go and it whips back in.
 * A ribbon turned toward the camera along its length, laid out in world space by the vertex shader from `from`, the knot, to `to`, the portal, so the mesh stays at the scene’s origin. Around its knot, it shows only inside what it grips and in front of the face it enters through, see {@link Tether.grip}.
 */
export default class Tether extends Mesh<PlaneGeometry, MeshBasicNodeMaterial> {
  readonly bow = uniform(new Vector3)
  readonly uniforms = {
    /** seconds, which drive its writhing */
    clock: uniform(0),
    /** how brightly it glows; 0 hides it */
    energy: uniform(0),
    /** how far the beads and the threads have run along it into the portal, in radians of their pattern */
    flow: uniform(0),
    /** where it starts, at the knot */
    from: uniform(new Vector3),
    /** its color at the portal */
    rim: uniform(new Color),
    /** how much it writhes, 1 while slack and 0 once taut */
    slack: uniform(1),
    /** how brightly the knot glows */
    knot: uniform(0),
    /** its color at the knot */
    swirl: uniform(new Color),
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
    /** where it ends, at the portal’s middle */
    to: uniform(new Vector3),
    /** how thick it is, about 1 */
    width: uniform(1),
  }

  constructor(seed: number, glass = false) {
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
    material.blending = AdditiveBlending
    material.mrtNode = new TransparentSpriteOutputsNode
    super(new PlaneGeometry(1, 1, 48, 1), material)
    this.name = 'fusion-tether'
    const {ball, boxMax, boxMin, clock, energy, entry, flow, from, knot, rim, slack, swirl, toGripped, to, unit, width} = this.uniforms
    // A uniform rather than a constant, so every tether shares one pipeline.
    const offset = uniform(seed)
    const course = to.sub(from)
    const length = course.length().max(0.001)
    const direction = course.div(length)
    const span = length.add(lead)
    // meters from the knot toward the portal, negative in the lead beyond the knot
    const travel = positionGeometry.x.add(0.5).mul(span).sub(lead)
    /** how wide it is `along` meters from the knot toward the portal: as wide as the knot’s glow around the knot */
    const breadthAt = (along: Node<'float'>) => width.mul(breadth).max(smoothstep(lead + 0.1, 0, along).mul(lead * 2))
    const share = travel.div(length).clamp(0, 1)
    const base = from.add(direction.mul(travel))
    // Across the strand, so that its front faces the camera.
    const side = cross(cameraPosition.sub(base), direction).normalize()
    const bend = cross(side, direction).normalize()
    // It writhes most in the middle and is pinned at both ends.
    const writhe = side.mul(mx_noise_float(vec3(share.mul(3.2), clock.mul(2.3), offset)))
      .add(bend.mul(mx_noise_float(vec3(share.mul(3.2), clock.mul(2.1), offset.add(7.1)))))
      .mul(sin(share.mul(Math.PI)).mul(slack).mul(0.14))
    const laid = base.add(writhe).add(side.mul(positionGeometry.y.mul(breadthAt(travel))))
    // Slide whole cross sections along the bow. Keep the padded lead straight and the grip mask in its original coordinates.
    const arch = share.mul(share.oneMinus()).mul(4).mul(smoothstep(0, 0.085, share))
    material.positionNode = laid.add(this.bow.mul(arch))
    // Around its knot, it only shows inside what it grips and in front of the face it enters through, never through another.
    const at = varying(laid)
    const gripped = toGripped.mul(vec4(at, 1)).xyz
    const fromMin = gripped.sub(boxMin)
    const toMax = boxMax.sub(gripped)
    // in meters, negative outside
    const inside = min(min(min(fromMin.x, fromMin.y), min(fromMin.z, toMax.x)), min(min(toMax.y, toMax.z), ball.w.sub(gripped.distance(ball.xyz)))).mul(unit)
    const beforeEntry = gripped.dot(entry.xyz).add(entry.w).mul(unit)
    const shown = max(smoothstep(fadeIn.from, fadeIn.from + fadeIn.over, inside), smoothstep(0, entering, beforeEntry))
    const gripping = smoothstep(gripReach, gripReach * 0.8, at.distance(from)).mul(unit.sign())
    const kept = float(1).sub(float(1).sub(shown).mul(gripping))
    const glowKept = float(1).sub(float(1).sub(smoothstep(0, glowFade, beforeEntry.abs())).mul(gripping))
    const along = uv().x.mul(span).sub(lead)
    const across = uv().y.sub(0.5).mul(breadthAt(along))
    // Beads run along it into the portal, and two threads twist around its core as they go.
    const beads = sin(along.mul(9).sub(flow)).mul(0.5).add(0.5).pow(6)
    const twist = sin(along.mul(22).sub(flow.mul(1.4))).mul(width).mul(0.032)
    const threads = bell(across.sub(twist), width.mul(0.006)).add(bell(across.add(twist), width.mul(0.006)))
    const strand = bell(across, width.mul(0.014)).mul(1.1).add(bell(across, width.mul(0.045)).mul(0.4))
    const ends = smoothstep(0, 0.06, along).mul(smoothstep(length, length.mul(0.7), along))
    const body = mix(swirl, rim, along.div(length).clamp(0, 1)).mul(strand.mul(beads.mul(1.6).add(0.5)).add(threads.mul(beads.add(0.6)).mul(1.2))).mul(ends).mul(1.7)
    // A white-hot knot at its far end.
    const fromKnot = vec2(along, across).length()
    const glow = mix(swirl, vec3(1), 0.55).mul(bell(fromKnot, 0.028).mul(2.2).add(bell(fromKnot, 0.085).mul(0.6))).mul(smoothstep(lead, lead * 0.7, fromKnot)).mul(knot)
    material.colorNode = body.add(glow.mul(2.5).mul(glowKept)).mul(energy).mul(kept)
    this.frustumCulled = false
    this.followGlass(glass)
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }

  /** Glass draws after the room twists. Its knot must too, even on a clear orb without portal contents. */
  followGlass(glass: boolean) {
    const order = glass ? -0.5 : -2
    if (this.renderOrder === order) {
      return
    }
    this.renderOrder = order
    this.material.name = glass ? 'fusion-glass-tether' : 'fusion-tether'
    this.material.depthTest = !glass
    this.material.opacityNode = glass ? unhidden : float(1)
    this.material.needsUpdate = true
  }

  /** Keeps it to what it grips around its knot, see {@link Grip}, or lets it show everywhere while it grips nothing. */
  grip(grip: Grip | undefined) {
    const {ball, boxMax, boxMin, entry, toGripped, unit} = this.uniforms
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

  /** The upward axis is opposite the spin, so arm × axis leads the ingredient. Shortening the arm straightens the retracting rope. */
  lead({normal, orbit}: PortalFrame, rate: number) {
    const {from, to} = this.uniforms
    axis.fromArray(normal).multiplyScalar(orbit.tilt).setY(orbit.across).normalize()
    this.bow.value.crossVectors(arm.subVectors(from.value, to.value), axis).multiplyScalar(rate * 0.021)
  }
}
