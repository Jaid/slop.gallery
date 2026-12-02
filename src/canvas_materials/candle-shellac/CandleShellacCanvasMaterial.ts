import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {float, mix, mx_noise_float, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {cellRoll} from '../lib/cellRoll.ts'

/** Warm shellac that set while hanging upright, stopping in glossy, bead-tipped drips. */
export default class CandleShellacCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Amber shellac with long candle-like runs, polished pools and soot caught in its thinner areas.'
  override readonly strength = 0.56
  override readonly title = 'Candle shellac'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'the narrow ends of the runs and soot flecks soften with distance',
      },
      {
        base: 'light',
        description: 'bead-tipped relief and a warm, glossy coat over the amber pools',
      },
      {
        base: 'texture',
        description: 'RGB through a variable warm glaze, with darker ink picking up a little amber bloom',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, luminance, position}: CanvasSurface) {
    // Uneven lanes of varnish. Each run narrows away from its terminal bead, not from the source image’s outlines.
    const across = position.x.mul(21)
    const column = across.floor()
    const down = position.y.mul(-5.4).add(cellRoll(vec2(column, 0), 21))
    const cell = vec2(column, down.floor())
    const y = down.fract()
    const tip = cellRoll(cell, 22).mul(0.36).add(0.43)
    const fromTip = y.sub(tip)
    const path = cellRoll(cell, 23).mul(0.18).add(0.41).add(y.mul(8).sin().mul(0.042))
    const x = across.fract().sub(path)
    const width = cellRoll(cell, 24).mul(0.117).add(0.037)
    const bead = x.div(width.mul(1.38)).pow2().add(fromTip.div(0.046).pow2()).negate().add(1).clamp().pow2()
    const stem = x.div(width).pow2().negate().add(1).clamp().pow2().mul(y.smoothstep(0.04, 0.28)).mul(fromTip.smoothstep(-0.06, 0.022).oneMinus())
    const run = stem.mul(0.6).max(bead).mul(cellRoll(cell, 25).smoothstep(0.24, 0.57)).mul(fine(0.007)).toVar('shellacRun')
    const pool = mx_noise_float(position.mul(vec2(8, 3))).smoothstep(-0.36, 0.54).mul(0.36).add(run.mul(0.85)).clamp().toVar('shellacPool')
    const soot = mx_noise_float(position.mul(260)).smoothstep(0.26, 0.69).mul(fine(0.004)).mul(pool.oneMinus())
    const amber = image.mul(mix(vec3(1.04, 0.95, 0.82), vec3(1.42, 0.65, 0.17), pool))
    material.colorNode = amber.mul(soot.mul(-0.38).add(1)).add(vec3(0.18, 0.043, 0.006).mul(pool).mul(luminance.sqrt().oneMinus()))
    material.normalNode = heightNormal(run.mul(0.00225).add(pool.mul(0.0012)).sub(soot.mul(0.00017)))
    material.roughnessNode = mix(float(0.56), float(0.15), pool)
    material.clearcoatNode = run.mul(0.64).add(0.18)
    material.clearcoatRoughness = 0.19
  }
}
