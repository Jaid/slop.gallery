import type {Node} from 'three/webgpu'

import {color, float, mix, mx_noise_float, mx_noise_vec3, normalView, positionGeometry, positionViewDirection, transformNormalToView, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {cellRandom, voronoiCell} from '../lib/cells.ts'
import {stoneFootprint, stoneGrain, unitNoise} from '../lib/sampling.ts'
import LusterLightingModel from './LusterLightingModel.ts'

/** A unit vector pointing in a direction drawn uniformly from every direction there is by the first two random numbers in 0–1 of `random`. */
function randomDirection(random: Node<'vec3'>) {
  const z = random.x.mul(2).sub(1)
  const around = random.y.mul(Math.PI * 2)
  const radius = float(1).sub(z.mul(z)).max(0).sqrt()
  return vec3(radius.mul(around.cos()), radius.mul(around.sin()), z)
}
/** The play of color of close-packed spheres of silica. At a glancing angle the same spacing between planes selects a shorter wavelength. */
function diffraction(spacing: Node<'float'>) {
  const cosine = normalView.dot(positionViewDirection).clamp()
  // Bragg reflection, viewed through the polished surface (Snell’s law). Distances in nanometers.
  const wavelength = spacing.mul(2).mul(cosine.pow2().add(1.45 ** 2 - 1).sqrt())
  // Three overlapping response curves, with red picking up a little of the far violet.
  const rgb = wavelength.sub(vec3(622, 535, 458)).div(vec3(47, 42, 48)).pow2().negate().exp2()
  return rgb.add(vec3(wavelength.smoothstep(405, 458).oneMinus().mul(0.35), 0, 0))
}

/** Precious opal. Rafts of ordered silica in cloudy blue potch, broken into little flags of shifting color. */
export default class OpalStoneMaterial extends MeshStandardNodeMaterial {
  private readonly fire: Node<'vec3'>
  private readonly tilt: Node<'vec3'>

  constructor() {
    super({roughness: 0.16})
    this.name = 'Precious opal'
    const p = positionGeometry
    const pixel = stoneFootprint(p).toVar()
    const drift = mx_noise_vec3(p.mul(1.4).add(6)).toVar()
    const cloud = p.add(drift.mul(0.17))
    const milk = unitNoise(cloud.mul(vec3(2, 3.8, 2))).smoothstep(0.24, 0.81)
    const haze = unitNoise(cloud.mul(7).add(35))
    const potch = mix(color(0x86_BE_F4), color(0xFF_F3_DE), milk.mul(0.75).add(haze.mul(0.25)))
    // Flattened domains. Neighbors tend to grow with similar spacing, though their planes tip different ways.
    const bed = vec3(p.x, p.y.add(p.x.mul(0.31)), p.z).add(drift.mul(0.17))
    const lattice = bed.mul(vec3(10, 26, 13)).add(mx_noise_vec3(p.mul(8)).mul(0.55)).toVar()
    const cell = voronoiCell(lattice).toVar()
    const flag = cellRandom(cell.xyz, 3).toVar()
    const span = stoneFootprint(lattice)
    // The deeper flags show through more milk, with softer edges.
    const edge = cell.w.smoothstep(0, span.mul(0.66).add(flag.z.mul(0.13)).add(0.014))
    const ordered = flag.y.smoothstep(0.03, 0.36).mul(edge).mul(visibleDetail(span, 1))
    const spacing = mx_noise_float(cloud.mul(3.2).add(17)).mul(56).add(202).add(flag.x.sub(0.5).mul(63)).clamp(163, 242)
    // Finer pinfire breaks through the flags. Small pockets where the two overlap light up in both colors at once.
    const shards = bed.mul(vec3(0.52, 1, 0.75))
    const glint = stoneGrain(shards, stoneFootprint(shards), 0.015, 27).smoothstep(0.16, 0.57)
    const dust = stoneGrain(p, pixel, 0.003, 9)
    // A broad wash of opalescence remains where individual flags can’t be made out.
    const opalescence = diffraction(haze.mul(83).add(167))
    this.colorNode = potch.mul(dust.mul(0.11).add(glint.mul(0.09)).add(1)).add(opalescence.mul(0.12)).clamp()
    this.roughnessNode = milk.mul(0.08).add(0.11).sub(ordered.mul(0.035))
    this.normalNode = heightNormal(dust.mul(0.000009).add(haze.mul(0.00012)))
    this.tilt = transformNormalToView(randomDirection(cellRandom(cell.xyz, 4))).mul(0.32).mul(ordered)
    const nacre = mix(vec3(0.28, 0.35, 0.46), diffraction(spacing), ordered)
    this.fire = mix(nacre, opalescence.mul(1.9), glint).mul(milk.mul(0.66).oneMinus()).mul(dust.mul(0.38).add(1))
  }

  override setupLightingModel() {
    return new LusterLightingModel(this.fire, {
      focus: 4.5,
      polish: 0.22,
      strength: 0.62,
      tilt: this.tilt,
    })
  }
}
