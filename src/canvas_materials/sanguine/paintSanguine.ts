import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_vec3, mx_noise_float, vec2, vec3} from 'three/tsl'

import {insideBy, slopeNormal} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'
import latticeCell from '../lib/latticeCell.ts'

/** how much blood was spilled: the material’s fields */
export type SanguineKnobs = {
  /** how far the longest drips run down, as a share of the work’s height, at most 45 cm */
  run: Amount
  /** how much spatter flecks the work, from none at 0 to a fleck in most places one could land at 1 */
  spatter: Amount
}
type Float = Node<'float'>
type Vec2 = Node<'vec2'>

/** how far apart the drips hang along the top edge, in meters, the great ones and the thin ones between them */
export const dripPitches = [0.034, 0.014] as const
/** how wide the drips of each kind are at most, in meters, half their width, and how much larger their beads are */
const dripRadii = [0.0055, 0.0022] as const
const beadGrowth = 1.45
/** how deep the blood soaks down from the top edge, in meters, at its deepest */
const soakDepth = 0.06
/** how far apart the flecks of spatter may land, in meters, and how large they grow at most */
export const spatterPitch = 0.016
export const fleckRadius = 0.0026
/** how high a drip stands at its thickest against its half-width, and the steepest its edge tilts */
const bulge = 0.35
const steepest = 1.6
/** how wide a drip’s rounded rim is, in meters, which its slopes fade out by from afar */
export const roundingSize = 0.003

/** where the point lies on the blood: how much covers it, how far inside it lies against the blood’s own half-width, 0–1, and the way out of it, on the image plane */
type Blood = {
  cover: Float
  depth: Float
  outward: Vec2
}

/**
 * Fresh blood over a print: it has soaked down from the top edge, runs down from there in drips that gather into beads at their ends and flecks the work with spatter, while older smears have dried into rust-brown stains.
 *
 * Every drip and fleck is a rounded bead of wet blood whose slopes are exact, so it catches the lamps along its rim like a real one, drawn no narrower than a pixel but no darker over it than it is wide. Thin blood tints the paint below it red, thick blood covers it in a dark, glossy crimson.
 */
export default function paintSanguine(material: MeshPhysicalNodeMaterial, {fine, footprint, image, position, uvPerMeter}: CanvasSurface, knobs: SanguineKnobs) {
  const pixel = footprint.toVar('sanguinePixel')
  const halfExtent = vec2(0.5).div(uvPerMeter).toVar('sanguineHalf')
  const fromTop = halfExtent.y.sub(position.y).toVar('sanguineFromTop')
  const longest = halfExtent.y.mul(amountNode(knobs.run).mul(2)).min(0.45)
  // The blood soaked down from the top edge, deeper in some places than others.
  const soak = mx_noise_float(vec2(position.x.mul(9), 3)).mul(0.45).add(mx_noise_float(vec2(position.x.mul(31), 7)).mul(0.25)).add(mx_noise_float(vec2(position.x.mul(97), 5)).mul(0.1)).add(0.6).mul(soakDepth)
  const band = insideBy(fromTop.sub(soak), pixel)
  // Its lower edge rounds off softly, like a film of blood rather than a bead.
  const soaked: Blood = {
    cover: band,
    depth: fromTop.div(soak.max(1e-6)).clamp().pow(3).mul(0.6),
    outward: vec2(0, -1),
  }
  let blood = deeper(soaked, drips(position.x, fromTop, dripPitches[0], dripRadii[0], longest, pixel, 0))
  blood = deeper(blood, drips(position.x, fromTop, dripPitches[1], dripRadii[1], longest.mul(0.45), pixel, 1))
  // Spatter: a fleck in some of the places, more of them near the top, each wholly inside its own square.
  const fleckCell = latticeCell(position, spatterPitch, 2)
  const fleckLooks = fleckCell.random(0)
  const radius = fleckLooks.x.pow(3).mul(0.85).add(0.15).mul(fleckRadius)
  const fleckCenter = fleckCell.random(1).xy.sub(0.5).mul(float(spatterPitch).sub(radius.mul(2)))
  const nearTop = fromTop.div(halfExtent.y.mul(2)).oneMinus().clamp().pow(1.5)
  // Flecks fly in bursts, so they cluster round where each one struck and leave the rest bare.
  const burst = mx_noise_float(position.mul(6).add(4.1)).smoothstep(0.1, 0.55)
  const landed = fleckLooks.z.lessThan(amountNode(knobs.spatter).mul(nearTop).mul(burst)).select(float(1), float(0))
  // Each fleck flew in at an angle of its own, so it lands stretched out along it, and wobbles round its rim.
  const flight = fleckCell.random(2)
  const heading = flight.x.mul(2 * Math.PI)
  const offset = fleckCell.local.sub(fleckCenter)
  const alongFlight = vec2(heading.cos(), heading.sin())
  const stretch = flight.y.mul(1.4).add(1)
  const landing = vec2(offset.dot(alongFlight).div(stretch), offset.dot(vec2(alongFlight.y.negate(), alongFlight.x)))
  const wobble = mx_noise_float(vec2(landing.y.atan(landing.x).mul(1.6), fleckLooks.y.mul(40))).mul(0.12).add(1)
  const fleck = bead(landing, radius.mul(wobble).div(stretch.sqrt()), pixel)
  blood = deeper(blood, {
    ...fleck,
    cover: fleck.cover.mul(landed).mul(fine(fleckRadius * 2)),
  })
  const cover = blood.cover.toVar('sanguineCover')
  const thickness = blood.depth.oneMinus().toVar('sanguineThickness')
  // A bead of blood stands as a rounded dome: its slope rises toward its rim, where it catches the lamps.
  const rim = blood.depth.min(0.97)
  // Its rim narrower than a pixel would glint in broken dashes, so from afar the domes flatten out.
  const slope = blood.outward.mul(rim.div(rim.mul(rim).oneMinus().sqrt()).mul(bulge).min(steepest)).mul(cover).mul(fine(roundingSize))
  // Old smears dried into rust-brown stains.
  const smear = mx_noise_float(position.mul(vec2(3, 7)).add(1.7)).mul(0.6).add(mx_noise_float(position.mul(13)).mul(0.4)).smoothstep(0.05, 0.6).mul(0.6)
  // A rusty halo where blood dried at the edge of the soaked band, and in blotches below it.
  const halo = fromTop.sub(soak).div(soakDepth * 0.8).clamp().oneMinus().mul(band.oneMinus()).mul(0.55)
  const stained = mix(image, image.mul(color(hsl.integer(35, 65, 50))), smear.max(halo))
  const thin = stained.mul(color(hsl.integer(25, 100, 45)))
  const thick = color(hsl.integer(22, 100, 22))
  material.colorNode = mix(stained, mix(thin, thick, thickness.smoothstep(0, 0.3)), cover)
  material.normalNode = slopeNormal(slope)
  material.roughnessNode = mix(mix(float(0.55), float(0.75), smear), float(0.12), cover)
  material.clearcoatNode = cover.mul(0.8)
  material.clearcoatRoughness = 0.06
  material.clearcoatNormalNode = slopeNormal(slope)
}

/** A rounded bead of blood around `center`, `radius` large, seen from `from`. */
function bead(from: Vec2, radius: Float, pixel: Float): Blood {
  const distance = from.length()
  return {
    cover: insideBy(distance.sub(radius), pixel).mul(radius.mul(2).div(pixel).min(1)),
    depth: distance.div(radius.max(1e-7)).clamp(),
    outward: from.div(distance.max(1e-7)),
  }
}
/** Whichever of two blood shapes lies deeper over the point. */
function deeper(one: Blood, other: Blood): Blood {
  const first = one.cover.mul(one.depth.oneMinus()).greaterThanEqual(other.cover.mul(other.depth.oneMinus()))
  return {
    cover: one.cover.max(other.cover),
    depth: first.select(one.depth, other.depth),
    outward: first.select(one.outward, other.outward),
  }
}
/**
 * Drips of one kind, `pitch` apart along the top edge, which hangs `fromTop` meters above the point: in some places along the edge a drip runs down, narrowing a little halfway and gathering into a bead at its end, each to a length of its own, the longest `longest` meters. Each stays in its own column of the lattice, so a point only looks at its own.
 */
function drips(x: Float, fromTop: Float, pitch: number, radius: number, longest: Float, pixel: Float, layer: number): Blood {
  const column = x.div(pitch).floor()
  const random = mx_cell_noise_vec3(vec3(column, layer, 1))
  const shape = mx_cell_noise_vec3(vec3(column, layer, 2))
  const width = random.x.mul(0.55).add(0.45).mul(radius)
  // Within its column, its bead included.
  const center = column.add(0.5).add(random.y.sub(0.5).mul(float(1).sub(width.mul(beadGrowth * 2 + 2).div(pitch)).max(0))).mul(pitch)
  // They gather where more blood soaked in.
  const gathered = mx_noise_float(vec2(column.mul(pitch * 7), layer * 9)).mul(0.5).add(0.5)
  const length = shape.x.pow(1.5).mul(longest).mul(gathered.mul(0.8).add(0.4)).mul(shape.y.lessThan(gathered.mul(0.7).add(0.35)).select(float(1), float(0)))
  const along = fromTop.div(length.max(1e-6)).clamp()
  // Wider where it leaves the soaked edge, narrower halfway, as the blood runs thin before it gathers, and wavering as it runs.
  const narrowing = along.mul(Math.PI).sin().mul(-0.35).add(1).add(along.smoothstep(0.15, 0).mul(0.8)).add(mx_noise_float(vec2(fromTop.div(radius * 6), column.add(layer * 50))).mul(0.25))
  // It wanders sideways a little as it runs down, never further than its column allows.
  const meander = mx_noise_float(vec2(fromTop.div(pitch * 1.6), column.mul(3.1).add(layer * 50))).mul(width.mul(0.9)).mul(along.smoothstep(0, 0.2))
  const end = mx_noise_float(vec2(length.div(pitch * 1.6), column.mul(3.1).add(layer * 50))).mul(width.mul(0.9))
  const stem = vec2(x.sub(center).sub(meander), fromTop.sub(fromTop.clamp(0, length)))
  const trail = bead(stem, width.mul(narrowing), pixel)
  // The bead hangs heavy, longer than it is wide.
  const drop = bead(vec2(x.sub(center).sub(end), fromTop.sub(length).sub(width.mul(0.5)).mul(0.72)), width.mul(beadGrowth).mul(length.greaterThan(width).select(float(1), float(0))), pixel)
  return deeper(trail, drop)
}
