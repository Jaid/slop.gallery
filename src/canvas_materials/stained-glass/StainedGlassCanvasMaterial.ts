import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {color, cos, float, mix, mx_noise_float, sin, texture, uv, vec2} from 'three/tsl'

import {insideBy, slopeNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {cellRandom} from '../craquelure/crackCell.ts'
import {fades, millimeters} from '../lib/influence.ts'
import paneCell from './paneCell.ts'

/** Typical pane spacing and the width of the lead cames, in meters at scale 1. */
export const panePitch = 0.055
export const leadWidth = 0.0025

/** Colored glass cut into irregular panes and held by dark lead cames. */
export default class StainedGlassCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Leaded glass: the image printed on irregular panes of rippled glass, each catching the light on its own, joined by dark lead cames.'
  override readonly strength = 1
  override readonly title = 'Leaded glass'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `the ${millimeters(leadWidth * this.scale)} lead lines are filtered to their coverage, and panes about ${millimeters(panePitch * this.scale)} across fade to their average at ${fades(panePitch, this.scale)}`,
      },
      {
        base: 'light',
        description: 'each pane tilts and ripples under a glassy coat; the lead is dull',
      },
      {
        base: 'texture',
        description: 'RGB printed on glass, with slight variations between panes, interrupted by lead',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, footprint, image, map, position, uvPerMeter}: CanvasSurface) {
    const pixel = footprint.div(this.scale)
    const pane = paneCell(position.div(panePitch)).toVar('glassPane')
    const inset = pane.z.mul(panePitch)
    const character = cellRandom(pane.xy, 4)
    const halfLead = leadWidth / 2
    // One half of the came belongs to each pane. Preserve its coverage as it shrinks below a pixel, then its average.
    const line = insideBy(inset.sub(float(halfLead).max(pixel.mul(0.5))), pixel).mul(float(leadWidth).div(pixel.max(0.00001)).min(1))
    const visible = fine(panePitch)
    // Once a came is a pixel wide, it has settled to its average coverage. This also keeps the filtered edge within the neighborhood paneCell searches.
    const lineVisible = pixel.smoothstep(leadWidth / 2, leadWidth).oneMinus()
    const lead = mix(float(0.08), line, lineVisible).toVar('glassLead')
    const toward = vec2(cos(pane.w), sin(pane.w))
    const tilt = character.xy.sub(0.5).mul(0.07)
    // Broad waves in the blown glass, sampled for a continuous slope rather than differentiating across pane boundaries.
    const wave = (at: typeof position) => mx_noise_float(at.mul(vec2(32, 45)))
    const step = 0.002
    const ripple = vec2(wave(position.add(vec2(step, 0))).sub(wave(position.sub(vec2(step, 0)))), wave(position.add(vec2(0, step))).sub(wave(position.sub(vec2(0, step)))))
      .mul(0.00022 / (2 * step)).mul(fine(0.025))
    // The lead crowns toward the middle of the came; each pane’s glass tilts separately.
    const leadCrown = inset.div(halfLead).clamp().oneMinus()
    const leadSlope = toward.mul(leadCrown.oneMinus()).mul(0.25)
    const slope = tilt.mul(visible).add(ripple).mul(lead.oneMinus()).add(leadSlope.mul(lead).mul(lineVisible))
    const center = pane.xy.add(0.5).mul(panePitch)
    const at = uv().add(center.sub(position).mul(this.scale).mul(uvPerMeter)).clamp()
    const centerColor = texture(map, at).grad(uv().dFdx(), uv().dFdy()).rgb
    const glass = mix(image, centerColor, visible.mul(0.4)).mul(character.z.sub(0.5).mul(0.12).mul(visible).add(1))
    const leadColor = mix(color('#1d2322'), color('#55584e'), leadCrown.mul(lineVisible).mul(0.45))
    material.colorNode = mix(glass, leadColor, lead)
    material.normalNode = slopeNormal(slope)
    material.roughnessNode = mix(float(0.32), float(0.68), lead)
    material.clearcoatNode = lead.oneMinus().mul(0.5)
    material.clearcoatRoughness = 0.2
    material.clearcoatNormalNode = slopeNormal(slope)
  }
}
