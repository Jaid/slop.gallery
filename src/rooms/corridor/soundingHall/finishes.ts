import type {Node} from 'three/webgpu'

import {atan, color, float, mix, mx_noise_float, positionWorld, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import corridor, {soundingArches, soundingHall, soundingPitch} from '#src/lib/gallery/corridor.ts'
import {heightNormal, inside, line, visibleDetail} from '#src/lib/materials/filters.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'

const x = positionWorld.x.sub(corridor.center[0])
const y = positionWorld.y.sub(corridor.floorY)
const along = positionWorld.z.sub(soundingArches[0])
const dive = along.div(soundingPitch * soundingHall.bays).clamp()
const bay = along.div(soundingPitch).fract().sub(0.5).mul(soundingPitch)
type Scalar = Node<'float'>
const repeat = (v: Scalar) => float(0.5).sub(v.fract().sub(0.5).abs())

export function wallFinish() {
  const row = y.div(0.19)
  const tile = vec2(along.div(0.38).add(row.floor().mod(2).mul(0.5)), row)
  const edge = repeat(tile.x).mul(0.38).min(repeat(tile.y).mul(0.19))
  const grout = line(edge, 0.0025)
  const firing = mx_noise_float(tile.floor().mul(2.27)).mul(0.095).add(0.99)
  const dado = inside(y.sub(0.64))
  const body = mix(color(0xA6_C8_BC), color(0x68_96_9C), dive)
  let glaze = mix(body, color(0x15_50_51), dado)
  // A continuous transfer-printed wave crest above the dado. A second band just under the spring ties the two sides together.
  const wave = along.mul(4.5).sin().mul(0.045)
  glaze = mix(glaze, color(0x31_78_75), line(y.sub(0.776).sub(wave), 0.016).max(line(y.sub(2.52).add(wave), 0.021)))
  glaze = mix(glaze, color(0xBE_A3_6A), line(y.sub(0.88), 0.012).max(line(y.sub(2.41), 0.014)))
  const material = lightIndoors(new MeshStandardNodeMaterial({envMapIntensity: 0.32}))
  const contact = y.smoothstep(0, 0.16).mul(0.24).add(0.76).mul(repeat(along.div(soundingPitch)).mul(soundingPitch).smoothstep(0.12, 0.19).mul(0.15).add(0.85))
  material.colorNode = mix(glaze.mul(firing), color(0x54_6A_66), grout.mul(0.65)).mul(contact)
  // The glaze rounds into the recessed mortar over the last centimeter of each tile.
  material.normalNode = heightNormal(edge.smoothstep(0.0025, 0.012).mul(0.002))
  material.roughnessNode = grout.mul(0.31).add(0.53)
  return material
}

export function mosaicFinish() {
  const across = x.abs()
  const stone = mix(color(0xC9_BD_9D), color(0xAD_BF_B8), dive)
  let field = mix(stone, color(0x23_56_56), inside(float(1.38).sub(across)))
  const stripe = line(across.sub(1.36), 0.018).max(line(across.sub(1.66), 0.025))
  field = mix(field, color(0xC1_99_55), stripe)
  // A brass sounding line connects the six compass roses, with half-meter divisions.
  const ticks = line(repeat(along.mul(2)).mul(0.5), 0.014).mul(inside(across.sub(0.095)))
  field = mix(field, color(0x44_74_73), ticks.max(line(x, 0.018)))
  const p = vec2(x, bay)
  const r = p.length()
  const angle = atan(p.y, p.x)
  field = mix(field, color(0x17_3E_46), inside(r.sub(0.93)))
  field = mix(field, color(0xD0_A7_6A), line(r.sub(0.9), 0.014).max(line(r.sub(0.78), 0.007)))
  // Fold into eight compass points. One side of each is lapis and the other mother-of-pearl.
  const wedge = angle.div(Math.PI / 4).add(0.5)
  const a = wedge.fract().sub(0.5).mul(Math.PI / 4)
  const reach = mix(float(0.58), float(0.84), wedge.floor().mod(2).abs().oneMinus())
  const point = inside(a.cos().mul(r).div(reach).add(a.sin().abs().mul(r).div(0.11)).sub(1))
  field = mix(field, mix(color(0x72_A5_9D), color(0xF1_DF_AE), a.step(0)), point)
  field = mix(field, color(0xCF_AA_60), inside(r.sub(0.087)))
  // A real change of flooring at the elbows: a dark stone threshold inlaid with a brass strip, level with the boards.
  const end = positionWorld.z.sub(soundingHall.north).min(float(soundingHall.south).sub(positionWorld.z))
  field = mix(field, color(0x24_4D_50), inside(end.sub(0.2)))
  field = mix(field, color(0xC8_A1_68), line(end.sub(0.11), 0.016))
  const tessera = vec2(along.add(x), along.sub(x)).div(0.095)
  const joint = line(repeat(tessera.x), 0.023).max(line(repeat(tessera.y), 0.023))
  const material = lightIndoors(new MeshStandardNodeMaterial({
    roughness: 0.57,
    envMapIntensity: 0.26,
  }))
  const fine = visibleDetail(along.fwidth().max(x.fwidth()), 0.067)
  const chips = mx_noise_float(tessera.floor().mul(1.73)).mul(0.1).sub(joint.mul(0.2))
  material.colorNode = field.mul(chips.mul(fine).add(1))
  return material
}

/** Each coffer holds a backlit, scalloped leaded-glass lens. Opaque: no transparency, second roof or lights per pane. */
export function vaultFinish() {
  const p = vec2(x.div(1.64), bay.div(soundingPitch * 0.46))
  const r = p.length()
  const angle = atan(p.x, p.y)
  // Eight lights in the first rosette, two more cut into the glass at each successive sounding.
  const pairs = along.div(soundingPitch).floor().clamp(0, soundingHall.bays - 1).add(4)
  const sector = angle.mul(pairs)
  const lobes = sector.mul(2).cos()
  const petal = r.sub(lobes.mul(0.07).add(0.57))
  const ocean = mix(color(0x48_A9_9D), color(0x47_6A_98), dive)
  const amber = mix(color(0xE4_AE_6E), color(0xF0_D6_AA), lobes.mul(0.25).add(0.5))
  const shell = mix(ocean.mul(sector.sin().mul(0.13).add(0.95)), amber, inside(petal).oneMinus())
  const spoke = line(sector.sin().mul(r), 0.024)
  const lead = spoke.max(line(petal, 0.016)).max(line(r.sub(0.82), 0.015)).max(line(r.sub(0.94), 0.015))
  const pane = mix(shell, ocean, inside(float(0.82).sub(r))).mul(mx_noise_float(positionWorld.mul(8)).mul(0.09).add(1))
  const glass = mix(mix(pane, color(0xE7_D2_A7), inside(r.sub(0.1))), color(0x51_4B_3D), lead.mul(inside(r.sub(0.1)).oneMinus()).max(line(r.sub(0.1), 0.017)))
  const mask = inside(r.sub(0.97))
  const material = lightIndoors(new MeshStandardNodeMaterial({
    roughness: 0.72,
    envMapIntensity: 0.16,
  }))
  material.colorNode = mix(color(0x37_5D_60), glass, mask)
  material.emissiveNode = glass.mul(mask).mul(0.78)
  return material
}
