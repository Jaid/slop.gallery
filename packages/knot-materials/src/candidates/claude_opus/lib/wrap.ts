import type {Node} from 'three/webgpu'

/** Floored modulo into [0, period). WGSL’s float `%` truncates toward zero, so `mod` keeps the sign of negative inputs. */
export function wrap(value: Node<'float'>, period: Node<'float'> | number) {
  return value.sub(value.div(period).floor().mul(period))
}
