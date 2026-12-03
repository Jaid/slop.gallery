import type {CurioShape} from '#src/lib/gallery/curios/base/Curio.ts'

import hsl from 'okhsl'
import {attribute, color, float, mix, mx_noise_float, normalLocal, positionLocal, vec3} from 'three/tsl'
import {Color, MeshStandardNodeMaterial} from 'three/webgpu'

import {CurioModel} from '#src/lib/gallery/curios/base/Curio.ts'
import latticeGeometry from '#src/lib/gallery/curios/lattice.ts'
import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import PlatedFood from './PlatedFood.ts'
import {onBend, ring, tinted, turned, vertexColor} from './surfaces.ts'

const radius = 0.021
const copper = new Color(hsl.integer(42, 84, 55))
const toasted = new Color(hsl.integer(34, 76, 35))
/** The links nest in the well: the one nearer the crock has a tighter bend and met the grill at a different angle. */
const links = {
  1: {
    x: 0.008,
    z: 0.069,
    yaw: 0.055,
    span: 0.87,
    rx: 0.127,
    slant: 0.62,
    bars: 99,
  },
  2: {
    x: -0.022,
    z: -0.006,
    yaw: -0.22,
    span: 1.15,
    rx: 0.109,
    slant: 0.45,
    bars: 117,
  },
} as const

/** A browned link; its two twisted tips and the taut casing between them are one surface. */
export class Sausage extends PlatedFood {
  readonly id: string
  readonly mass = 0.105
  readonly reach = 0.19
  readonly shapes: ReadonlyArray<CurioShape>
  readonly title = 'Grilled sausage'

  constructor(private readonly link: keyof typeof links) {
    const {x, z, yaw} = links[link]
    super('sausages', x, z, [0, yaw, 0])
    this.id = `grilled-sausage-${link}`
    // Three short capsules follow the bend rather than blocking its open side with a box.
    this.shapes = [-0.75, -0.25, 0.25].map(t => {
      const a = this.curve(t, 0, radius)
      const b = this.curve(t + 0.5, 0, radius)
      const [dx, dz] = [b[0] - a[0], b[2] - a[2]]
      return {
        kind: 'capsule',
        radius,
        length: Math.hypot(dx, dz),
        position: [(a[0] + b[0]) / 2, radius, (a[2] + b[2]) / 2],
        rotation: [Math.PI / 2, 0, -Math.atan2(dx, dz)],
      }
    })
  }

  createModel(detail = 1) {
    const along = 32 * detail
    const ts = Array.from({length: along + 1}, (_, i) => 0.94 * (2 * i / along - 1))
    const rows = [-1, -0.975, -0.965, ...ts, 0.965, 0.975, 1].map(t => {
      const end = Math.abs(t)
      // A rounded shoulder drawn into a pinched neck, then the little flared twist of casing.
      const cap = Math.sqrt(Math.max(0, 1 - (Math.max(0, end - 0.74) / 0.231) ** 2))
      const neck = 0.115 + 0.12 * Math.max(0, (end - 0.975) / 0.025)
      return ring(16 * detail, a => {
        const r = radius * Math.max(cap, neck) * (1 + 0.065 * end ** 8 * Math.cos(5 * a + t * 9))
        const skin = copper.clone().lerp(toasted, Math.min(1, 0.19 + 0.52 * end ** 5 + 0.12 * Math.cos(a - 0.3)))
        return tinted(this.curve(t, r * Math.cos(a), radius + r * Math.sin(a) + 0.002 * end ** 6), skin)
      })
    })
    const geometry = latticeGeometry(rows, {
      start: tinted(this.curve(-1.002, 0, radius + 0.002), toasted),
      end: tinted(this.curve(1.002, 0, radius + 0.002), toasted),
      extra: vertexColor,
    })
    const material = new MeshStandardNodeMaterial({roughness: 0.35})
    const p = positionLocal
    const marbling = mx_noise_float(p.mul(95).add(this.link * 18.7))
    // Broken diagonal sear marks on the skin that met the griddle, not stripes around the whole link.
    const {slant, bars} = links[this.link]
    const bar = p.x.add(p.z.mul(slant)).mul(bars).add(this.link * 1.2).add(marbling.mul(0.37)).cos().smoothstep(0.91, 0.977)
    const seared = bar.mul(normalLocal.y.smoothstep(-0.2, 0.8)).mul(marbling.mul(0.22).add(0.72))
    material.colorNode = mix(attribute<'vec3'>('color', 'vec3').mul(marbling.mul(0.3).add(1)), color(hsl.integer(35, 57, 21)), seared)
    const pores = mx_noise_float(p.mul(vec3(550, 690, 480)))
    material.normalNode = heightNormal(pores.mul(0.00009).mul(visibleDetail(p.fwidth().length(), 0.003)))
    return new CurioModel([{
      name: 'browned-casing',
      geometry,
      material,
    }])
  }

  private curve(t: number, out: number, y: number) {
    const {rx, span} = links[this.link]
    return onBend(t, span, rx, 0.091, out, y)
  }
}

/** A salt-glazed dipping crock: a raised foot, a thick rolled lip and ocher mustard that still holds the swirl of a spoon. */
export class Mustard extends PlatedFood {
  readonly id = 'mustard-crock'
  readonly mass = 0.14
  readonly reach = 0.12
  readonly shapes: ReadonlyArray<CurioShape> = [{
    kind: 'cylinder',
    radius: 0.043,
    height: 0.039,
    border: 0.005,
    position: [0, 0.0195, 0],
  }]
  readonly title = 'Stoneware pot of mustard'

  constructor() {
    super('sausages', 0.053, -0.091)
  }

  createModel(detail = 1) {
    const salt = new Color(hsl.integer(94, 24, 80))
    const ash = new Color(hsl.integer(201, 26, 44))
    const dijon = new Color(hsl.integer(84, 94, 67))
    const swirl = Array.from({length: 9 * detail}, (_, i) => {
      const t = (i + 0.5) / (9 * detail)
      return (a: number) => [0.038 * t, 0.033 + 0.014 * (1 - t) ** 2 + 0.0055 * (1 - t ** 2) * Math.min(1, t * 9) * Math.sin(a + 12 * t), dijon] as const
    })
    const geometry = turned(30 * detail, [...swirl, [0.038, 0.031, dijon], [0.0383, 0.0312, salt], [0.0388, 0.0375, salt], [0.04, 0.039, ash], [0.043, 0.0395, ash], [0.045, 0.037, salt], [0.044, 0.034, salt], [0.042, 0.033, salt], [0.041, 0.028, ash], [0.04, 0.025, ash], [0.0395, 0.024, salt], [0.031, 0.006, salt], [0.027, 0.004, salt], [0.027, 0, ash]])
    const fleck = mx_noise_float(positionLocal.mul(790)).smoothstep(0.4, 0.7).mul(visibleDetail(positionLocal.fwidth().length(), 0.0025))
    const material = new MeshStandardNodeMaterial({roughness: 0.41})
    material.colorNode = attribute<'vec3'>('color', 'vec3').mul(float(1).sub(fleck.mul(0.5)))
    return new CurioModel([{
      name: 'mustard-stoneware',
      geometry,
      material,
    }])
  }
}
