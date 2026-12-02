import type {Node} from 'three/webgpu'

import {mx_noise_float, positionGeometry} from 'three/tsl'

import {visibleDetail} from '#src/lib/materials/filters.ts'

/** The largest span of a pixel along the axes of a solid pattern, in meters unless its coordinates have been rescaled. */
export function pixelSpan(p: Node<'vec3'> = positionGeometry) {
  const span = p.fwidth()
  return span.x.max(span.y).max(span.z)
}

/** Zero-mean grain in the block, fading to a smooth surface once the grains are too small to see. */
export const stoneGrain = (footprint: Node<'float'>, frequency: number) => mx_noise_float(positionGeometry.mul(frequency)).mul(visibleDetail(footprint, 1 / frequency))

/** Coverage of a repeating stripe centered on whole cycles of `phase`, covering `duty` of each cycle. Integrating across a pixel keeps a narrow stripe from blinking out; at a whole cycle per pixel all that remains is its mean. */
export function periodicBand(phase: Node<'float'>, duty: number, pixel = phase.fwidth()) {
  const width = pixel.clamp(0.001, 1)
  const end = phase.fract().add(duty / 2).add(width.mul(0.5))
  const integral = (x: Node<'float'>) => x.floor().mul(duty).add(x.fract().min(duty))
  return integral(end).sub(integral(end.sub(width))).div(width).clamp()
}
