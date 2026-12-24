import type {Vector3} from 'three/webgpu'

/** A point and one more number, as `seeds` takes them. */
export const packed = ({x, y, z}: Vector3, rest: number) => [x, y, z, rest] as const
