import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_vec3, mx_noise_float, positionLocal, uv, vec2, vec3} from 'three/tsl'

import {insideBy, slopeNormal} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'
import imagePatch from '../lib/imagePatch.ts'

/** how the oil was poured: the material’s fields */
export type LinseedKnobs = {
  /** how many air bubbles the oil trapped, from none at 0 to one in most places one could rise at 1 */
  bubbles: Amount
  /** how deep amber the oil tints the paint where it pooled thickest, from clear at 0 to dark honey at 1 */
  tint: Amount
  /** how far the oil’s skin wrinkled as it dried, from smooth at 0 to deeply ridged at 1 */
  wrinkling: Amount
}

/** how far apart the air bubbles may rise, in meters, and how large they grow at most */
export const bubblePitch = 0.011
export const bubbleRadius = 0.0042
/** how far apart the ridges of the dried skin run, in meters */
export const wrinklePitch = 0.0035
/** how high the dried skin’s ridges stand, in meters */
const wrinkleHeight = 0.00012
/** how far the refraction of a bubble shifts what shows through it, in meters at its rim */
const bubbleShift = 0.0028
/** the steepest a bubble’s dome tilts at its rim, in meters per meter */
const bubbleTilt = 1.4
/** how steeply the pour’s surface undulates, in meters per meter at most */
const flowSlope = 0.004

/**
 * A thick pour of linseed oil over the print, like the amber oil the Impasto Orb’s strokes hang in: it pooled deeper toward the bottom of the work, tinting the paint honey-amber the deeper it lies, trapped air bubbles as it set and wrinkled into a skin of fine ridges where it dried first, along the top and in patches.
 *
 * Every bubble is a glassy dome with exact slopes, which mirrors the lamps round its rim, shows the paint below it shifted outward as a lens would and casts a little caustic of light at its foot. The skin’s ridges run along winding lines, like a drying oil film’s, and fade out before they could shimmer.
 */
export default function paintLinseed(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, knobs: LinseedKnobs) {
  const {fine, footprint, halfExtent, image, luminance, position, uvPerMeter} = surface
  const pixel = footprint.toVar('linseedPixel')
  // How deep the oil lies, 0 along the top to 1 along the bottom, in pools of its own.
  const down = halfExtent.y.sub(positionLocal.y).div(halfExtent.y.mul(2)).clamp()
  const pools = mx_noise_float(position.mul(2.2)).mul(0.25).add(mx_noise_float(position.mul(7)).mul(0.1))
  const depth = down.mul(0.75).add(pools).add(0.15).clamp().toVar('linseedDepth')
  // The skin dried first where the oil lies thinnest.
  const dried = depth.smoothstep(0.55, 0.15).mul(mx_noise_float(position.mul(4).add(3.7)).smoothstep(-0.35, 0.2)).mul(amountNode(knobs.wrinkling)).toVar('linseedDried')
  // The skin’s height, ridges along the winding lines where a field crosses zero, sloped by central differences a fraction of a ridge apart, so it needs no neighboring pixels, faded out before the ridges could shimmer.
  const ridgeAt = (at: Node<'vec2'>) => {
    const winding = at.div(wrinklePitch).add(vec2(mx_noise_float(at.mul(30)), mx_noise_float(at.mul(30).add(5.5))).mul(1.6))
    return mx_noise_float(winding.mul(vec2(0.35, 1))).abs().smoothstep(0.18, 0)
  }
  const step = wrinklePitch * 0.06
  const across = vec2(ridgeAt(position.add(vec2(step, 0))).sub(ridgeAt(position.sub(vec2(step, 0)))), ridgeAt(position.add(vec2(0, step))).sub(ridgeAt(position.sub(vec2(0, step)))))
  const wrinkleSlope = across.mul(wrinkleHeight / (2 * step)).mul(dried).mul(fine(wrinklePitch))
  // The pour’s surface undulates where it flowed and settled, sloped by central differences, so the lamps’ reflections bend across it.
  const surfaceAt = (at: Node<'vec2'>) => mx_noise_float(at.mul(vec2(3, 1.6)).add(1.1)).add(mx_noise_float(at.mul(9).add(4.2)).mul(0.3))
  const flowStep = 0.004
  const flow = vec2(surfaceAt(position.add(vec2(flowStep, 0))).sub(surfaceAt(position.sub(vec2(flowStep, 0)))), surfaceAt(position.add(vec2(0, flowStep))).sub(surfaceAt(position.sub(vec2(0, flowStep))))).mul(flowSlope / (2 * flowStep)).mul(depth.mul(0.6).add(0.4))
  // Air bubbles, each wholly inside its own square; more of them where the oil is deep.
  const grid = position.div(bubblePitch)
  const cell = grid.floor()
  const looks = mx_cell_noise_vec3(vec3(cell, 128))
  const radius = looks.x.pow(3).mul(0.85).add(0.15).mul(bubbleRadius)
  const center = mx_cell_noise_vec3(vec3(cell, 129)).xy.sub(0.5).mul(float(bubblePitch).sub(radius.mul(2)))
  const fromCenter = grid.fract().sub(0.5).mul(bubblePitch).sub(center)
  const distance = fromCenter.length()
  // They rose in swarms, so some patches hold many and the rest few.
  const swarm = mx_noise_float(position.mul(5).add(9.3)).smoothstep(-0.1, 0.5)
  const trapped = looks.z.lessThan(amountNode(knobs.bubbles).mul(depth.mul(0.6).add(0.2)).mul(swarm)).select(float(1), float(0))
  const bubble = insideBy(distance.sub(radius), pixel).mul(trapped).mul(fine(bubbleRadius)).toVar('linseedBubble')
  const rim = distance.div(radius).clamp(0, 0.97)
  const outward = fromCenter.div(distance.max(1e-7))
  // A dome’s height decreases toward its rim; slopeNormal subtracts this gradient.
  const bubbleSlope = outward.negate().mul(rim.div(rim.mul(rim).oneMinus().sqrt()).mul(0.6).min(bubbleTilt)).mul(bubble)
  // Through a bubble, the paint shows shifted outward, magnified toward its rim.
  // Read at the pixel’s own footprint, as the shift jumps at the bubble’s rim.
  const shifted = imagePatch(surface, 0)(uv().add(outward.mul(rim.mul(rim).mul(bubbleShift)).mul(uvPerMeter)))
  const through = mix(image, shifted, bubble)
  // A little caustic at each bubble’s foot, where it gathers the light.
  const caustic = insideBy(fromCenter.add(vec2(0, radius.mul(0.35))).length().sub(radius.mul(0.35)), pixel).mul(bubble).mul(0.35)
  const amber = mix(color(hsl.integer(80, 55, 93)), color(hsl.integer(58, 100, 52)), depth.pow(0.7).mul(amountNode(knobs.tint)))
  material.colorNode = through.mul(amber).mul(luminance.mul(0.1).add(0.95)).add(caustic.mul(color(hsl.integer(80, 80, 88))))
  material.normalNode = slopeNormal(bubbleSlope)
  material.roughnessNode = mix(float(0.05), float(0.3), dried)
  material.clearcoat = 1
  material.clearcoatRoughnessNode = dried.mul(0.2).add(0.02)
  material.clearcoatNormalNode = slopeNormal(bubbleSlope.add(wrinkleSlope).add(flow))
  material.iorNode = float(1.48)
  material.specularColorNode = color(hsl.integer(70, 40, 98))
}
