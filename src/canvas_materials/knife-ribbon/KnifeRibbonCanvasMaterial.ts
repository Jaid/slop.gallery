import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {float, luminance, mix, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import brushLoads from '../lib/brushLoads.ts'
import pigmentPatch from '../lib/pigmentPatch.ts'

export default class KnifeRibbonCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Heavy ribbons of oil folded over one another. The knife rolls a glossy bead of color to one side and lifts to leave a peak.'
  override readonly strength = 0.72
  override readonly title = 'Knife ribbons'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'the fine scrape marks disappear first, then the raised knife pulls',
      },
      {
        base: 'light',
        description: 'raking light picks out rolled lips several millimeters high and a wet oil gloss',
      },
      {
        base: 'texture',
        description: 'the knife drags nearby RGB pigment, loading it thickly in the lights and thinly in the shadows',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    const {image, fine} = surface
    const comb = fine(0.0038)
    const resolved = fine(0.028)
    // The ground color lies thin. More opaque pigment stands up from it where the painter has worked the lights.
    const ground = pigmentPatch(surface, 0.01).rgb
    const tone = luminance(ground).sqrt()
    let paint = mix(image, ground, 0.65)
    let load: Node<'float'> = float(0)
    for (const {point: p, pigment, seed, tone: pickupTone} of brushLoads(surface, 0.064, this.scale)) {
      const x = p.x.div(seed.y.mul(0.34).add(0.42))
      const along = x.mul(0.5).add(0.5).clamp()
      // The trowel swings through a crescent. It starts broad, scrapes its belly low and turns up a ragged bead of paint on one flank.
      const y = p.y.sub(along.mul(Math.PI).sin().mul(seed.x.sub(0.5)).mul(0.29))
      const tracks = y.mul(115).cos().mul(comb)
      const spread = along.oneMinus().mul(0.2).add(seed.z.mul(0.08)).add(0.08)
      const across = y.div(spread)
      const edge = across.abs().smoothstep(0.73, 1).oneMinus()
      const torn = x.add(tracks.mul(0.034))
      const cover = edge.mul(torn.smoothstep(-0.99, -0.75)).mul(torn.smoothstep(0.7, 0.95).oneMinus()).mul(resolved)
      const bead = across.sub(0.61).abs().smoothstep(0, 0.42).oneMinus()
      const peak = bead.mul(0.52).add(along.mul(along).mul(0.51)).add(tracks.mul(0.032)).add(0.16)
      load = mix(load, peak.mul(pickupTone.mul(0.85).add(0.18)).add(load.mul(0.22)), cover)
      // A streak of the picked-up color folds over the ground; leave very different colors on their own side of an edge.
      const sameInk = pickupTone.sub(tone).abs().smoothstep(0.08, 0.42).oneMinus()
      const fold = bead.mul(0.25).add(tracks.mul(0.09)).add(0.72)
      paint = mix(paint, pigment.mul(fold.mul(0.25).add(0.8)), cover.mul(sameInk).mul(fold).clamp())
    }
    material.colorNode = paint.mul(load.mul(0.28).add(0.92)).add(vec3(0.018, 0.01, 0.003).mul(load))
    material.normalNode = heightNormal(load.mul(0.009).add(tone.mul(0.002)))
    material.roughnessNode = load.clamp().mul(-0.49).add(0.61)
    material.clearcoatNode = load.clamp().mul(0.48).add(0.09)
    material.clearcoatRoughness = 0.27
    material.clearcoatNormalNode = material.normalNode
  }
}
