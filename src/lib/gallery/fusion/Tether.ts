import type {Grip} from './grip.ts'
import type {PortalFrame} from './portalFrame.ts'
import type {MeshBasicNodeMaterial} from 'three/webgpu'

import {mix, positionGeometry, sin, smoothstep, uniform, uv, varying} from 'three/tsl'
import {Mesh, PlaneGeometry, Vector2, Vector3} from 'three/webgpu'

import {drawOrder} from './drawOrder.ts'
import {beside, unhidden} from './ribbonDepth.ts'
import {alongWith} from './roomBend.ts'
import {breadthAt, facing, gripped, keepTo, lead, strandLight, strandMaterial, strandUniforms, writhing} from './strand.ts'
import {bowAhead} from './tetherBow.ts'

const across = new Vector3

/**
 * A strand of light by which a fusion’s portal holds on to something orbiting it at the end of the intro: it lashes out from the portal, grips it with a glowing knot at its far end and pulls it along, while beads and a twisted pair of threads run along it into the portal, until the landing beat snaps it in the middle and the portal sucks its half back in. The other half is a `TetherTail`.
 * A ribbon turned toward the camera along its length, laid out in world space by the vertex shader along a parabola from `from`, the knot or where it is torn, to `to`, the portal, bowed by `bow` halfway, so the mesh stays at the scene’s origin. It comes out from behind the rim of the disc. Around its knot, it shows only inside what it grips and in front of the face it enters through, see {@link Tether.grip}.
 */
export default class Tether extends Mesh<PlaneGeometry, MeshBasicNodeMaterial> {
  /** how far its middle is off the straight line, in meters */
  readonly bow = uniform(new Vector3)
  readonly uniforms = {
    ...strandUniforms(),
    /** where it starts, at the knot or where it is torn */
    from: uniform(new Vector3),
    /** how much of it is gone before that, as a share of its length and in meters */
    gone: uniform(new Vector2),
    /** how much it writhes, 1 while slack and 0 once taut */
    slack: uniform(1),
    /** how far a wave swings its two halves to opposite sides, in meters */
    wave: uniform(new Vector3),
  }

  constructor(seed: number) {
    const material = strandMaterial('fusion-tether')
    super(new PlaneGeometry(1, 1, 48, 1), material)
    this.name = 'fusion-tether'
    const {bend, clock, disc, energy, from, gone, ripple, slack, to, wave, width} = this.uniforms
    // A uniform rather than a constant, so every tether shares one pipeline.
    const offset = uniform(seed)
    /** where the lines meet that it leaves the knot and the portal along */
    const control = mix(from, to, 0.5).add(this.bow.mul(2))
    const pull = control.sub(from)
    const rest = to.sub(control)
    // Between its chord and that corner, close enough to how long it is.
    const length = to.distance(from).add(pull.length()).add(rest.length()).div(2).max(0.001)
    const span = length.add(lead)
    // meters from the knot toward the portal, negative in the lead beyond the knot
    const travel = positionGeometry.x.add(0.5).mul(span).sub(lead)
    const share = travel.div(length).clamp(0, 1)
    const left = share.oneMinus()
    const heading = pull.div(pull.length().max(1e-4))
    // Straight on through what it grips, the way it enters it.
    const base = from.mul(left.mul(left)).add(control.mul(share.mul(left).mul(2))).add(to.mul(share.mul(share))).add(heading.mul(travel.min(0)))
    const course = pull.mul(left).add(rest.mul(share))
    const sides = facing(base, course.div(course.length().max(1e-4)))
    // It writhes most in the middle and is pinned at both ends.
    const writhe = writhing(sides, share, clock, offset, slack.mul(0.14)).add(wave.mul(sin(share.mul(Math.PI * 2))))
    const laid = base.add(writhe).add(sides.side.mul(positionGeometry.y.mul(breadthAt(travel, width))))
    material.positionNode = alongWith(laid, to, bend, ripple)
    const {glow: glowKept, kept} = gripped(this.uniforms, varying(laid), from)
    const along = uv().x.mul(span).sub(lead)
    const {body, glow} = strandLight(this.uniforms, {
      along,
      across: uv().y.sub(0.5).mul(breadthAt(along, width)),
      gone: gone.y,
      tone: mix(gone.x, 1, along.div(length).clamp(0, 1)),
    })
    material.colorNode = body.mul(smoothstep(length, length.mul(0.8), along)).add(glow.mul(glowKept)).mul(energy).mul(kept).mul(unhidden).mul(beside(to, disc).outside)
    this.renderOrder = drawOrder.marks
    this.frustumCulled = false
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }

  /** Keeps it to what it grips around its knot, see {@link Grip}, or lets it show everywhere while it grips nothing. */
  grip(grip: Grip | undefined) {
    keepTo(this.uniforms, grip)
  }

  /** Bows it ahead of the ingredient by `share` of its length, with a `wave` in meters running through it. Shortening it straightens the rope. */
  lead(frame: PortalFrame, share: number, wave = 0) {
    const {from, to, wave: swing} = this.uniforms
    bowAhead(frame, from.value, to.value, share, this.bow.value)
    swing.value.copy(bowAhead(frame, from.value, to.value, 1, across)).normalize().multiplyScalar(wave)
  }
}
