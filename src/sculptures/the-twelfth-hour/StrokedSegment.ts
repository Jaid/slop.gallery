import type CarvedMesh from '../lib/CarvedMesh.ts'
import type {Vector3} from 'three/webgpu'

import {Quaternion} from 'three/webgpu'

import CarvedSegment from '../lib/CarvedSegment.ts'
import {circle, cubic, samples, v} from '../lib/sections.ts'
import {interpolate} from '../lib/track.ts'

const {cos, floor, PI, sin, sqrt} = Math

/** a place a stroke passes, with half its breadth there and half its depth, if it isn’t round */
export type Stop = readonly [place: Vector3, breadth: number, depth?: number]

/** A part that is made of single strokes, like those of a brush that is pressed down and lifted again. */
export default abstract class StrokedSegment<Mesh extends CarvedMesh = CarvedMesh> extends CarvedSegment<Mesh> {
  /** A smooth lump. Its poles lie on the `axis`, and `radii` are those to its side, along the axis and to where it is `facing`. */
  protected cabochon(center: Vector3, radii: readonly [side: number, axis: number, front: number], {axis = v(0, 1, 0), facing = v(0, 0, 1), relief, stations, steps}: {
    axis?: Vector3
    facing?: Vector3
    /** how far a place on it stands out, as a factor */
    relief?: (isSimple: boolean, angle: number, fromPole: number) => number
    stations: number
    steps: number
  }) {
    const up = axis.clone().normalize()
    const side = up.clone().cross(facing).normalize()
    const front = side.clone().cross(up)
    this.mesh.carving.loft(detail => samples(steps * detail + 1, i => {
      const fromPole = PI * i / (steps * detail)
      const middle = center.clone().addScaledVector(up, -cos(fromPole) * radii[1])
      if (i === 0 || i === steps * detail) {
        return [middle]
      }
      return circle(stations * detail, angle => {
        const out = sin(fromPole) * (relief?.(detail === 1, angle, fromPole) ?? 1)
        return middle.clone().addScaledVector(side, out * radii[0] * sin(angle)).addScaledVector(front, out * radii[2] * cos(angle))
      })
    }), [], false, 100)
  }

  /** Bends smoothly through all of its stops and comes to a point at the first and the last one. The `guide` is perpendicular to its breadth where it starts. From there, the section never twists more than the line makes it. */
  protected stroke(stops: ReadonlyArray<Stop>, {crease = 88, cuts, guide = v(0, 0, 1), isBlunt = false, stations = 6}: {
    crease?: number
    cuts?: Array<number>
    guide?: Vector3
    /** whether it ends round like a ball instead of in a point */
    isBlunt?: boolean
    stations?: number
  } = {}) {
    const nodes = stops.map(([place]) => place)
    const first = nodes[0]
    const last = nodes.at(-1)!
    const spans = nodes.length - 1
    const profile = stops.map(([, breadth, depth = breadth], i) => [i, breadth, depth])
    /** where the line is headed at each stop */
    const headings = nodes.map((_, i) => (nodes[i + 1] ?? last).clone().sub(nodes[i - 1] ?? first).normalize())
    // The sections turn earlier than the line and slower, or they would pinch on the inside of a tight bend.
    const axes = headings.map((heading, i) => {
      const ahead = (nodes[i + 2] ?? last).clone().sub(nodes[i - 2] ?? first).normalize()
      return ahead.lerp(heading, spans > 3 ? 0.42 : 0).normalize()
    })
    this.mesh.carving.loft(detail => {
      const axis = axes[0].clone()
      const across = guide.clone().cross(axis)
      if (across.lengthSq() < 1e-8) {
        across.copy(v(0, 1, 0)).cross(axis)
      }
      across.normalize()
      const turn = new Quaternion
      return samples(spans * detail + 1, i => {
        if (i === 0) {
          return [first]
        }
        if (i === spans * detail) {
          return [last]
        }
        const span = floor(i / detail)
        const t = i / detail - span
        const from = nodes[span]
        const to = nodes[span + 1]
        const handle = from.distanceTo(to) / 3
        const middle = cubic(from, from.clone().addScaledVector(headings[span], handle), to.clone().addScaledVector(headings[span + 1], -handle), to, t)
        const next = axes[span].clone().lerp(axes[span + 1], t).normalize()
        across.applyQuaternion(turn.setFromUnitVectors(axis, next))
        axis.copy(next)
        const over = axis.clone().cross(across)
        // Toward the end of a ball, its cross-section shrinks evenly, not its radius.
        const end = isBlunt && span === spans - 1 ? sqrt(1 - t) : undefined
        const [breadth, depth] = interpolate(profile, end ? span : i / detail).map(value => value * (end ?? 1))
        return circle(stations * detail, angle => middle.clone().addScaledVector(across, breadth * cos(angle)).addScaledVector(over, depth * sin(angle)))
      })
    }, cuts, false, crease)
  }
}
