import type {CurioShape} from '../base/Curio.ts'

import hsl from 'okhsl'
import {color, mix, mx_noise_float, positionGeometry, uniform} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, inside, visibleDetail} from '../../../materials/filters.ts'
import {CurioModel} from '../base/Curio.ts'
import latticeGeometry from '../lattice.ts'
import BanquetFood from './BanquetFood.ts'

const radius = 0.037
const height = 0.008

/** Docked butter crackers with fluted, toasted edges. Each is a separate bite, not attached to the wedge or its neighbors. */
export default class Cracker extends BanquetFood {
  readonly id: string
  readonly mass = 0.008
  readonly reach = 0.12
  // The ball fits entirely inside the biscuit. Its point contact keeps the thin flat face from slipping through a trimesh, on the china and the Exhibition’s ramp.
  readonly shapes: ReadonlyArray<CurioShape> = [{
    kind: 'cylinder',
    height,
    radius,
    border: 0.001,
    position: [0, height / 2, 0],
  }, {
    kind: 'ball',
    radius: height / 2,
    position: [0, height / 2, 0],
  }]
  readonly title = 'Sea-salt cracker'

  constructor(private readonly ordinal: number, x: number, z: number, yaw: number) {
    super('brie', yaw, x, z)
    this.id = ordinal === 1 ? 'cracker' : `cracker-${ordinal}`
  }

  createModel(detail = 1) {
    const around = 48 * detail
    const biscuit = latticeGeometry([[0.84, 0.0075], [0.98, 0.0068], [1, 0.0044], [0.99, 0.0018], [0.94, 0]].map(([r, y]) => Array.from({length: around}, (_, i) => {
      const a = i * 2 * Math.PI / around
      const edge = radius * r * (0.977 + 0.023 * Math.cos(a * 12))
      return {position: [edge * Math.sin(a), y, edge * Math.cos(a)]}
    })), {
      start: {position: [0, height, 0]},
      end: {position: [0, 0, 0]},
    })
    const material = new MeshStandardNodeMaterial({roughness: 0.76})
    const p = positionGeometry
    const r = p.xz.length()
    const cell = p.xz.div(0.012).add(0.5).fract().sub(0.5).length().mul(0.012)
    const pixel = p.xz.fwidth().length()
    const holes = cell.smoothstep(0.0009, 0.0023).oneMinus().mul(inside(r.sub(0.022))).mul(visibleDetail(pixel, 0.004))
    const crumb = mx_noise_float(p.mul(180).add(uniform(this.ordinal)))
    const toast = r.div(radius).smoothstep(0.73, 0.98).mul(0.62).add(crumb.smoothstep(-0.15, 0.65).mul(0.52)).min(1)
    const baked = mix(color(hsl.integer(83, 87, 80)), color(hsl.integer(61, 82, 53)), toast)
    const salt = mx_noise_float(p.mul(840)).smoothstep(0.62, 0.78).mul(visibleDetail(pixel, 0.002))
    material.colorNode = mix(mix(baked, color(hsl.integer(47, 70, 38)), holes), color(hsl.integer(86, 27, 95)), salt)
    material.normalNode = heightNormal(crumb.mul(0.0003).add(salt.mul(0.0002)).sub(holes.mul(0.0015)))
    return new CurioModel([{
      name: 'butter-cracker',
      geometry: biscuit,
      material,
    }])
  }
}
