import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, max, mix, mx_cell_noise_vec3, mx_noise_float, mx_noise_vec3, positionGeometry, select, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, line, visibleDetail} from '#src/lib/materials/filters.ts'

import {cellRandom, cellSeed, voronoiCell} from '../lib/cells.ts'

type Float = Node<'float'>

const unit = (node: Float) => node.mul(0.5).add(0.5)
/** the lattice the nodules grow from, one to each cell, in meters */
const noduleSpacing = 0.3
/** Malachite from near black (0) through emerald to a pale, milky green (1). */
const greens = (shade: Float) => mix(mix(color(hsl.integer(164, 88, 15)), color(hsl.integer(156, 84, 40)), shade.smoothstep(0, 0.45)), color(hsl.integer(148, 72, 72)), shade.smoothstep(0.5, 1))

/**
 * Malachite from the copper mines of Katanga and of the Urals, which the Romanovs had whole halls of the Winter Palace veneered in: a copper carbonate that grew out of the ore in nodules, layer upon layer, each a millimeter or two thick and a different green, gathered into broad bands from nearly black to a pale, milky jade.
 *
 * The nodules are spheres grown round the seeds of a jittered lattice (`voronoiCell`), crowding one another until they met, so every face cuts them into rings of bands, broad ones of finer ones, round eyes, bull’s-eyes where it cuts one through its middle and long, sweeping stripes where it grazes it, meeting the rings of the next nodule in sharp cusps. Each nodule grew its bands at its own pace, and they waver a little as it grew unevenly. Polished to a silky gloss. Where the bands get too thin for the pixels, they fade into the green they make together.
 */
export default class MalachiteStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      roughness: 0.08,
      envMapIntensity: 0.9,
    })
    this.name = 'Malachite'
    const p = positionGeometry
    const footprint = max(p.x.fwidth(), max(p.y.fwidth(), p.z.fwidth())).toVar('malachiteFootprint')
    const meters = (field: Float) => field.div(field.fwidth().max(1e-7)).mul(footprint)
    // A gentle warp makes the nodules differ in size and their rings bulge and pinch.
    const lattice = p.div(noduleSpacing).add(mx_noise_vec3(p.mul(4)).mul(0.35)).toVar('malachiteLattice')
    const cell = voronoiCell(lattice).toVar('malachiteCell')
    const random = cellRandom(cell.xyz).toVar('malachiteNodule')
    const toSeed = lattice.sub(cellSeed(cell.xyz))
    const radius = toSeed.length().mul(noduleSpacing).toVar('malachiteRadius')
    // Each nodule grew in broad bands, 8–20 mm across, that take turns dark and pale, now and then two of a kind together; it grew unevenly, so they waver, crowd and spread.
    const growth = radius.add(mx_noise_float(p.mul(14).add(random.mul(30))).mul(0.003)).add(mx_noise_float(p.mul(3).add(random.zxy.mul(30))).mul(0.014))
    const spacing = random.x.mul(0.012).add(0.008)
    const phase = growth.div(spacing).add(mx_noise_float(vec3(radius.mul(25), random.yz.mul(50))).mul(0.6)).toVar('malachitePhase')
    const band = phase.floor()
    const bandRandom = mx_cell_noise_vec3(vec3(band, random.xy.mul(977).floor()))
    // Within every band lie 5–11 finer ones, a millimeter or two each.
    const fineCount = bandRandom.z.mul(7).add(5).floor()
    const subPhase = phase.fract().mul(fineCount).toVar('malachiteSubPhase')
    const subRandom = mx_cell_noise_vec3(vec3(subPhase.floor(), band, random.z.mul(613).floor()))
    // The bands crowd together toward the eyes, so each kind fades by how many of them a pixel spans.
    const coarse = phase.fwidth().smoothstep(0.15, 0.5).oneMinus().toVar('malachiteCoarse')
    const fine = subPhase.fwidth().smoothstep(0.15, 0.5).oneMinus()
    const pale = select(band.mod(2).equal(0).xor(bandRandom.y.lessThan(0.15)), float(1), float(0))
    // Pale bands from emerald to a milky mint, dark ones from bottle green to almost black; within a band, the green deepens toward its outer edge, where it stopped growing.
    const shade = mix(bandRandom.x.mul(0.25).add(0.02), bandRandom.x.mul(0.4).add(0.55), pale).sub(phase.fract().pow(4).mul(0.12)).add(mix(float(0), subRandom.x.sub(0.5).mul(0.22), fine))
    const average = random.z.sub(0.5).mul(0.12).add(0.42)
    const tone = mix(average, shade, coarse).add(random.z.sub(0.5).mul(0.1)).clamp().toVar('malachiteTone')
    // The finer bands end in thin, dark lines.
    const seam = line(meters(subPhase.mul(Math.PI * 2).sin()), 0.0001).mul(fine).mul(subRandom.y.smoothstep(0.4, 0.8))
    // Where two nodules met, a sharp, dark cusp.
    const cusp = insideBy(cell.w.sub(0.004), footprint.div(noduleSpacing)).mul(0.45)
    let stone: Node<'vec3'> = greens(tone)
    stone = mix(stone, color(hsl.integer(163, 70, 10)), max(seam.mul(0.7), cusp.mul(0.8)))
    // The silk: the needles the bands are made of radiate from the eye, so they streak the bands across, fading where they get too fine for the pixels.
    const direction = toSeed.div(toSeed.length().max(1e-5))
    const fibers = unit(mx_noise_float(direction.mul(45).add(random.mul(50)).add(radius.mul(20)))).smoothstep(0.3, 0.7)
    const silk = mix(float(0.5), fibers, footprint.div(radius.max(1e-4)).smoothstep(1 / 150, 1 / 40).oneMinus().mul(visibleDetail(footprint, 0.0015)))
    this.colorNode = stone.mul(silk.sub(0.5).mul(0.24).add(1))
    this.roughnessNode = float(0.07).add(tone.mul(0.04)).add(cusp.mul(0.06))
    this.normalNode = heightNormal(seam.mul(-0.000006).sub(cusp.mul(0.00001)).add(silk.mul(0.000006)).add(mx_noise_float(p.mul(24)).mul(0.00003)))
  }
}
