import type {Node} from 'three/webgpu'

import {color, float, mix, mx_noise_float, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {floorBand, floorCoordinates, floorRandom} from './surface.ts'

/** A checker of alternating five-bar groups. Panels start and end on whole groups. */
const pitch = 0.112
const width = pitch * 12
const depth = pitch * 8
const jointHalfWidth = 0.0018
const barSpacing = 0.0108
const barHalfWidth = 0.0041
/** Short sweeping scratches from grit dragged over the plate, sparse and visible only up close. */
function scratches(point: Node<'vec2'>, footprint: Node<'float'>) {
  const size = 0.16
  const grid = point.div(size).toVar('steelScratchGrid')
  const cell = grid.floor().toVar('steelScratchCell')
  const placement = vec2(floorRandom(cell, 30_539), floorRandom(cell, 9749)).sub(0.5).mul(0.045)
  const local = grid.fract().sub(0.5).mul(size).sub(placement).toVar('steelScratchLocal')
  const direction = floorRandom(cell, 13_573).sub(0.5).mul(1.36)
  const trail = local.x.add(local.y.mul(direction)).add(local.y.mul(local.y).mul(3.1))
  const end = local.y.abs().smoothstep(0.012, floorRandom(cell, 41_717).mul(0.039).add(0.018)).oneMinus()
  return floorBand(trail, 0.00027, footprint).mul(end).mul(visibleDetail(footprint, 0.012)).mul(floorRandom(cell, 34_183).smoothstep(0.43, 0.91))
}

/** Blued steel tread plate with scuffed raised bars, flush slotted screws and dark oxide in the joints. */
export default class SteelTreadPlateMaterial extends MeshStandardNodeMaterial {
  constructor(origin: readonly [number, number]) {
    super({
      name: 'steel-tread-plate',
      color: 0xFF_FF_FF,
      roughness: 0.6,
      envMapIntensity: 0,
    })
    const {point, footprint} = floorCoordinates(origin)
    const row = point.y.div(depth).floor()
    const shifted = point.x.add(row.mul(0.5).fract().mul(width))
    const panel = vec2(shifted.div(width), point.y.div(depth)).toVar('steelPanel')
    const edgeDistances = panel.fract().sub(0.5).abs().oneMinus().sub(0.5).mul(vec2(width, depth)).toVar('steelEdges')
    const edge = edgeDistances.x.min(edgeDistances.y)
    const seam = floorBand(edge, jointHalfWidth, footprint).toVar('steelSeam')
    const groove = edge.smoothstep(jointHalfWidth, 0.006).oneMinus().mul(visibleDetail(footprint, 0.023)).toVar('steelGroove')
    const treads = point.div(pitch).toVar('steelTreads')
    const cell = treads.floor()
    const turn = cell.x.add(cell.y).mul(0.5).fract().mul(-4).add(1)
    const local = treads.fract().sub(0.5).mul(pitch).toVar('steelLocal')
    const along = local.x.add(local.y.mul(turn)).mul(Math.SQRT1_2)
    const across = local.y.sub(local.x.mul(turn)).mul(Math.SQRT1_2)
    // The furthest two bars are a little shorter, so an entire five-bar group has clipped corners.
    const bar = across.div(barSpacing).round().clamp(-2, 2).toVar('steelBar')
    const tip = along.abs().sub(0.015).add(bar.abs().mul(0.0012)).max(0).mul(0.37)
    const barEdge = vec2(tip, across.sub(bar.mul(barSpacing))).length().sub(barHalfWidth).toVar('steelBarEdge')
    const clustered = visibleDetail(footprint, pitch * 0.49)
    // A broad pixel must not shade as a solid bar. Integrate the thin strips, then fade the whole repeat to its mean coverage.
    const barFace = mix(float(0.13), floorBand(barEdge.add(barHalfWidth), barHalfWidth, footprint), clustered).toVar('steelBarFace')
    const pressed = barEdge.smoothstep(-0.0036, 0).oneMinus().mul(visibleDetail(footprint, 0.018)).toVar('steelPressed')
    // One countersunk screw at each corner, just clear of the ends of the pressed bars.
    const screw = edgeDistances.sub(0.024).toVar('steelScrew')
    const screwRadius = screw.length().toVar('steelScrewRadius')
    const screwFace = insideBy(screwRadius.sub(0.0065), footprint).mul(visibleDetail(footprint, 0.04)).toVar('steelScrewFace')
    const screwRim = floorBand(screwRadius.sub(0.0062), 0.00065, footprint).mul(visibleDetail(footprint, 0.025)).toVar('steelScrewRim')
    const slot = vec2(screw.x.add(screw.y), screw.x.sub(screw.y)).abs().mul(Math.SQRT1_2).sub(vec2(0.0044, 0.00085))
    const slotted = insideBy(slot.x.max(slot.y), footprint).mul(screwFace).toVar('steelSlotted')
    const millScale = mx_noise_float(point.mul(12)).toVar('steelMillScale')
    const mottled = mx_noise_float(point.mul(73)).mul(visibleDetail(footprint, 0.016)).toVar('steelMottling')
    const abrasion = mx_noise_float(point.mul(vec2(170, 21))).mul(visibleDetail(footprint, 0.009)).toVar('steelAbrasion')
    const marking = scratches(point, footprint).toVar('steelMarking')
    const tone = floorRandom(panel.floor(), 87_509).mul(0.39).add(millScale.mul(0.31)).add(0.34).clamp()
    const steel = mix(color(0x36_44_50), color(0x68_76_7F), tone).mul(mottled.mul(0.2).add(1))
    const oxidation = millScale.add(mx_noise_float(point.mul(2.7)).mul(0.5)).smoothstep(-0.09, 0.52).mul(edge.smoothstep(0.006, 0.082).oneMinus()).mul(0.66)
    const blued = mix(steel, color(0x73_56_43).mul(mottled.mul(0.51).add(1)), oxidation)
    const scuff = abrasion.mul(0.25).add(millScale.mul(0.24)).add(0.54).mul(barFace)
    const darkLip = barEdge.smoothstep(0, 0.003).oneMinus().sub(pressed).max(0).mul(visibleDetail(footprint, 0.02))
    const plate = mix(blued, color(0x87_95_9C), scuff.max(marking.mul(0.54))).mul(darkLip.mul(-0.12).add(1))
    const hardware = mix(mix(plate, color(0x72_7A_7E), screwFace), color(0x2B_2E_33), screwRim.max(slotted))
    this.colorNode = mix(hardware.mul(groove.mul(-0.19).add(1)), color(0x24_28_2E), seam)
    const roughness = float(0.61).add(oxidation.mul(0.16)).add(seam.mul(0.17)).sub(barFace.mul(0.13)).add(mottled.mul(oxidation.mul(0.3).add(0.1))).sub(marking.mul(0.12))
    this.roughnessNode = roughness
    this.metalnessNode = float(0.49).add(barFace.mul(0.19)).sub(oxidation.mul(0.27)).sub(seam.mul(0.43)).clamp()
    // The oxidized, embossed plate takes satin highlights from the lamps but is not a screen-space mirror.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
    this.normalNode = heightNormal(pressed.mul(0.00122).sub(groove.mul(0.00076)).sub(screwRim.mul(0.00028)).sub(slotted.mul(0.00042)).sub(marking.mul(0.00004)).add(mottled.mul(0.000095)).add(abrasion.mul(scuff).mul(0.000065)))
  }
}
