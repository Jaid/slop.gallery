import {clamp} from 'math'
import {Vector3} from 'three/webgpu'

import {roll} from '#src/lib/gallery/fusion/roll.ts'

/** how many channels the storm leaves behind */
export const strikes = 11
/** the room the channels are laid out in and stretched from: how far the floor lies under the portal’s middle and the wall behind it, in meters */
export const below = 1.8
export const behind = 1.45
/** A crooked way from the wall or the floor to the ember. */
function crooked(from: Vector3, to: Vector3, random: () => number, depth: number): Array<Vector3> {
  if (!depth) {
    return [to]
  }
  const kick = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5)
  const middle = from.clone().lerp(to, 0.5).addScaledVector(kick, from.distanceTo(to) * 0.56)
  return [...crooked(from, middle, random, depth - 1), ...crooked(middle, to, random, depth - 1)]
}

/** The way one of the last bolts took, from the wall or the floor to the ember. */
export default class Channel {
  readonly fromFloor: boolean
  /** its place in the order in which they all go, from 0 to 1 */
  readonly order: number
  private readonly path: Array<Vector3>
  private readonly reaches = [0]

  constructor(index: number) {
    let salt = 0
    const random = () => roll(index + 60, ++salt)
    const angle = index * 2.39996 + 0.4
    this.fromFloor = index % 3 === 1
    this.order = index * 3 % strikes / (strikes - 1)
    const origin = this.fromFloor ? new Vector3((random() - 0.5) * 3.4, -below, random() * 1.2 - 0.4) : new Vector3(Math.cos(angle) * (1.5 + random() * 0.9), Math.sin(angle) * 1.45, -behind)
    this.path = [origin, ...crooked(origin, origin.clone().setLength(0.33), random, 5)]
    for (const [i, point] of this.path.entries().drop(1)) {
      this.reaches.push(this.reaches[i - 1] + point.distanceTo(this.path[i - 1]))
    }
  }

  /** in meters */
  get length() {
    return this.reaches.at(-1)!
  }

  /** The point a share of the way along, from 0 where it struck to 1 at the ember. */
  at(share: number) {
    const {path, reaches} = this
    const reach = this.length * clamp(share, 0, 1)
    const next = Math.max(1, reaches.findIndex(far => far >= reach - 1e-9))
    return path[next - 1].clone().lerp(path[next], (reach - reaches[next - 1]) / (reaches[next] - reaches[next - 1]))
  }
}
