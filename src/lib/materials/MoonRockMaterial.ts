import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {attribute, color, float, max, mix, mx_cell_noise_float, mx_noise_float, mx_worley_noise_float, normalGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, inside, line, visibleDetail} from './filters.ts'

type Float = Node<'float'>

const unit = (node: Float) => node.mul(0.5).add(0.5)

/**
 * The stone of the moon rocks lying loose in Moonfall’s crater: a breccia of the same kin as the ejecta blocks fixed to its ground, fresher and paler, so the loose ones stand out among them.
 *
 * Pale, angular shards and finer grains of feldspar sit in a gray matrix, which is pitted by clusters of gas bubbles and crossed by a few hairline veins of black, glassy shock melt. Here and there a crystal face glints. Regolith dusts whatever faced up while the rock lay in the crater, and stays there as it tumbles.
 *
 * Every rock is cut from the same stone: its geometry tells with `rockGrain` where each of its points lies in the pattern, in meters, and how pale its stone is, from the darkest at 0 to the palest at 1. So all rocks share this one material, and the pattern runs on unbroken round every edge of a rock and moves along with it. Whatever gets too small for the pixels fades to its average before it could shimmer.
 */
export default class MoonRockMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      roughness: 0.88,
      envMapIntensity: 0.08,
    })
    this.name = 'Moon rock'
    const grain = attribute<'vec4'>('rockGrain', 'vec4')
    const p = grain.xyz
    const paleness = grain.w
    const footprint = max(p.x.fwidth(), p.y.fwidth()).max(p.z.fwidth()).toVar('rockFootprint')
    const detail = visibleDetail(footprint, 0.012)
    const fine = visibleDetail(footprint, 0.003)
    const grit = mix(float(0.5), unit(mx_noise_float(p.mul(620))), visibleDetail(footprint, 0.0016))
    // Broad blotches of darker and lighter matrix.
    const mottle = unit(mx_noise_float(p.mul(24))).mul(0.7).add(unit(mx_noise_float(p.mul(75).add(3.1))).mul(0.3)).toVar('rockMottle')
    const matrix = mix(mix(color(hsl.integer(92, 4, 19)), color(hsl.integer(84, 6, 30)), mottle), mix(color(hsl.integer(86, 6, 38)), color(hsl.integer(88, 8, 52)), mottle), paleness)
    // Shards: warped, so they break into angular fragments instead of round blobs, larger and more of them the paler the stone.
    const warped = p.mul(70).add(vec3(mx_noise_float(p.mul(95)), mx_noise_float(p.mul(95).add(3)), mx_noise_float(p.mul(95).add(6))).mul(0.35))
    const shardSize = unit(mx_noise_float(p.mul(10).add(8.8))).smoothstep(0.3, 0.75).mul(paleness.mul(0.1).add(0.17))
    const shards = inside(mx_worley_noise_float(warped).sub(shardSize).div(70)).mul(detail).toVar('rockShards')
    const shardColor = mix(color(hsl.integer(85, 11, 58)), color(hsl.integer(90, 12, 76)), unit(mx_noise_float(p.mul(31).add(2.1))))
    // Grains of feldspar a millimeter or two across, strewn through the matrix.
    const grains = unit(mx_noise_float(p.mul(310).add(1.7))).smoothstep(0.7, 0.8).mul(fine)
    // Gas bubbles gather in clusters and leave the rest of the stone dense.
    const bubbleSize = unit(mx_noise_float(p.mul(19).add(5.3))).smoothstep(0.5, 0.85).mul(0.3)
    const bubbles = inside(mx_worley_noise_float(p.mul(230)).sub(bubbleSize).div(230)).mul(fine).mul(shards.oneMinus()).toVar('rockBubbles')
    // Hairline veins of shock melt, only through some parts of the stone.
    const veinField = mx_noise_float(p.mul(13).add(4.4))
    const veins = line(veinField.div(20), 0.00025).mul(unit(mx_noise_float(p.mul(5).add(9.2))).smoothstep(0.58, 0.7)).toVar('rockVeins')
    // A crystal face in one of a few dozen grains catches the light.
    const glints = mx_cell_noise_float(p.mul(900)).smoothstep(0.955, 0.965).mul(visibleDetail(footprint, 0.002)).mul(veins.oneMinus())
    let stone: Node<'vec3'> = mix(matrix, shardColor, shards.mul(0.85))
    stone = mix(stone, color(hsl.integer(88, 10, 70)), grains.mul(0.5))
    stone = stone.mul(bubbles.mul(-0.55).add(1)).mul(grit.sub(0.5).mul(0.2).add(1))
    stone = mix(stone, color(hsl.integer(68, 3, 12)), veins.mul(0.6))
    // Fine regolith settled on whatever faced up while it lay there, thinner toward its sides and patchy.
    const dusted = normalGeometry.y.add(mottle.sub(0.5).mul(0.5)).smoothstep(0.25, 0.9).mul(0.6)
    const dust = mix(color(hsl.integer(85, 6, 29)), color(hsl.integer(85, 7, 40)), unit(mx_noise_float(p.mul(48).add(7.7))))
    this.colorNode = mix(stone, dust.mul(grit.sub(0.5).mul(0.22).add(1)), dusted)
    this.roughnessNode = mix(mix(float(0.86).sub(glints.mul(0.52)), float(0.3), veins), float(0.97), dusted)
    const bumps = mix(float(0.5), unit(mx_noise_float(p.mul(140).add(6.6))), visibleDetail(footprint, 0.007))
    this.normalNode = heightNormal(bumps.mul(0.0006).add(grit.mul(0.0004)).add(shards.mul(0.0005)).add(grains.mul(0.0002)).sub(bubbles.mul(0.0012)).sub(veins.mul(0.0004)))
  }
}
