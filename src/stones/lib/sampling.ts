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

/** Coverage of a repeating stripe centered on whole cycles of `phase`, covering `duty` of each cycle. Integrating across a pixel keeps a narrow stripe from blinking out; at a whole cycle per pixel all that remains is its mean. */
export function periodicBand(phase: Node<'float'>, duty: number, pixel = phase.fwidth()) {
  const width = pixel.clamp(0.001, 1)
  const end = phase.fract().add(duty / 2).add(width.mul(0.5))
  const integral = (x: Node<'float'>) => x.floor().mul(duty).add(x.fract().min(duty))
  return integral(end).sub(integral(end.sub(width))).div(width).clamp()
}
