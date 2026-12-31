import {color, float, mix, normalWorldGeometry, texture, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {antechamberDialRadius, antechamberSize, antechamberZ, stairHalls} from '#src/lib/gallery/antechamber.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {heightNormal, visibleDetail} from '../filters.ts'
import {floorPlane, tileAt} from '../floors/layout.ts'
import {planarMetalOutputs} from '../floors/planarMetalOutputs.ts'
import pixelField from '../pixelFields/index.ts'
import {bandBy as band} from '../walls/localWallPlane.ts'

const {mirrorReflections, surfaceAnisotropy} = graphicsProfile

/**
 * The Antechamber’s pavement: honed slabs of pale limestone full of fossils with gray joints, and a string of chased brass round the room and round either stair hall, a flower of four petals hiding each of its miters.
 *
 * One layout runs through all three rooms, everything flush with the stone. The dials in the halls lie on it, each in a joint of its own.
 */
export default class FossilLimestoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'Fossil limestone',
      envMapIntensity: mirrorReflections ? 1 : 0,
    })
    const {point: p, pixel} = floorPlane([0, antechamberZ])
    const q = p.abs()
    const hall = q.x.step(antechamberSize[0] / 2)
    const dial = vec2(p.x.sub(p.x.sign().mul(stairHalls.east.center[0])), p.y)
    const tile = tileAt(p, 2)
    const source = pixelField('calcite', {
      anisotropy: surfaceAnisotropy,
      width: 512,
      height: 512,
      blank: [128, 38, 128, 145],
    })
    // Every slab is cut from another part of the block, but takes its mip level from the uncut stone.
    const grain = texture(source, p.mul(2.431))
    const fleck = texture(source, p.mul(0.879))
    const bedding = vec2(p.x.mul(0.27).add(p.y.mul(0.22)), p.y.mul(0.53))
    const block = texture(source, bedding.add(vec2(tile.roll(1), tile.roll(2)))).grad(bedding.dFdx(), bedding.dFdy())
    const wash = block.r.sub(0.5).add(tile.roll(3).sub(0.5).mul(0.47))
    const vein = block.g.sub(0.15).add(fleck.g.sub(0.15).mul(0.31))
    const chip = grain.a.sub(0.55).add(fleck.a.sub(0.55).mul(0.73))
    const mottling = grain.r.sub(0.5).add(fleck.r.sub(0.5))
    const shell = fleck.b.sub(0.5).add(grain.b.sub(0.5))
    const tooth = chip.mul(0.29).add(shell.mul(0.42)).add(mottling.mul(0.11))
    const limestone = mix(color(0xBA_AC_93), color(0xCA_C3_AB), wash.add(0.53).clamp()).mul(wash.mul(0.13).sub(vein.mul(0.25)).add(1))
    // The joint between the slabs, and the one round either dial.
    const edge = mix(tile.edge, tile.edge.min(dial.length().sub(antechamberDialRadius + 0.004).abs()), hall).add(chip.mul(0.0016))
    const joint = band(edge, 0.0038, pixel)
    const arris = band(edge, 0.008, pixel)
    const ashlar = mix(limestone, color(0x6B_64_58).mul(chip.add(1)), joint).mul(arris.mul(-0.2).add(1))
    // The brass, laid out from the middle of the room or the hall it runs round.
    const square = mix(q, dial.abs(), hall)
    const corner = square.sub(hall.mul(-0.32).add(2.75))
    const distance = corner.x.max(corner.y)
    const bed = band(distance, 0.019, pixel)
    const strip = band(distance, 0.013, pixel)
    const chase = band(distance.abs().sub(0.009), 0.00086, pixel)
    const pin = vec2(square.x.min(square.y).mul(16).add(0.5).fract().sub(0.5).div(16), distance).length()
    const punch = band(pin, 0.0028, pixel).mul(visibleDetail(pixel, 0.028))
    const tip = corner.abs()
    const bevel = tip.x.add(tip.y).sub(0.126)
    const petal = vec2(tip.x.max(tip.y).sub(0.055), tip.x.min(tip.y).mul(1.84)).length()
    const dark = chase.add(punch).mul(strip).add(band(petal, 0.052, pixel)).add(band(bevel, 0.012, pixel)).add(bed).min(1)
    const gold = strip.sub(chase.mul(0.63)).sub(punch.mul(0.83)).max(0).max(band(petal, 0.045, pixel)).max(band(bevel, 0.008, pixel)).max(band(corner.length(), 0.024, pixel))
    // A blue stone beside it frames the halls.
    const frame = band(distance.sub(0.085), 0.026, pixel).mul(hall)
    const ground = mix(mix(ashlar, color(0x24_46_53), frame), color(0x66_4C_2A), dark)
    const patina = chip.mul(0.38).add(mottling.mul(0.21)).add(0.62).add(band(distance, 0.006, pixel).mul(0.18))
    const brass = mix(color(0xBF_84_35), color(0xFF_E3_88), patina)
    const cut = joint.mul(0.58).add(arris.mul(0.42)).mul(dark.max(frame).oneMinus()).add(dark.sub(gold).max(0).mul(0.52))
    const top = normalWorldGeometry.y.step(0.5)
    const polish = grain.r.sub(0.5).mul(0.15).add(chip.mul(0.16))
    const stone = mix(ground, brass, gold).mul(tooth.add(1).add(gold.mul(grain.g.mul(0.25).add(0.04))))
    this.colorNode = mix(color(0xBC_AE_96), stone, top)
    this.metalnessNode = gold.mul(0.38).mul(top)
    // The brass keeps a warm glimmer even in the shade between the halls.
    this.emissiveNode = stone.mul(gold.mul(0.136).add(0.013)).mul(top)
    this.roughnessNode = float(0.29).sub(polish.mul(0.5)).add(cut.mul(0.5)).sub(gold.mul(0.02)).clamp(0.22, 0.85)
    const relief = gold.mul(0.00021).sub(cut.mul(0.00065)).add(chip.mul(0.00014)).add(tooth.mul(0.00008))
    this.normalNode = heightNormal(relief.mul(top).mul(visibleDetail(pixel, 0.036)))
    this.mrtNode = planarMetalOutputs()
  }
}
