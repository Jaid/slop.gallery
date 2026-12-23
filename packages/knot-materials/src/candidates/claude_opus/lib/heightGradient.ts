import type {Node} from 'three/webgpu'

import {vec2} from 'three/tsl'

/** Forward-difference gradient of a metric height field. Sampling the field itself avoids the 2×2 pixel blocks of screen-space derivatives. */
export function heightGradient(height: (position: Node<'vec2'>) => Node<'float'>, position: Node<'vec2'>, epsilon = 0.0006) {
  const center = height(position)
  return vec2(height(position.add(vec2(epsilon, 0))).sub(center), height(position.add(vec2(0, epsilon))).sub(center)).div(epsilon)
}
