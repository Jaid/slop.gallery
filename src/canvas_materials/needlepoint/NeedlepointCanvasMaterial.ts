import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {float, mix, mx_cell_noise_vec3, texture, uv, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'

/** The distance between stitches at scale 1, in meters. */
export const stitchPitch = 0.005

/** Petit point: diagonal wool stitches, each taking its color from the image under it. */
export default class NeedlepointCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Needlepoint: the image worked in rows of small diagonal wool stitches, with a dark canvas peeking through between them.'
  override readonly strength = 1
  override readonly title = 'Needlepoint'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `stitches ${millimeters(stitchPitch * this.scale)} apart fade into the image at ${fades(stitchPitch, this.scale)}`,
      },
      {
        base: 'light',
        description: 'rounded wool stitches stand proud of a matte canvas, with a soft grazing sheen',
      },
      {
        base: 'texture',
        description: 'RGB sampled at each stitch’s center, returning to the unbroken image from afar',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, map, position, uvPerMeter}: CanvasSurface) {
    const grid = position.div(stitchPitch)
    const local = grid.fract().sub(0.5)
    const yarn = mx_cell_noise_vec3(vec3(grid.floor(), 3))
    // A capsule contained within its cell, running from lower left to upper right.
    const along = local.x.add(local.y).mul(Math.SQRT1_2)
    const across = local.y.sub(local.x).mul(Math.SQRT1_2)
    const distance = vec2(along.sub(along.clamp(-0.23, 0.23)), across).length()
    const stitch = distance.smoothstep(0.14, yarn.x.mul(0.03).add(0.215)).oneMinus().toVar('needlepointStitch')
    const visible = fine(stitchPitch)
    const center = grid.floor().add(0.5).mul(stitchPitch)
    const sampleAt = uv().add(center.sub(position).mul(this.scale).mul(uvPerMeter)).clamp()
    // Derivatives of the unquantized UV, not of the constant-within-each-stitch sample coordinate.
    const threadColor = texture(map, sampleAt).grad(uv().dFdx(), uv().dFdy()).rgb
    const wool = mix(threadColor.mul(0.48), threadColor.mul(yarn.y.mul(0.08).add(1.04)), stitch)
    material.colorNode = mix(image, wool, visible)
    material.normalNode = heightNormal(stitch.mul(visible).mul(yarn.z.mul(0.0002).add(0.001)))
    material.roughnessNode = mix(float(0.94), float(0.8), stitch.mul(visible))
    material.sheen = 0.32
    material.sheenColor.set('#efe6d9')
    material.sheenRoughness = 0.65
  }
}
