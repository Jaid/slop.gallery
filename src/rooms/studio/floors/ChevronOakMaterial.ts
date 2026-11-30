import {color, float, mix, mx_noise_float, vec2, vec3} from 'three/tsl'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import PlanarMirrorMaterial from '#src/lib/materials/PlanarMirrorMaterial.ts'

import {floorBand, floorCoordinates, floorRandom} from './surface.ts'

/** Width of one strip of mitered boards, and width of a board across its grain, in meters. */
const stripWidth = 0.49
const boardWidth = 0.107
const rowHeight = boardWidth * Math.SQRT2
const jointHalfWidth = 0.0009

/** Smoked oak cut to 45° miters, with stagger-free points and a low satin oil finish. */
export default class ChevronOakMaterial extends PlanarMirrorMaterial {
  constructor(origin: readonly [number, number], reflections: boolean) {
    const {point, footprint} = floorCoordinates(origin)
    const column = point.x.div(stripWidth)
    // Changing the slope at a strip boundary leaves the row coordinate unchanged there: both miters meet at the same point.
    const turn = column.floor().mul(0.5).fract().mul(-4).add(1)
    const fromStripCenter = column.fract().sub(0.5).mul(stripWidth).toVar('oakStripLocal')
    const row = point.y.sub(fromStripCenter.mul(turn)).div(rowHeight)
    const across = row.fract().sub(0.5).mul(boardWidth).toVar('oakAcross')
    const along = fromStripCenter.mul(Math.SQRT2).add(across.mul(turn)).toVar('oakAlong')
    const board = vec2(column.floor(), row.floor()).toVar('oakBoard')
    const edge = float(stripWidth / 2).sub(fromStripCenter.abs()).min(float(boardWidth / 2).sub(across.abs())).toVar('oakEdge')
    const joint = floorBand(edge, jointHalfWidth, footprint).toVar('oakJoint')
    super(null, {
      color: 0xFF_FF_FF,
      roughness: 0.46,
      reflection: reflections ? {
        strength: 0.026,
        grazingStrength: 0.21,
        loss: 2.8,
        mask: joint.oneMinus(),
      } : undefined,
    })
    this.name = 'chevron-oak'
    const seed = floorRandom(board, 9179).mul(93).toVar('oakSeed')
    const cut = floorRandom(board, 83_593)
    const figure = mx_noise_float(vec3(along.mul(2.9), across.mul(11), seed)).toVar('oakFigure')
    // The rings widen around the occasional pin knot, whose oval follows the grain.
    const knotCenter = vec2(floorRandom(board, 4597).sub(0.5).mul(0.4), cut.sub(0.5).mul(0.047))
    const knotDistance = vec2(along, across).sub(knotCenter).mul(vec2(0.59, 1)).length()
    const knot = floorRandom(board, 12_301).step(0.9).mul(visibleDetail(footprint, 0.04))
    const distortion = knotDistance.smoothstep(0.004, 0.033).oneMinus().mul(knot)
    const ringPhase = across.mul(685).add(figure.mul(8.5)).add(seed).add(distortion.mul(10)).toVar('oakRingPhase')
    const latewood = ringPhase.sin().mul(0.5).add(0.5).pow(4).mul(visibleDetail(footprint, 0.009)).toVar('oakLatewood')
    // Elongated vessels and shorter, cross-grain medullary rays have their own scales and finishes.
    const pore = mx_noise_float(vec3(along.mul(39), across.mul(425), seed.add(9))).smoothstep(0.03, 0.53).mul(visibleDetail(footprint, 0.004)).toVar('oakPore')
    const ray = mx_noise_float(vec3(along.mul(87), across.mul(31), seed.add(3))).smoothstep(0.17, 0.49).mul(visibleDetail(footprint, 0.014))
    const boardTone = mix(float(0.5), cut.mul(0.7).add(0.15), visibleDetail(footprint, boardWidth)).toVar('oakTone')
    const wood = mix(color(0x48_35_2C), color(0x9A_74_54), boardTone.add(figure.mul(0.32)).clamp())
    const grain = mix(wood, color(0x40_2E_23), latewood.mul(0.39)).mul(pore.mul(-0.23).add(ray.mul(cut.smoothstep(0.28, 0.78).mul(0.27).add(0.06))).add(1))
    const heart = knotDistance.smoothstep(0.003, 0.012).oneMinus().mul(knot).mul(0.74)
    const arris = edge.smoothstep(jointHalfWidth, cut.mul(0.0018).add(0.0035)).toVar('oakArris')
    const bevel = arris.oneMinus().mul(visibleDetail(footprint, 0.014)).toVar('oakBevel')
    this.colorNode = mix(mix(grain, color(0x31_21_17), heart).mul(bevel.mul(-0.15).add(1)), color(0x32_24_19), joint)
    this.roughnessNode = boardTone.mul(-0.095).add(0.48).add(latewood.mul(0.07)).add(pore.mul(0.1)).add(joint.mul(0.33))
    this.normalNode = heightNormal(bevel.mul(-0.00065).sub(pore.mul(0.00019)).sub(latewood.mul(0.00012)))
  }
}
