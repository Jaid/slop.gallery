import {smoothstep} from 'math'
import {simplex2d} from 'math/noise'

import {moonfallCrater} from './config.ts'

/** The same deterministic height field drives visible relief, floor queries and collision. */
export default class CraterTerrain {
  private lowestHeight: number | undefined
  private noise = simplex2d.create(0x61_73_74_65)
  private secondary = [
    [-3.3, -1.6, 1.1],
    [2.2, 0.8, 0.72],
    [0.8, -3.8, 0.58],
    [-0.8, 3.3, 0.9],
    [4.6, -2.5, 0.52],
    [-4.5, 3.6, 0.65],
  ] as const

  constructor(readonly radius: number = moonfallCrater.radius, readonly depth: number = moonfallCrater.depth) {
  }

  height(x: number, z: number) {
    const r = Math.hypot(x, z)
    const t = r / this.radius
    if (t >= 1) {
      return 0
    }
    const theta = Math.atan2(z, x)
    const fade = 1 - smoothstep(0.91, 1, t)
    const irregular = simplex2d.sample(this.noise, x * 0.47, z * 0.47)
    const warped = t + irregular * 0.021 * smoothstep(0.1, 0.5, t)
    const bowl = -this.depth * (1 - smoothstep(0.3, 0.83, warped))
    const rim = 0.3 * Math.exp(-(((warped - 0.835) / 0.066) ** 2))
    const ridges = (Math.sin(theta * 31 + irregular * 2.8) * 0.13 + Math.sin(theta * 57 - t * 14) * 0.055) * smoothstep(0.32, 0.65, t)
    const rubble = simplex2d.sample(this.noise, x * 1.8, z * 1.8) * 0.14 + simplex2d.sample(this.noise, x * 5, z * 5) * 0.04
    const peak = 0.65 * Math.exp(-((x + 0.8) ** 2 + (z - 0.4) ** 2) / 1.8)
    let secondary = 0
    for (const [cx, cz, radius] of this.secondary) {
      const distance = Math.hypot(x - cx, z - cz) / radius
      if (distance < 1.8) {
        secondary += -0.27 * Math.exp(-((distance / 0.68) ** 4)) + 0.12 * Math.exp(-(((distance - 1) / 0.2) ** 2))
      }
    }
    return (bowl + rim + ridges + rubble + peak + secondary) * fade
  }

  /** the deepest point of the height field, sampled as finely as the terrain’s vertices may lie */
  lowest() {
    if (this.lowestHeight === undefined) {
      const step = moonfallCrater.terrainSpacing
      let lowest = 0
      for (let x = -this.radius; x <= this.radius; x += step) {
        for (let z = -this.radius; z <= this.radius; z += step) {
          lowest = Math.min(lowest, this.height(x, z))
        }
      }
      this.lowestHeight = lowest
    }
    return this.lowestHeight
  }
}

export const craterTerrain = new CraterTerrain
