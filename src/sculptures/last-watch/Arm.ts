import type Cage from '../lib/Cage.ts'
import type {CarvedHull} from '../lib/Carving.ts'
import type Carving from '../lib/Carving.ts'
import type Solid from '../lib/Solid.ts'
import type {Anchor, Scroll} from './course.ts'
import type {Vector3} from 'three/webgpu'

import {DEGREES_TO_RADIANS as degrees, smoothstep} from 'math'
import {Quaternion} from 'three/webgpu'

import Path from '../lib/Path.ts'
import {circle, curve, samples} from '../lib/sections.ts'
import {unfurl} from './course.ts'

const {atan2, cos, max, min, PI, sin} = Math

export type ArmShape = {
  anchors: ReadonlyArray<Anchor>
  name: string
  /** its radius where it leaves the head */
  thickness: number
  tip: Scroll
}
/** One of the balls that stand for a form when others look for room. */
export type Bead = {
  radius: number
  spot: Vector3
}
/** the corners of the cage around an arm, the first to its left as seen from the head */
const stations = 8
/** how thin an arm is from where two stretches of it share a collider */
const slender = 0.09
/** A cage draws in as it is rounded off. This makes up for it, for a ring of 8 corners and one of 4. */
const swell = {
  4: 1.47,
  8: 1.108,
}
/** A sucker in shares of its size, from the root within the arm over the rim to the bottom of its cup: height and radius. */
const cup = [[-0.35, 0], [-0.3, 0.6], [0.5, 1], [0.58, 0.75], [0.03, 0]]

/** One of the eight. It gets thinner evenly from its root to its tip. */
export default class Arm {
  readonly path: Path
  private readonly name: string
  private readonly thickness: number

  constructor(root: Vector3, grip: Vector3, {anchors, name, thickness, tip}: ArmShape) {
    this.name = name
    this.thickness = thickness
    const last = anchors.at(-1)!.place(thickness / 2)
    const all: Array<Anchor> = [{
      grip,
      place: () => root,
    }, ...anchors, ...unfurl(tip, last)]
    let places = all.map(({place}) => place(thickness / 2))
    const reached = () => {
      const lengths = [0]
      for (let i = 1; i < places.length; i++) {
        lengths.push(lengths[i - 1] + places[i].distanceTo(places[i - 1]))
      }
      return lengths.map(length => length / lengths.at(-1)!)
    }
    // How thick it is somewhere depends on its length, which depends on where that thickness puts it.
    for (let i = 0; i < 2; i++) {
      const shares = reached()
      places = all.map(({place}, k) => place(this.at(shares[k])))
    }
    this.path = Path.through(places, this.twist(places, reached(), all.map(anchor => anchor.grip)))
  }

  /** Its radius at a share of its length. Between its neighbors, right behind the web, it has no room to be as thick as after that. */
  at(share: number) {
    const slim = 1 - 0.24 * (1 - smoothstep(0.02, 0.15, share))
    return this.thickness * slim * max(0, 1 - share) ** 0.78 + 0.011 * min(1, share * 4)
  }

  /** balls strung along it, close enough to stand for it, with how far along they are */
  beads(count = 160) {
    return samples(count + 1, i => {
      const share = i / count
      return {
        radius: this.at(share),
        spot: this.path.at(share).point,
        way: share * this.path.length,
      }
    })
  }

  /** Grows out of an opening of eight corners. Where it has become thin, every other corner of its cage ends. */
  grow(cage: Cage, opening: Array<number>) {
    let last = opening
    const steps = this.steps()
    const zones = this.zones(steps)
    for (const [i, share] of steps.entries()) {
      const {normal, point, side} = this.path.at(share)
      const thickness = i === steps.length - 1 ? 0.006 : this.at(share)
      const count = last.length === 4 || thickness < 0.062 ? 4 : stations
      const ring = circle(count, turn => {
        const angle = turn - PI / 2
        const size = thickness * swell[count]
        return cage.vertex(point.clone().addScaledVector(normal, cos(angle) * size).addScaledVector(side, sin(angle) * size))
      })
      const zone = zones[i]
      if (last.length === count) {
        cage.join(ring, last, zone)
      } else {
        for (const k of [0, 2]) {
          const [a, b, c, d, e] = samples(5, j => last[(k * 2 + j) % 8])
          const [f, g, h] = samples(3, j => ring[(k + j) % 4])
          cage.face([f, g, b, a], zone)
          cage.face([d, c, b, g], zone)
          cage.face([g, h, e, d], zone)
        }
      }
      last = ring
    }
    cage.face(last.toReversed(), zones.at(-1)!)
  }

  /** the shares of its length at which it gets a section: closer together where it is thin and where it bends */
  steps() {
    const {path} = this
    const shares: Array<number> = []
    let share = 0.62 * this.thickness / path.length
    while (share < 1 - 0.028 / path.length) {
      shares.push(share)
      const here = path.at(share)
      const near = 0.02 / path.length
      const bend = here.tangent.angleTo(path.at(share + near).tangent) / 0.02
      const step = min(1.7 * this.at(share) + 0.03, 27 * degrees / max(bend, 1e-3))
      share += step / path.length
    }
    return [...shares, 1]
  }

  /** Sets two rows of suckers onto its skin, wherever `isFree` leaves room for one. On the inside of a bend, they would only crowd each other. Each belongs to the collider of the stretch it grows on. */
  suckers(stone: Carving, skin: Solid, hulls: ReadonlyMap<string, CarvedHull>, isFree: (sucker: Bead, way: number) => boolean) {
    const {length} = this.path
    const steps = this.steps()
    const zones = this.zones(steps)
    let row = 1
    for (let share = (1.1 * this.thickness + 0.2) / length; this.at(share) > 0.034; share += (1.12 * this.at(share) + 0.012) / length) {
      row = -row
      const size = 0.47 * this.at(share)
      const {normal, point, side, tangent} = this.path.at(share)
      const out = normal.clone().multiplyScalar(-cos(0.52)).addScaledVector(side, row * sin(0.52))
      const bend = this.path.at(share + 0.02 / length).tangent.sub(tangent).multiplyScalar(this.at(share) / 0.02)
      if (bend.dot(out) > 0.2) {
        continue
      }
      const root = skin.reach(point, out)
      if (!root || !isFree({
        radius: size,
        spot: root.clone().addScaledVector(out, 0.3 * size),
      }, share * length)) {
        continue
      }
      const across = out.clone().cross(tangent).normalize()
      const along = across.clone().cross(out)
      const count = size > 0.055 ? 9 : (size > 0.03 ? 8 : 7)
      const rows = (detail: number) => curve(cup, detail).map(([height, radius]) => circle(radius ? count * detail : 1, turn => {
        return root.clone().addScaledVector(out, height * size).addScaledVector(along, radius * size * cos(turn)).addScaledVector(across, radius * size * sin(turn))
      }))
      stone.weave(rows(stone.detail), {crease: 45})
      hulls.get(zones[steps.findIndex(step => step >= share)])!.points.push(...rows(1)[2])
    }
  }

  /** The directions its back faces at these places, opposite to its suckers. It is carried along the arm without a twist, and what is missing to the next grip is spread over the way there. */
  private twist(places: ReadonlyArray<Vector3>, shares: ReadonlyArray<number>, grips: ReadonlyArray<Vector3 | undefined>) {
    const tangents = places.map((_, i) => places[min(i + 1, places.length - 1)].clone().sub(places[max(0, i - 1)]).normalize())
    const across = (direction: Vector3, i: number) => direction.clone().addScaledVector(tangents[i], -direction.dot(tangents[i])).normalize()
    const backs = [across(grips[0]!.clone().negate(), 0)]
    const turn = new Quaternion
    let fixed = 0
    for (let i = 1; i < places.length; i++) {
      backs.push(across(backs[i - 1].clone().applyQuaternion(turn.setFromUnitVectors(tangents[i - 1], tangents[i])), i))
      const grip = grips[i]
      if (!grip) {
        continue
      }
      const wanted = across(grip.clone().negate(), i)
      const missing = atan2(backs[i].clone().cross(wanted).dot(tangents[i]), backs[i].dot(wanted))
      for (let k = fixed + 1; k <= i; k++) {
        backs[k].applyAxisAngle(tangents[k], missing * (shares[k] - shares[fixed]) / (shares[i] - shares[fixed]))
      }
      fixed = i
    }
    return backs
  }

  /** The colliders of the stretches that end at these sections. Where it is slender, two of them share one. */
  private zones(steps: ReadonlyArray<number>) {
    const thick = steps.filter(share => this.at(share) >= slender).length
    return steps.map((_, i) => `${this.name}:${i < thick ? i : thick + Math.floor((i - thick) / 2)}`)
  }
}
