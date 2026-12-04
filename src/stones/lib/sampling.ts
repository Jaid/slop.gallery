import type {Node} from 'three/webgpu'

import {mx_noise_float} from 'three/tsl'

import {visibleDetail} from '#src/lib/materials/filters.ts'

type Vec3 = Node<'vec3'>

/** The largest local coordinate span of a pixel, in meters. */
export const stoneFootprint = (p: Vec3) => p.x.fwidth().max(p.y.fwidth()).max(p.z.fwidth())

/** MaterialX noise remapped to 0–1. */
export const unitNoise = (p: Vec3) => mx_noise_float(p).mul(0.5).add(0.5)

/** Signed grain that tends to zero when its wavelength in meters becomes too small to resolve. */
export const stoneGrain = (p: Vec3, footprint: Node<'float'>, size: number, offset = 0) => mx_noise_float(p.div(size).add(offset)).mul(visibleDetail(footprint, size))
