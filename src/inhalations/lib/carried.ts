import type {Node} from 'three/webgpu'

import {mx_noise_vec3, vec3} from 'three/tsl'

/** Where the air has carried a point by the time, by about `reach` meters at the most. Large eddies carry smaller ones, so neighbors set off together, are drawn out into strands and only then come apart. */
export function carried(point: Node<'vec3'>, reach: Node<'float'>, time: Node<'float'>, scale = 1.5) {
  const eddy = (at: Node<'vec3'>, size: number, offset: number) => mx_noise_vec3(at.mul(scale * size).add(vec3(offset, time.mul(-Math.sqrt(size)), time.mul(0.6).add(offset))))
  const large = point.add(eddy(point, 1, 0).mul(reach))
  const middle = large.add(eddy(large, 2.8, 7).mul(reach.mul(0.42)))
  return middle.add(eddy(middle, 7.5, 19).mul(reach.mul(0.17)))
}
