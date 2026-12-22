import type {GazedWork} from '#src/lib/gallery/interpretation/Gaze.ts'
import type GazeVisuals from '#src/lib/gallery/interpretation/GazeVisuals.ts'
import type {PaintState} from '#src/lib/gallery/interpretation/PaintSurface.ts'
import type {Vector3Like} from 'three/webgpu'

import {clamp, lerp} from 'math'
import {Quaternion, Vector3} from 'three/webgpu'

/** how far inside the image’s edges the eye breaks through it at least, in its radii, so the frame stays clear of it */
const margin = 1.6

/**
 * What an arrival moves as the curator’s eye pops in or vanishes, in the space of the work: the eye, placed and turned as the gaze has it at rest this frame, and the painting it breaks through, right behind where it floats.
 * Depths and lengths are in the eye’s radii, depths out of the image from where the eye breaks it, so at a depth of −1.2 the eye, its cornea included, is wholly behind the image, and it stands clear of it from 1 on.
 */
export default class ArrivalStage {
  /** where on the image the eye breaks through, in the work’s space: right behind where it floats, or as near as its margin leaves room for */
  readonly at = new Vector3
  /** the eye’s radius in meters */
  ball = 1
  /** where the gaze has the eye float this frame, which way it has it look and how large */
  readonly rest = {
    position: new Vector3,
    quaternion: new Quaternion,
    size: 1,
  }

  constructor(readonly visuals: GazeVisuals, readonly work: GazedWork) {}

  /** how far out of the image the eye stands */
  get depth() {
    return (this.eye.position.z - this.at.z) / this.ball
  }

  get eye() {
    return this.visuals.eye
  }

  /** how much room the eye has round where it breaks the image before it meets the frame */
  get room() {
    const {at, ball, work} = this
    return Math.min(work.width / 2 - Math.abs(at.x), work.height / 2 - Math.abs(at.y)) / ball - 1
  }

  /** Brings the eye from where the gaze has it floating to `depth` in front of where it breaks the image, `aligned` of the way across and `sunk` of the way toward the image, so it clears the frame on its way in from beside the work or from its name plate, as long as it lines up first. */
  enter(depth: number, aligned: number, sunk: number) {
    const {at, ball, eye, rest: {position}} = this
    eye.position.set(lerp(position.x, at.x, aligned), lerp(position.y, at.y, aligned), lerp(position.z, at.z + depth * ball, sunk))
  }

  /** Flings up droplets of paint, `seconds` ago, as hard as `strength`, `share` of their size left. */
  fling(seconds: number, strength: number, share: number) {
    this.visuals.droplets?.show(this.at, this.ball, seconds, strength, share)
  }

  /** Has the eye show nothing. */
  hide() {
    this.eye.scale.setScalar(0)
  }

  /** Moves the painting as told, once the eye is where it belongs this frame. */
  paint(state: PaintState) {
    const {at, ball, eye, visuals, work} = this
    visuals.surface.show(work, at, ball, eye.position, eye.scale.x, state)
  }

  /** Stands the eye `depth` out of the image, `across` and `up` from where it breaks it. */
  place(depth: number, across = 0, up = 0) {
    const {at, ball, eye} = this
    eye.position.set(at.x + across * ball, at.y + up * ball, at.z + depth * ball)
  }

  /** Sets the stage for the eye, `ball` meters in radius, as the gaze has it this frame. */
  set(ball: number) {
    const {at, eye: {position, quaternion, scale}, rest, work: {height, imageDepth, width}} = this
    this.ball = ball
    rest.position.copy(position)
    rest.quaternion.copy(quaternion)
    rest.size = scale.x
    const across = Math.max(0, width / 2 - margin * ball)
    const high = Math.max(0, height / 2 - margin * ball)
    at.set(clamp(position.x, -across, across), clamp(position.y, -high, high), imageDepth)
  }

  /** Sizes the eye `grown` times its size and draws it `long` times as long along its line of sight, keeping as much of it. */
  shape(grown: number, long = 1) {
    const across = this.rest.size * grown / Math.sqrt(long)
    this.eye.scale.set(across, across, this.rest.size * grown * long)
  }

  /** Moves the eye `share` of the way from where it stands to `goal`, past it beyond 1. */
  toward(goal: Vector3Like, share: number) {
    const {position} = this.eye
    position.set(lerp(position.x, goal.x, share), lerp(position.y, goal.y, share), lerp(position.z, goal.z, share))
  }
}
