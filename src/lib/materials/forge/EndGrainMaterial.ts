import type {FloorFinish} from '../base/LaidWoodMaterial.ts'

import hsl from 'okhsl'
import {color, float, mix, normalView, positionWorld, vec2} from 'three/tsl'
import {woodGraph} from 'wood-materials'

import forge, {forgeGauge, forgeVestibule} from '#src/lib/gallery/forge.ts'

import {insideBy} from '../filters.ts'
import ParquetFloorMaterial from '../ParquetFloorMaterial.ts'
import {laidFrom, parquets} from '../parquets.ts'

/** The oil worn into the blocks, which mirrors the room faintly, a soft smear of the sunlit roof that clears toward grazing angles. */
const wornOil: FloorFinish = {
  envMapIntensity: 0.65,
  roughness: {
    mirrored: 0.56,
    matte: 0.56,
  },
  reflection: {
    strength: 0.05,
    grazingStrength: 0.3,
    loss: 2,
  },
}

/** The Forge’s floor of end-grain blocks. Brass gauge strips lead up the aisle; the circular threshold has a pair of rings inlaid in the same alloy. */
export default class EndGrainMaterial extends ParquetFloorMaterial {
  constructor(reflections = true) {
    super(laidFrom(forge.center, parquets.workshopBlocks), reflections, wornOil)
    this.name = 'End-grain block paving with brass gauge'
    const p = positionWorld.xz.sub(vec2(...forge.center))
    const pixel = p.fwidth().x.max(p.fwidth().y)
    // Tick every decimeter, with longer half-meter and meter divisions. Nothing is raised above the orb’s rolling surface.
    const rule = p.x.abs().sub(forgeGauge.offset)
    const stripe = (distance: typeof rule, half: number) => insideBy(distance.abs().sub(half), pixel).mul(float(2 * half).div(pixel.max(0.00001)).min(1))
    const tick = (step: number, length: number) => stripe(p.y.div(step).sub(p.y.div(step).round()).mul(step), 0.005).mul(insideBy(rule.sub(length / 2).abs().sub(length / 2), pixel))
    const tracks = forgeGauge.ticks.reduce((marks, [step, length]) => marks.max(tick(step, length)), stripe(rule, forgeGauge.strip / 2))
    const inHall = insideBy(p.y.abs().sub(forge.size[1] / 2 - forgeGauge.inset), pixel)
    const radial = positionWorld.xz.sub(vec2(...forgeVestibule.center)).length()
    const brass = tracks.mul(inHall).max(stripe(radial.sub(1.78), 0.018)).max(stripe(radial.sub(1.89), 0.008))
    const blocks = woodGraph('parquet')
    this.colorNode = mix(blocks.color, color(hsl.integer(78, 63, 71)), brass)
    this.metalnessNode = brass.mul(0.58)
    this.roughnessNode = mix(blocks.roughness, float(0.34), brass)
    this.normalNode = mix(blocks.normal, normalView, brass).normalize()
  }
}
