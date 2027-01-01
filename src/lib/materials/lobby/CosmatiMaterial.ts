import type {Node} from 'three/webgpu'

import {atan, color, float, mix, select, vec2} from 'three/tsl'

import {insideBy, visibleDetail} from '../filters.ts'
import {repeat} from '../sdf.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import grain from './grain.ts'
import layout, {course} from './layout.ts'
import LobbyFinish from './LobbyFinish.ts'

type Float = Node<'float'>

/** Two ivory ribbons wound round alternating disks of porphyry and lapis. Each leaves a disk on the tangent, runs straight to the next and passes over its partner on the way. */
function guilloche(x: Float, y: Float, pixel: Float) {
  const pitch = 0.8
  const radius = 0.231
  const sine = 2 * radius / pitch
  const cosine = Math.sqrt(1 - sine ** 2)
  const u = repeat(x, pitch)
  const v = y.abs()
  const r = vec2(u, y).length()
  const along = u.abs().mul(cosine).sub(v.mul(sine))
  const straight = u.abs().sub(pitch / 2).mul(sine)
  const bend = r.sub(radius)
  const strand = select(along.lessThan(0), bend, straight.add(v.mul(cosine))).abs()
  // At a crossing draw the full width of the upper ribbon, including the dark joint along each edge.
  const bridge = straight.add(y.mul(u.sign()).mul(cosine)).abs()
  const overlap = bandBy(bridge, 0.051, pixel).mul(u.abs().smoothstep(0.2, 0.245))
  const woven = (at: number, half: number) => mix(bandBy(strand.sub(at), half, pixel), bandBy(bridge.sub(at), half, pixel), overlap)
  const ring = bandBy(strand, 0.051, pixel).max(overlap)
  const braid = woven(0, 0.042)
  const wire = woven(0.027, 0.0045)
  const lapis = color(0x24_4A_76)
  const red = color(0x91_32_29)
  const ivory = color(0xFA_E5_B9)
  const dark = color(0x12_25_23)
  const stone = mix(red, lapis, x.div(pitch).round().mod(2))
  // Eight-pointed stars, each ray split along its ridge like two cuts of a differently colored stone.
  const a = u.abs().max(v)
  const b = u.abs().min(v)
  const spoke = a.max(a.add(b).mul(Math.SQRT1_2))
  const across = b.min(a.sub(b).mul(Math.SQRT1_2))
  const star = spoke.add(across.mul(2.23)).sub(0.139).mul(0.41)
  const light = atan(y, u).mul(8).sin().smoothstep(-0.15, 0.15)
  const ray = mix(color(0xC2_82_46), ivory, light)
  const heart = insideBy(r.sub(0.032), pixel)
  const petals = mix(stone, ray, insideBy(star, pixel))
  const disk = mix(petals, dark, heart)
  const rim = bandBy(r.sub(0.159), 0.006, pixel).max(bandBy(r.sub(0.035), 0.006, pixel))
  // Glass tesserae laid point to point in the spandrels.
  const tessera = repeat(x, 0.08).abs().add(repeat(y, 0.08).abs()).sub(0.026)
  // Only keep whole diamonds outside the weave. The corners clear the nearest tangent by the radius of a chip.
  const center = vec2(u, y).div(0.08).round().abs().mul(0.08)
  const clear = center.x.mul(sine).add(center.y.mul(cosine)).greaterThan(radius + 0.077)
  const chips = insideBy(tessera, pixel).mul(float(clear)).mul(visibleDetail(pixel, 0.085))
  const bed = mix(color(0x17_48_3E), color(0x5D_A1_8D), chips)
  const ground = mix(bed, disk, insideBy(r.sub(0.164), pixel))
  const face = mix(mix(ground, dark, ring), ivory, braid)
  return {
    face: face.mul(woven(0, 0.013).mul(-0.29).add(1)),
    gold: wire.max(rim),
    cut: ring.sub(braid).max(bandBy(star, 0.002, pixel)).max(chips.mul(0.28)).max(bandBy(r.sub(0.169), 0.003, pixel)),
  }
}

/** Honey onyx, bookmatched, with twin courses of Cosmatesque inlay and stepped surrounds that follow the doors, windows and rose. */
export default class CosmatiMaterial extends LobbyFinish {
  constructor() {
    super('Cosmati', 0.347)
    const {p, pixel, width, casing, corner, edge, normal} = layout()
    const {cloud, flow, grit, slope} = grain(p)
    const {x, y} = p
    const dy = y.sub(2.65).abs()
    const frieze = dy.sub(2.02)
    const {phase, distance} = course(0.8, 0.238, 0.128)
    const {face, cut, gold} = guilloche(phase.mul(0.8), frieze, pixel)
    const ribbon = bandBy(frieze, 0.289, width.y)
    // Alternate clear and amber beds with a little iron staining at the edge of each translucent layer.
    const u = repeat(x, 3.2).abs()
    const rake = x.div(3.2).round().mul(37).sin().mul(0.85)
    const drift = y.mul(1.15).add(u.mul(rake)).add(cloud.mul(1.47)).add(flow.mul(0.52))
    const lens = drift.add(drift.mul(1.38).sin().mul(0.43)).add(grit.mul(0.034))
    const amber = lens.mul(6).sin().mul(0.5).add(0.5)
    const iron = bandBy(amber.sub(0.09), 0.034, amber.fwidth().max(0.045)).mul(visibleDetail(pixel, 0.065))
    const pale = mix(color(0xFF_F3_D4), color(0xE2_B3_76), amber.mul(0.37).add(cloud.mul(0.62)).add(iron.mul(0.38)).clamp())
    const seam = bandBy(u, 0.002, width.x).max(bandBy(u.sub(1.6), 0.002, width.x))
    const backing = color(0x1B_3C_38).mul(cloud.mul(0.83).add(flow.mul(0.68)).add(1))
    // The ribbons pass behind the returns of the moldings, not over the entrance or up into the lunette.
    const frame = casing.min(corner.add(0.11))
    const border = frame.sub(0.238)
    const panel = border.min(select(y.lessThan(5.22), float(1.608).sub(dy), float(9)))
    const span = panel.fwidth().max(0.00001)
    const open = insideBy(panel.negate(), span)
    const inset = insideBy(distance.negate(), width.x)
    const frill = ribbon.mul(inset)
    const inner = mix(backing, pale.mul(seam.mul(-0.42).add(1)), open)
    const band = mix(inner, face, frill)
    const stripe = bandBy(panel.add(0.043), 0.042, span)
    const collar = bandBy(frame.sub(0.081), 0.036, frame.fwidth())
    const rim = mix(band, color(0xBE_83_5C), collar)
    const stone = mix(rim, color(0x72_9D_85), stripe).mul(flow.mul(0.31).add(grit.mul(0.205)).add(1))
    const wire = bandBy(panel.add(0.045), 0.01, span).max(bandBy(panel.sub(0.031), 0.005, span))
    const bead = bandBy(frame.sub(0.081), 0.012, frame.fwidth())
    const ends = bandBy(distance, 0.01, width.x).mul(bandBy(frieze, 0.31, width.y))
    const inlay = gold.mul(frill).max(wire).max(bead).max(ends).max(bandBy(frieze.abs().sub(0.301), 0.009, width.y).mul(inset))
    const groove = cut.mul(frill).max(bandBy(panel, 0.008, span)).max(seam.mul(open)).mul(inlay.oneMinus())
    const shade = edge.smoothstep(0, 0.117).mul(0.31).add(0.69)
    const metal = color(0xFF_CF_69).mul(grit.mul(0.32).add(1))
    this.colorNode = mix(stone.mul(groove.mul(-0.58).add(1)), metal, inlay).mul(shade)
    this.metalnessNode = inlay.mul(0.53)
    this.roughnessNode = open.mul(0.072).add(0.302).add(groove.mul(0.19)).add(grit.mul(0.141)).sub(inlay.mul(0.075)).clamp(0.218, 0.8)
    const relief = stripe.mul(0.0036).add(collar.mul(0.003)).add(bead.mul(0.002)).sub(groove.mul(0.00092)).add(inlay.mul(0.00114))
    this.normalNode = normal(slope.mul(0.074), relief.mul(visibleDetail(pixel, 0.05)))
  }
}
