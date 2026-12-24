import type {Node} from 'three/webgpu'

import {cos, sin, vec3} from 'three/tsl'

/** The point turned about the x axis, toward the viewer from above for a positive angle. */
export const pitched = (point: Node<'vec3'>, angle: Node<'float'>) => vec3(point.x, point.y.mul(cos(angle)).sub(point.z.mul(sin(angle))), point.y.mul(sin(angle)).add(point.z.mul(cos(angle))))
/** The point turned about the y axis. */
export const yawed = (point: Node<'vec3'>, angle: Node<'float'>) => vec3(point.x.mul(cos(angle)).add(point.z.mul(sin(angle))), point.y, point.z.mul(cos(angle)).sub(point.x.mul(sin(angle))))
/** The point turned about the z axis, which leaves the wall. */
export const rolled = (point: Node<'vec3'>, angle: Node<'float'>) => vec3(point.x.mul(cos(angle)).sub(point.y.mul(sin(angle))), point.x.mul(sin(angle)).add(point.y.mul(cos(angle))), point.z)
