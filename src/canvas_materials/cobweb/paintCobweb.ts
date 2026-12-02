import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import hsl from 'okhsl'
import {atan, color, cos, float, mix, mx_cell_noise_float, mx_cell_noise_vec3, mx_noise_float, positionLocal, sin, vec2, vec3} from 'three/tsl'

import {heightNormal, insideBy, slopeNormal} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'
import {threadCoverage} from '../lib/coverage.ts'

/** how the spiders spun: the material’s fields */
export type CobwebKnobs = {
  /** how many dew beads hang on the threads, from none at 0 to one in every other place a bead could hang at 1 */
  dew: Amount
  /** how far the largest web reaches out of its corner, as a share of the work’s shorter side, at most 60 cm */
  reach: Amount
  /** how thick the silk is against what it was made with */
  silk: Amount
}
type Float = Node<'float'>
type Vec2 = Node<'vec2'>

/** how many radial threads a corner web fans across its quarter */
export const radials = 9
/** how far apart the web’s rings are, as a share of its reach */
const ringShare = 0.085
/** how far a ring’s thread sags toward the corner halfway between two radials, as a share of the ring spacing */
const sag = 0.55
/** half a silk thread’s width at silk 1, in meters: thicker than a real one, so it catches the light from across the room */
export const threadHalfWidth = 0.00011
/** how far apart the dew beads may hang along a thread, in meters, and how large they grow at most */
export const beadPitch = 0.0045
export const beadRadius = 0.0007
/** how far apart the lacquer’s hairline cracks run, in meters */
export const crazePitch = 0.018
/** how steeply the rounded back of a thread and a bead’s dome tilt at their edges, in meters per meter */
const threadTilt = 0.9
const beadTilt = 1.3

/** where the point lies on the nearest thread of a web: how much silk covers it, how far across the thread it lies, signed, and where along it, both in meters, the directions across and along it on the image plane and which thread it is */
type Strand = {
  across: Float
  acrossDirection: Vec2
  along: Float
  alongDirection: Vec2
  silk: Float
  thread: Float
}

/**
 * Cobwebs and candle-warm lacquer over a print, dressed for Halloween: webs spun out of some of the work’s corners, of radial threads and sagging rings, beaded with dew, over a glossy honey-tinged lacquer that crazed a little with age.
 *
 * Each work gets webs in some of its corners, most often two or three, of sizes of its own, picked by its size. The silk is a thread with a rounded back, which catches the room’s lamps along its length as a real one does, drawn no narrower than a pixel but no brighter over it than it is wide, so from afar a web settles into a faint veil. Dew beads hang on the threads, each a little dome of water that mirrors the lamps.
 */
export default function paintCobweb(material: MeshPhysicalNodeMaterial, {fine, footprint, image, luminance, position, uvPerMeter}: CanvasSurface, knobs: CobwebKnobs) {
  const pixel = footprint.toVar('cobwebPixel')
  const halfExtent = vec2(0.5).div(uvPerMeter).toVar('cobwebHalf')
  const largest = halfExtent.x.min(halfExtent.y).mul(amountNode(knobs.reach).mul(2)).min(0.6)
  const halfWidth = amountNode(knobs.silk).mul(threadHalfWidth)
  // Picked by the work’s size, so works of other sizes have webs in other corners.
  const workSeed = halfExtent.x.mul(131).add(halfExtent.y.mul(71)).floor()
  let strand: Strand | undefined
  for (const [index, corner] of [[-1, 1], [1, 1], [1, -1], [-1, -1]].entries()) {
    const pick = mx_cell_noise_vec3(vec3(workSeed, index, 3))
    // Every corner but the first is bare now and then.
    const spun = index === 0 ? float(1) : pick.y.lessThan(0.62).select(float(1), float(0))
    const reach = pick.x.mul(0.55).add(0.45).mul(largest).mul(spun).max(1e-4)
    const web = cornerWeb(vec2(...corner as [number, number]), halfExtent, reach, halfWidth, pixel, workSeed.add(index * 17))
    if (strand) {
      const nearer = web.silk.greaterThan(strand.silk)
      strand = {
        silk: strand.silk.max(web.silk),
        across: nearer.select(web.across, strand.across),
        along: nearer.select(web.along, strand.along),
        acrossDirection: nearer.select(web.acrossDirection, strand.acrossDirection),
        alongDirection: nearer.select(web.alongDirection, strand.alongDirection),
        thread: nearer.select(web.thread.add(index * 1000), strand.thread),
      }
    } else {
      strand = web
    }
  }
  const {silk, across, along, acrossDirection, alongDirection, thread} = strand!
  // The thread’s rounded back tilts across it, so it shines along its length where it mirrors a lamp; from afar the tilts average out.
  const roundness = across.div(halfWidth.max(pixel.mul(0.5))).clamp(-1, 1)
  const backSlope = acrossDirection.mul(roundness.mul(-threadTilt)).mul(silk).mul(fine(threadHalfWidth * 12))
  // Dew: a bead in some of the places along a thread, a little dome of water.
  const beadSlot = along.div(beadPitch).round()
  const beadLooks = mx_cell_noise_vec3(vec3(beadSlot, thread, 7))
  const radius = beadLooks.y.mul(0.6).add(0.4).mul(beadRadius)
  const fromBead = along.sub(beadSlot.add(beadLooks.z.sub(0.5).mul(0.4)).mul(beadPitch))
  const domed = vec2(fromBead, across).div(radius).clamp(-1, 1)
  const hanging = beadLooks.x.lessThan(amountNode(knobs.dew).mul(0.5)).select(float(1), float(0)).mul(silk.greaterThan(0.02).select(float(1), float(0)))
  const bead = insideBy(vec2(fromBead, across).length().sub(radius), pixel).mul(hanging).mul(fine(beadRadius * 2)).toVar('cobwebBead')
  const beadSlope = alongDirection.mul(domed.x).add(acrossDirection.mul(domed.y)).mul(-beadTilt).mul(bead)
  // A faint net of hairline cracks in the lacquer.
  const craze = mx_noise_float(position.div(crazePitch)).abs().smoothstep(0, 0.035).oneMinus().mul(fine(crazePitch * 0.05)).mul(0.6).toVar('cobwebCraze')
  const lacquered = mix(image.mul(color(hsl.integer(70, 45, 97))), image.mul(0.8), craze)
  const silkColor = color(hsl.integer(80, 10, 94)).mul(luminance.mul(-0.2).add(1))
  material.colorNode = mix(mix(lacquered, silkColor, silk.mul(0.9)), color(hsl.integer(80, 6, 88)), bead.mul(0.6))
  material.normalNode = slopeNormal(backSlope.add(beadSlope))
  material.roughnessNode = mix(mix(float(0.42), float(0.28), silk), float(0.05), bead)
  material.sheenNode = silk.mul(0.9)
  material.sheenColor.set(hsl.integer(80, 10, 96))
  material.sheenRoughness = 0.25
  material.clearcoatNode = silk.oneMinus().mul(0.7).add(bead.mul(0.3))
  material.clearcoatRoughness = 0.12
  material.clearcoatNormalNode = heightNormal(craze.mul(-0.00003))
}

/**
 * A web spun out of the `corner` of the work (each component ±1), the way a Halloween web is drawn: radial threads fanning across the quarter from the corner and rings that sag between them toward it, reaching `reach` meters into the work.
 * Every strand is drawn from its exact distance, no narrower than a pixel but no brighter over it than it is wide.
 */
function cornerWeb(corner: Vec2, halfExtent: Vec2, reach: Float, halfWidth: Float, pixel: Float, seed: Float): Strand {
  // Into the work from its corner, in meters.
  const local = halfExtent.sub(positionLocal.xy.mul(corner)).toVar()
  const radius = local.length()
  const angle = atan(local.y, local.x)
  const quarter = Math.PI / 2
  // Radial threads at jittered angles across the quarter.
  const slot = angle.div(quarter).mul(radials - 1).clamp(0, radials - 1)
  const jitter = (index: Float) => mx_cell_noise_float(vec3(index, seed, 1)).sub(0.5).mul(0.5)
  const radialAngle = (index: Float) => index.add(jitter(index)).div(radials - 1).mul(quarter).clamp(0.03, quarter - 0.03)
  // The two radials around the point, by their jittered angles, which stray at most a quarter of a slot.
  const floor = slot.floor()
  const lower = angle.lessThan(radialAngle(floor)).select(floor.sub(1), angle.greaterThan(radialAngle(floor.add(1))).select(floor.add(1), floor)).clamp(0, radials - 2)
  const from = radialAngle(lower)
  const to = radialAngle(lower.add(1))
  const between = angle.sub(from).div(to.sub(from)).clamp()
  const index = between.lessThan(0.5).select(lower, lower.add(1))
  const nearestAngle = between.lessThan(0.5).select(from, to)
  const fromRadial = radius.mul(sin(angle.sub(nearestAngle)))
  // Each radial runs on past the rings to where it was anchored, fading as the silk thins.
  const anchor = mx_cell_noise_float(vec3(index, seed, 2)).mul(0.35).add(1.02).mul(reach)
  const radial = threadCoverage(fromRadial.abs(), halfWidth, pixel).mul(radius.smoothstep(anchor, anchor.mul(0.8)))
  // Between the two radials, each ring sags from one to the other toward the corner.
  const spacing = reach.mul(ringShare)
  const wobble = mx_noise_float(vec2(angle.mul(4), seed.mul(0.37))).mul(0.3).add(mx_noise_float(vec2(radius.div(spacing).mul(0.7), seed)).mul(0.25))
  const slack = mx_cell_noise_float(vec3(lower, seed, 3)).mul(0.6).add(0.7)
  const lifted = radius.div(spacing).add(between.mul(Math.PI).sin().mul(sag).mul(slack)).sub(wobble)
  const ring = lifted.round().max(1)
  const fromRing = lifted.sub(ring).mul(spacing)
  const rings = threadCoverage(fromRing.abs(), halfWidth, pixel).mul(insideBy(ring.mul(spacing).sub(reach), pixel))
  const onRing = rings.greaterThan(radial)
  // On the image plane, local directions flip by the corner.
  const outward = local.div(radius.max(1e-6))
  const radialDirection = vec2(cos(nearestAngle), sin(nearestAngle))
  const toPlane = (direction: Vec2) => direction.mul(corner).negate()
  return {
    silk: radial.max(rings),
    across: onRing.select(fromRing, fromRadial),
    along: onRing.select(angle.mul(radius), radius),
    acrossDirection: toPlane(onRing.select(outward, vec2(radialDirection.y.negate(), radialDirection.x))),
    alongDirection: toPlane(onRing.select(vec2(outward.y.negate(), outward.x), radialDirection)),
    thread: onRing.select(ring, index.add(100)),
  }
}
