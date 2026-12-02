import type {Node} from 'three/webgpu'

import {color, float, hash, max, mix, mx_noise_float, normalWorldGeometry, positionWorld, uv, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {corridorHall} from '#src/lib/gallery/corridorHall.ts'
import {inside, line, visibleDetail, worldNormalToView} from '#src/lib/materials/filters.ts'
import GrainedWoodMaterial from '#src/lib/materials/GrainedWoodMaterial.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'

type BoardLayout = {
  length?: number
  seed: number
  tone: readonly [dark: number, light: number, seam: number]
  width: number
}

const cedar: BoardLayout = {
  width: 0.171,
  length: 3.4,
  seed: 754,
  tone: [0x72_50_3A, 0xAF_80_57, 0x3C_2A_23],
}
const oak: BoardLayout = {
  width: 0.207,
  seed: 872,
  tone: [0x58_38_29, 0x8C_63_46, 0x32_21_18],
}
const deck: BoardLayout = {
  width: 0.223,
  length: 2.8,
  seed: 979,
  tone: [0x6D_49_34, 0x9F_73_50, 0x3F_29_1F],
}
/** A single grain field and filtered joints for the surfaces that fill the view here. No texture, normal map or mirror pass. */
function boards(along: Node<'float'>, across: Node<'float'>, {width, length, seed, tone: [dark, light, seam]}: BoardLayout) {
  const row = across.div(width)
  const seedRow = row.floor().add(seed)
  const v = row.fract().sub(0.5).mul(width).toVar()
  const edge = float(width / 2).sub(v.abs())
  const shifted = length ? along.add(hash(seedRow).mul(length)).div(length) : along
  const piece = length ? seedRow.mul(57).add(shifted.floor()) : seedRow
  const tone = hash(piece).toVar()
  const joints = length ? line(edge, 0.0016).max(line(float(0.5).sub(shifted.fract().sub(0.5).abs()).mul(length), 0.0015)) : line(edge, 0.0016)
  // Longitudinal figure bends thin growth rings without requiring a second high-frequency noise field.
  const bend = mx_noise_float(vec2(along.mul(0.95), v.mul(15).add(tone.mul(37))))
  const phase = v.mul(165).add(bend.mul(4.5)).toVar()
  const rings = mix(phase.sin().mul(0.5).add(0.5).pow(4), float(0.27), phase.fwidth().smoothstep(0.8, 2.4)).toVar()
  const heart = mix(color(dark), color(light), tone.mul(0.67).add(bend.mul(0.23)).add(0.18))
  // Fine open pores follow the fibers. Fade them against the pixel’s cross-grain footprint on distant boards.
  const pores = mx_noise_float(vec2(along.mul(5.6), v.mul(345).add(tone.mul(19))))
    .mul(visibleDetail(across.fwidth(), 0.006))
  return {
    color: mix(heart.mul(rings.mul(-0.3).add(pores.mul(0.2)).add(1.05)), color(seam), joints),
    relief: v.sign().mul(edge.smoothstep(0, 0.004).oneMinus()).mul(0.37).mul(visibleDetail(max(along.fwidth(), across.fwidth()), 0.013)),
    roughnessVariation: rings.mul(0.09).add(joints.mul(0.04)).sub(0.028),
  }
}
/** The mesh unrolls the arch in meters so the narrow cedar staves stay the same width round the curve. */
function lining(upright: boolean) {
  const roughness = upright ? 0.61 : 0.58
  const material = lightIndoors(new MeshStandardNodeMaterial({
    roughness,
    envMapIntensity: 0.24,
  }))
  const coord = uv()
  const board = boards(coord.x, coord.y, upright ? oak : cedar)
  const direction = upright ? vec3(0, 1, 0) : vec3(0, 0, 1)
  const across = upright ? vec3(0, 0, 1) : direction.cross(normalWorldGeometry)
  material.colorNode = board.color
  material.roughnessNode = board.roughnessVariation.add(roughness)
  material.normalNode = worldNormalToView(normalWorldGeometry.add(across.mul(board.relief)).normalize())
  return material
}
/** Satin deck with two dark wood margins picked out with boxwood stringing, all flush with the boards. */
function floor() {
  const roughness = 0.63
  const material = lightIndoors(new MeshStandardNodeMaterial({
    roughness,
    envMapIntensity: 0.25,
  }))
  const side = positionWorld.x.sub(corridorHall.x)
  const x = side.abs()
  const z = positionWorld.z
  const board = boards(z.sub(corridorHall.north), side, deck)
  const end = z.sub(corridorHall.north).min(float(corridorHall.south).sub(z))
  // The stringing miters across the end saddles, defining one continuous frame rather than two stripes chopped off at the elbows.
  const border = (offset: number) => x.sub(1.47 + offset).max(float(0.27 - offset).sub(end))
  const margin = inside(border(0).negate())
  const stringing = line(border(0), 0.005).max(line(border(0.072), 0.0035))
  material.colorNode = mix(mix(board.color, board.color.mul(color(0xBA_97_7A)), margin), color(0xA8_79_50), stringing.mul(0.94))
  material.roughnessNode = board.roughnessVariation.add(roughness).add(margin.mul(0.05))
  material.normalNode = worldNormalToView(normalWorldGeometry.add(vec3(board.relief, 0, 0)).normalize())
  return material
}

export default class CorridorHallMaterials {
  readonly dado = lining(true)
  readonly floor = floor()
  readonly oak = lightIndoors(new GrainedWoodMaterial({
    heartwood: [0x73_51_37, 0xB5_87_5D],
    latewood: 0x58_36_28,
  }, {
    roughness: 0.56,
    envMapIntensity: 0.65,
  }))
  readonly pins = lightIndoors(new MeshStandardNodeMaterial({
    color: 0x92_70_4A,
    roughness: 0.37,
    metalness: 0.56,
  }))
  readonly vault = lining(false)

  dispose() {
    for (const material of [this.vault, this.dado, this.oak, this.pins, this.floor]) {
      material.dispose()
    }
  }
}
