import type {Node} from 'three/webgpu'

import {atan, color, float, mix, mx_noise_float, vec2} from 'three/tsl'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'
import PlanarMirrorMaterial from '#src/lib/materials/PlanarMirrorMaterial.ts'

import {floorBand, floorCoordinates, floorRandom} from './surface.ts'

const repeat = 1.32
const tessera = 0.106
/** Radii of the concentric inlays, from the porphyry disk out to the outer ring, in meters. */
const rings = [0.243, 0.267, 0.296, 0.476, 0.501, 0.553] as const
/** Inradii of the interstitial diamonds, in meters. */
const diamonds = [0.037, 0.133, 0.162] as const
const groutHalfWidth = 0.0013
const rimChips = 32
/** Angular pink and cream feldspar inclusions, each well within its own cell. */
function feldspar(point: Node<'vec2'>, footprint: Node<'float'>) {
  const frequency = 156
  const grid = point.mul(frequency)
  const cell = grid.floor().toVar('porphyryCell')
  const size = floorRandom(cell, 65_117).mul(0.135).add(0.095)
  const local = grid.fract().sub(0.5).add(vec2(floorRandom(cell, 11_921), floorRandom(cell, 24_017)).sub(0.5).mul(0.28)).toVar('porphyryLocal')
  const turn = floorRandom(cell, 5377).sub(0.5).mul(1.5)
  const crystal = vec2(local.x.add(local.y.mul(turn)), local.y.sub(local.x.mul(turn))).abs().toVar('porphyryCrystal')
  const edge = crystal.x.max(crystal.y.mul(1.45)).max(crystal.x.add(crystal.y).mul(0.82)).sub(size)
  return insideBy(edge.div(frequency), footprint).mul(visibleDetail(footprint, 0.0065)).mul(floorRandom(cell, 33_229).smoothstep(0.05, 0.85))
}

/** Porphyry disks, green and ivory compass roses and small diamonds set into a field of limestone tesserae. */
export default class CosmatiMosaicMaterial extends PlanarMirrorMaterial {
  constructor(origin: readonly [number, number], reflections: boolean) {
    const {point, footprint} = floorCoordinates(origin)
    const coordinates = point.div(repeat).toVar('cosmatiCoordinates')
    const grid = coordinates.add(0.5)
    const medallionId = grid.floor().toVar('cosmatiMedallionId')
    const center = grid.fract().sub(0.5).mul(repeat).toVar('cosmatiCenter')
    // Alternate the direction of the compass by half a point. The little diamonds sit between every four disks.
    const turn = medallionId.x.add(medallionId.y).mul(0.5).fract().mul(2)
    const cos = mix(float(1), float(Math.cos(Math.PI / 8)), turn)
    const sin = turn.mul(Math.sin(Math.PI / 8))
    const turned = vec2(center.x.mul(cos).sub(center.y.mul(sin)), center.y.mul(cos).add(center.x.mul(sin))).toVar('cosmatiTurned')
    const local = turned.abs().toVar('cosmatiLocal')
    const wear = mx_noise_float(point.mul(64)).toVar('cosmatiWear')
    const radius = center.length().add(wear.mul(0.0009)).toVar('cosmatiRadius')
    const between = coordinates.fract().sub(0.5).abs().toVar('cosmatiBetween')
    const diamond = between.x.add(between.y).mul(repeat * Math.SQRT1_2).add(wear.mul(0.0009)).toVar('cosmatiDiamond')
    const [disk, innerThread, collar, star, outerThread, rim] = rings.map(edge => insideBy(radius.sub(edge), footprint).toVar())
    const [diamondHeart, diamondFace, diamondRim] = diamonds.map(edge => insideBy(diamond.sub(edge), footprint).toVar())
    const starBand = star.sub(collar).toVar('cosmatiStarBand')
    const field = rim.max(diamondRim).oneMinus().toVar('cosmatiField')
    // Fold the octants onto one sector for the triangular inlays. The angle is only used to index the cut pieces and divide the outer ring.
    const along = local.x.max(local.y).max(local.x.add(local.y).mul(Math.SQRT1_2))
    const across = local.x.min(local.y).min(local.x.sub(local.y).abs().mul(Math.SQRT1_2)).toVar('cosmatiAcross')
    const petalEdge = along.sub(0.466).mul(0.48).add(across).add(wear.mul(0.001)).toVar('cosmatiPetalEdge')
    const petal = insideBy(petalEdge, footprint).toVar('cosmatiPetal')
    // Shift the angle away from its undefined point at the disk’s center, which doesn’t use the sectors.
    const angle = atan(turned.y, turned.x.add(0.000001)).div(Math.PI / 4).toVar('cosmatiAngle')
    const petalPhase = angle.add(0.5).fract().sub(0.5).mul(radius.mul(Math.PI / 4))
    const arc = angle.mul(rimChips / 8).add(rimChips / 2).toVar('cosmatiArc')
    const arcDistance = arc.fract().sub(0.5).abs().oneMinus().sub(0.5).mul(radius.mul(2 * Math.PI / rimChips))
    const stones = vec2(point.x.add(point.y), point.x.sub(point.y)).mul(Math.SQRT1_2 / tessera).add(wear.mul(0.009)).toVar('cosmatiFieldStones')
    const localStone = stones.fract().sub(0.5).abs()
    const fieldEdge = float(0.5).sub(localStone.x.max(localStone.y)).mul(tessera)
    const fieldDetail = visibleDetail(footprint, tessera)
    const ringEdge = rings.map(edge => radius.sub(edge).abs()).reduce((near, edge) => near.min(edge))
    const diamondEdge = diamonds.map(edge => diamond.sub(edge).abs()).reduce((near, edge) => near.min(edge))
    const grout = floorBand(ringEdge.min(diamondEdge), groutHalfWidth, footprint)
      .max(floorBand(petalEdge.mul(0.9), groutHalfWidth, footprint).mul(starBand))
      .max(floorBand(across, 0.0008, footprint).mul(starBand).mul(petal))
      .max(floorBand(arcDistance, groutHalfWidth, footprint).mul(rim.sub(outerThread)))
      .max(floorBand(fieldEdge, groutHalfWidth, footprint).mul(field).mul(fieldDetail)).toVar('cosmatiGrout')
    super(null, {
      color: 0xFF_FF_FF,
      roughness: 0.4,
      reflection: reflections ? {
        strength: 0.024,
        grazingStrength: 0.19,
        loss: 2.5,
        mask: grout.oneMinus().mul(mix(float(0.25), float(1), disk.max(diamondFace).max(starBand.mul(petal.oneMinus())))),
      } : undefined,
    })
    this.name = 'cosmati-mosaic'
    const fieldCut = floorRandom(stones.floor(), 38_987)
    const medallionCut = floorRandom(medallionId, 45_391)
    const diamondCut = floorRandom(coordinates.floor(), 54_869)
    const segmentCut = floorRandom(vec2(medallionId.x.mul(rimChips).add(arc.floor().mod(rimChips)), medallionId.y), 90_163)
    const greenCut = floorRandom(vec2(medallionId.x.mul(8).add(angle.floor().add(8).mod(8)), medallionId.y), 16_663)
    const bodyCut = mix(medallionCut, diamondCut, diamondRim).toVar('cosmatiBodyCut')
    const stone = point.add(vec2(bodyCut.mul(39), bodyCut.mul(79))).toVar('cosmatiStonePoint')
    const patina = mx_noise_float(point.mul(1.37)).toVar('cosmatiPatina')
    const clouds = mx_noise_float(stone.mul(8.3)).toVar('cosmatiClouds')
    const pores = wear.mul(visibleDetail(footprint, 0.019)).toVar('cosmatiPores')
    const serpentinePoint = point.add(vec2(greenCut.mul(37), greenCut.mul(61)))
    const fracture = mx_noise_float(serpentinePoint.mul(vec2(3.3, 12)).add(clouds.mul(0.35))).abs().toVar('cosmatiFracture')
    const vein = fracture.smoothstep(0.017, 0.11).oneMinus().mul(visibleDetail(footprint, 0.036))
    const limestone = mix(color(0xA9_98_7B), color(0xE3_D4_B5), fieldCut.sub(0.5).mul(fieldDetail).add(patina.mul(0.24)).add(0.55).clamp())
    const ivory = color(0xE7_D7_B4).mul(clouds.mul(0.15).add(1))
    const porphyry = mix(mix(color(0x4B_26_35), color(0x8D_47_49), bodyCut.mul(0.68).add(clouds.mul(0.3)).add(0.13).clamp()), color(0xE6_BE_AB), feldspar(stone, footprint).mul(0.61))
    const greenBody = mix(color(0x1C_3D_36), color(0x80_92_64), greenCut.mul(0.25).add(vein.mul(0.39)).add(clouds.mul(0.25)).add(0.08).clamp())
    const quartz = fracture.smoothstep(0.004, 0.043).oneMinus().mul(visibleDetail(footprint, 0.014)).mul(clouds.smoothstep(-0.17, 0.32))
    const serpentine = mix(greenBody, color(0xBC_BC_90), quartz.mul(0.43))
    const ochre = color(0xB2_8B_54).mul(clouds.mul(0.17).add(1))
    const dark = color(0x36_34_34).mul(clouds.mul(0.21).add(1))
    const border = mix(color(0x26_4A_3D), color(0xAC_96_67), segmentCut.smoothstep(0.17, 0.84)).mul(clouds.mul(0.24).add(1))
    const petalStone = ivory.mul(mix(float(0.85), float(1), insideBy(petalPhase, footprint)))
    const compass = mix(serpentine, petalStone, petal)
    const outer = mix(mix(border, ochre, outerThread), compass, star)
    const inner = mix(mix(outer, dark, collar), ivory, innerThread)
    const medallion = mix(inner, porphyry, disk)
    const diamondInlay = mix(mix(dark, porphyry, diamondFace), ochre, diamondHeart)
    const pattern = mix(mix(limestone, medallion, rim), diamondInlay, diamondRim).mul(pores.mul(0.1).add(patina.mul(0.08)).add(1))
    this.colorNode = mix(color(0x9C_86_6D), mix(pattern, color(0x6D_60_50).mul(pores.mul(0.21).add(1)), grout.mul(0.86)), visibleDetail(footprint, repeat))
    const polish = disk.max(diamondFace).max(starBand.mul(petal.oneMinus()))
    const surfaceRoughness = float(0.46).add(field.mul(0.1)).sub(polish.mul(0.13)).add(patina.mul(0.09))
    this.roughnessNode = mix(surfaceRoughness, float(0.8), grout)
    // Hard stones finish smoother than limestone. Mortar lies just below the stone faces.
    const relief = pores.mul(0.000018).mul(field.mul(3).add(1)).add(patina.mul(0.00015)).sub(grout.mul(0.00036).mul(visibleDetail(footprint, 0.014)))
    this.normalNode = heightNormal(relief)
  }
}
