import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {color, float, mx_cell_noise_vec3, mx_noise_float, vec2, vec3} from 'three/tsl'

import {insideBy, slopeNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'

const stripWidth = 0.037
const stripRatio = 4
const seamWidth = 0.00065
const bevel = 0.0018
const growthPitch = 0.008
const poreSpan = 0.0018
const rotate = (x: number, y: number) => vec2(x, y).mul(Math.SQRT1_2)

/** Herringbone veneer dyed with the picture, finished with rubbed oil. */
export default class MarquetryCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Marquetry: the picture is stained into herringbone veneer, with grain that turns at each joint and a rubbed-oil sheen.'
  override readonly strength = 0.82
  override readonly title = 'Herringbone marquetry'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `grain fades at ${fades(growthPitch, this.scale)}; filtered seams disappear once the strips are unresolved`,
      },
      {
        base: 'light',
        description: `${millimeters(stripWidth * this.scale)} wide strips have softly beveled joints and an oiled satin finish`,
      },
      {
        base: 'texture',
        description: 'RGB stains the veneer, with a little of the untreated wood’s color and grain showing through',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, footprint, image, position}: CanvasSurface) {
    const grid = vec2(position.dot(rotate(1, 1)), position.dot(rotate(-1, 1))).div(stripWidth).toVar('marquetryGrid')
    const cell = grid.floor()
    // Each diagonal of 2n cells alternates runs of n along X and n along Y.
    const step = cell.x.sub(cell.y).mod(2 * stripRatio).toVar('marquetryStep')
    const alongX = step.lessThan(stripRatio)
    const start = alongX.select(cell.sub(vec2(step, 0)), cell.sub(vec2(0, float(2 * stripRatio - 1).sub(step)))).toVar('marquetryStart')
    const local = grid.sub(start).mul(stripWidth)
    const along = alongX.select(local.x, local.y).toVar()
    const across = alongX.select(local.y, local.x).toVar()
    const side = across.min(float(stripWidth).sub(across))
    const end = along.min(float(stripRatio * stripWidth).sub(along))
    const edge = side.min(end).toVar('marquetryEdge')
    const pixel = footprint.div(this.scale).max(0.00001)
    const pieceDetail = fine(stripWidth)
    const seam = insideBy(edge.sub(pixel.max(seamWidth).mul(0.5)), pixel).mul(float(seamWidth).div(pixel).min(1)).mul(pieceDetail)
    const round = edge.div(bevel).clamp().oneMinus().mul(fine(bevel))
    const endAxis = alongX.select(rotate(1, 1), rotate(-1, 1))
    const sideAxis = alongX.select(rotate(-1, 1), rotate(1, 1))
    const outward = side.lessThan(end).select(sideAxis.mul(across.sub(stripWidth / 2).sign()), endAxis.mul(along.sub(stripRatio * stripWidth / 2).sign()))
    material.normalNode = slopeNormal(outward.mul(round).mul(-0.34))
    const board = mx_cell_noise_vec3(vec3(start, 0)).toVar('marquetryBoard')
    const bow = mx_noise_float(vec2(along.mul(15), across.mul(52)).add(board.xy.mul(16)))
    const ring = across.div(growthPitch).add(bow.mul(0.75)).add(board.z.mul(6)).mul(2 * Math.PI).cos()
    const latewood = ring.smoothstep(0.22, 0.92).sub(0.32).mul(fine(growthPitch))
    const pores = mx_noise_float(vec2(along.mul(270), across.mul(590)).add(board.y.mul(21))).mul(fine(poreSpan))
    const figure = board.x.sub(0.5).mul(0.23).add(alongX.select(0.075, -0.075)).mul(pieceDetail)
    const dyed = image.mul(color(0xF7_DA_B0)).mul(0.8).add(color(0xBC_86_50).mul(0.19))
    material.colorNode = dyed.mul(figure.sub(latewood.mul(0.27)).add(pores.mul(0.15)).add(1)).mul(seam.mul(-0.73).add(1))
    material.roughnessNode = seam.mul(0.37).add(0.43)
    material.clearcoatNode = seam.oneMinus().mul(0.28)
    material.clearcoatRoughness = 0.36
  }
}
