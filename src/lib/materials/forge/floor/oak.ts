import type {Paving} from './paving.ts'

import {atan, color, float, hash, mix, select, vec2} from 'three/tsl'

import {forgeGauge} from '#src/lib/gallery/forge.ts'

import {insideBy, visibleDetail} from '../../filters.ts'
import {stripe} from '../../floors/layout.ts'
import {repeat} from '../../sdf.ts'

const run = forgeGauge.offset
const slope = 0.62
const cosine = 1 / Math.hypot(1, slope)
const width = 0.186
// From just inside the rule to the jambs (2.6 m clear between them).
const inner = run - 0.062
const outer = 1.3
/** Long oak staves mitered toward the machine. The aisle is scrubbed back to bare wood. Two blackened lengthwise timbers carry the gauge. */
const oak: Paving = ({p, pixel, chips, grit, sample, polish, vestibule}) => {
  const column = p.x.div(run).floor()
  const folded = repeat(p.x, 2 * run)
  const x = folded.abs()
  const across = p.y.add(x.mul(slope)).mul(cosine)
  const course = across.div(width).floor()
  const v = across.sub(course.add(0.5).mul(width))
  const along = x.div(cosine).sub(v.mul(slope))
  const end = repeat(p.x, run).abs()
  // The straight beds finish at the outside of the circular one.
  const r = vestibule.length()
  const rail = p.x.abs().sub((inner + outer) / 2)
  const band = r.sub(1.83)
  const straight = rail.abs().sub((outer - inner) / 2).max(vestibule.y.negate())
  const ring = band.abs().sub(0.113)
  const shoulder = straight.max(band.negate()).min(ring)
  const curved = ring.lessThan(0)
  const onRail = shoulder.lessThan(0)
  const radial = atan(vestibule.y, vestibule.x).mul(6 / Math.PI)
  const timber = select(curved, radial, p.y.add(p.x.sign().mul(0.39)).div(2.4))
  const length = select(curved, float(1.83 * Math.PI / 6), float(2.4))
  const bed = timber.floor().add(select(curved, float(0), p.x.sign().mul(311))).add(17_981)
  const cut = select(onRail, bed, column.mul(977).add(course))
  const roll = (stream: number) => hash(cut.add(131_071 * stream))
  const u = select(onRail, timber.fract().mul(length), along)
  const w = select(onRail, select(curved, band, rail), v)
  const hand = folded.sign()
  const axis = select(onRail, select(curved, vec2(vestibule.y.negate(), vestibule.x).div(r.max(0.001)), vec2(0, 1)), vec2(hand, -slope).mul(cosine))
  const seed = vec2(roll(1), roll(2))
  // The straight grain swells to pass round a pin knot. Rough flecks cut across it, dark vessels open up along it.
  const knot = vec2(u.sub(roll(3).mul(1.24)).mul(0.45), w.sub(roll(4).sub(0.5).mul(0.27)))
  const sweep = knot.length().div(roll(5).mul(0.75).add(0.48))
  const knotty = roll(6).step(0.48)
  const core = sweep.add(chips.mul(0.006)).add(grit.mul(0.001))
  const knotEdge = stripe(core.sub(0.015), 0.0016, pixel).mul(chips.add(0.61))
  const eye = core.smoothstep(0.003, 0.021).oneMinus().max(knotEdge).mul(knotty).mul(visibleDetail(pixel, 0.064))
  const swell = sample(vec2(u, w), vec2(0.24, 0.78), seed, axis)
  const bow = knot.y.mul(sweep.smoothstep(0.005, 0.092).oneMinus()).mul(knotty)
  const fiber = w.add(swell.r.mul(0.024)).add(swell.g.mul(0.0032)).add(u.mul(roll(7).sub(0.5)).mul(0.066)).sub(bow.mul(0.9))
  // On flatter cuts the saw sweeps out of the annual layers and back in, drawing elongated arches.
  const depth = u.mul(0.047).add(swell.r.mul(0.013)).add(roll(11).mul(0.11))
  const growth = vec2(fiber.add(roll(12).sub(0.5).mul(0.62)), depth).length()
  const grain = sample(vec2(u, growth), vec2(0.092, 3.21), seed, axis)
  const silk = sample(vec2(u, fiber), vec2(0.41, 6.7), seed.yx, axis)
  const ray = sample(vec2(u, w.add(swell.g.mul(0.018))), vec2(0.85, 4.61), seed, axis)
  const flake = ray.g.smoothstep(0.59, 0.82).mul(grain.r.smoothstep(0.33, 0.7))
  const vessels = silk.g.smoothstep(0.5, 0.83).mul(grain.g.smoothstep(0.4, 0.65))
  const figure = grain.r.sub(0.5).mul(0.57).add(grain.g.sub(0.5).mul(0.53)).add(grain.b.sub(0.5).mul(0.29)).add(silk.b.sub(0.5).mul(0.24))
  const pale = mix(color(0x8D_67_43), color(0xC1_A2_73), roll(8))
  const smoked = mix(color(0x49_30_21), color(0x91_65_42), roll(8))
  const bare = insideBy(p.x.abs().sub(run).max(vestibule.y.negate()).min(band), p.fwidth().x)
  const ebonized = insideBy(shoulder, shoulder.fwidth())
  const tint = mix(mix(smoked, pale, bare), color(0x42_2F_23), ebonized)
  const wood = tint.mul(figure.mul(1.13).add(1).add(flake.mul(0.58)).sub(vessels.mul(0.44)).max(0.25)).mul(eye.mul(-0.8).add(1))
  // Dark drawbore plugs, one at each end of a stave. They follow the miter even where the staves finish against a straight rail.
  const butt = end.min(straight.abs().max(band.negate()))
  const scarf = repeat(timber, 1).abs().mul(length)
  const edge = select(onRail, shoulder.abs().min(scarf), butt.min(v.abs().negate().add(width / 2))).min(ring.abs())
  const inset = butt.sub(0.041)
  const lateral = v.div(cosine).sub(inset.mul(slope).mul(float(run / 2).sub(x).sign()))
  const pin = vec2(inset, lateral.add(roll(9).sub(0.5).mul(0.014))).length()
  const pegged = visibleDetail(pixel, 0.041).mul(ebonized.oneMinus()).mul(band.abs().smoothstep(0.16, 0.18))
  const plug = insideBy(pin.sub(0.008), pixel).mul(pegged)
  const ferrule = stripe(pin.sub(0.008), 0.0012, pixel).mul(pegged)
  const joint = stripe(edge.add(chips.mul(0.002)).max(0), 0.0016, pixel)
  const recess = joint.max(ferrule)
  const cross = vec2(axis.y.negate(), axis.x).mul(hand)
  const boardSide = cross.mul(v.sign()).mul(v.abs().smoothstep(width / 2 - 0.006, width / 2))
  const acrossBed = select(curved, vestibule.div(r.max(0.001)), vec2(p.x.sign(), 0))
  const bedSide = acrossBed.mul(w.sign()).mul(shoulder.smoothstep(-0.006, 0))
  const tilt = select(onRail, bedSide, boardSide).mul(0.24).add(cross.mul(silk.b.sub(0.5)).mul(0.032))
  const wear = edge.smoothstep(0.003, 0.024).oneMinus().mul(swell.g.mul(0.6))
  const boards = mix(wood.mul(wear.oneMinus()), color(0x6E_42_23).mul(grit.add(1)), plug)
  const boundary = pixel.smoothstep(0.005, 0.042).mul(edge.div(pixel.max(0.00001)).smoothstep(0, 0.73).oneMinus())
  const surface = visibleDetail(pixel, 0.32).mul(boundary.oneMinus())
  const distant = mix(mix(color(0x70_4A_2E), color(0xA7_84_5A), bare), color(0x42_2F_23), ebonized)
  return {
    name: 'Sawn oak chevrons with ebonized gauge beds',
    color: mix(distant, boards.mul(recess.mul(-0.86).add(1)), surface),
    recess: recess.mul(surface),
    tilt: tilt.mul(recess.oneMinus()).mul(visibleDetail(pixel, 0.011)),
    roughness: float(0.65).add(roll(10).sub(0.5).mul(0.11).add(vessels.mul(0.18)).sub(flake.mul(0.07)).mul(surface)).sub(polish.mul(0.16)),
  }
}

export default oak
