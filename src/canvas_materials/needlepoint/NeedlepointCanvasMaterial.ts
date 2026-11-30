import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {mix, mx_cell_noise_vec3, uv, vec2, vec3} from 'three/tsl'

import {insideBy, slopeNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import sampleCanvas from '../lib/sampleCanvas.ts'

const pitch = 0.0085
// Both radii are shares of a cell. The diagonally rotated thread fits entirely inside it.
const length = 0.57
const width = 0.31
const loft = 0.00072
const tau = 2 * Math.PI

/** Rows of slanting tent stitches, dyed from the picture, with the ground visible between stitches. */
export default class NeedlepointCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Needlepoint: slanting silk stitches alternate in direction, each made of twisted plies over a darker ground.'
  override readonly strength = 0.85
  override readonly title = 'Needlepoint'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `the plies merge first, then individual stitches fade into the image’s continuous color at ${fades(pitch, this.scale)}`,
      },
      {
        base: 'light',
        description: `raised silk stitches ${millimeters(pitch * this.scale)} apart catch a soft sheen; their backing is flatter and matte`,
      },
      {
        base: 'texture',
        description: 'each stitch takes its dye from the average RGB at its center',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    const {fine, footprint, image, position, uvPerMeter} = surface
    const point = position.div(pitch).toVar('stitchPoint')
    // Stagger the rows and reverse their slant to catch the light in alternating bands. The flatter sides of a superellipse keep the floss straight except where it dives through the canvas.
    const row = point.y.round()
    const alternate = row.sub(row.mul(0.5).floor().mul(2)).toVar('stitchAlternate')
    const offset = alternate.mul(0.5)
    const column = point.x.sub(offset).round()
    const local = point.sub(vec2(column.add(offset), row)).toVar('stitchLocal')
    const slant = alternate.mul(-2 * Math.SQRT1_2).add(Math.SQRT1_2)
    const along = vec2(slant, Math.SQRT1_2)
    const across = vec2(-Math.SQRT1_2, slant)
    const axes = vec2(local.dot(along).div(length), local.dot(across).div(width)).toVar('stitchAxes')
    const radiusSquared = axes.x.pow4().add(axes.y.mul(axes.y)).toVar('stitchRadiusSquared')
    const detail = fine(pitch)
    const thread = insideBy(radiusSquared.sqrt().sub(1), footprint.div(this.scale * pitch * width)).toVar('stitchThread')
    const crown = radiusSquared.oneMinus().max(0).toVar('stitchCrown')
    const twistDirection = vec2(0.39, 1.66)
    const variation = mx_cell_noise_vec3(vec3(column, row, 0)).toVar('stitchVariation')
    const twist = axes.dot(twistDirection).add(variation.x).mul(tau).toVar('stitchTwist')
    const plyDetail = fine(pitch * width / 1.66)
    const plies = twist.cos().mul(plyDetail).toVar('stitchPlies')
    const dyeUV = uv().sub(local.mul(pitch * this.scale).mul(uvPerMeter))
    const dye = sampleCanvas(surface, dyeUV, pitch * this.scale).mul(variation.y.mul(0.19).add(0.96)).toVar('stitchDye')
    const ground = dye.mul(0.54).add(vec3(0.012, 0.008, 0.006))
    const yarn = dye.mul(plies.mul(0.17).add(1.1)).add(vec3(0.006, 0.0045, 0.004))
    const color = mix(image, mix(ground, yarn, thread), detail).toVar('stitchColor')
    material.colorNode = color
    // Exact derivatives of loft·(1 − r²)^1.5 with a small twist in the height. The slope is zero at every cell edge.
    const twists = 0.15
    const twistHeight = plies.mul(twists).add(1)
    const crownSlope = vec2(axes.x.pow3().mul(2), axes.y).mul(crown.sqrt()).mul(twistHeight).mul(-3)
    const plySlope = twistDirection.mul(twist.sin()).mul(crown.pow(1.5)).mul(plyDetail).mul(-twists * tau)
    const slopeAxes = crownSlope.add(plySlope).mul(loft / pitch).mul(detail).toVar('stitchSlopeAxes')
    material.normalNode = slopeNormal(along.mul(slopeAxes.x.div(length)).add(across.mul(slopeAxes.y.div(width))))
    material.roughnessNode = thread.mul(detail).mul(-0.21).add(0.89)
    material.specularIntensity = 0.43
    material.sheenNode = color.mul(0.35).add(0.015).mul(thread.mul(detail).mul(0.84).add(0.16))
    material.sheenRoughness = 0.43
  }
}
