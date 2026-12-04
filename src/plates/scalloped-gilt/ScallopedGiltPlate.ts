import {atan, attribute, color, float, mix, positionLocal, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import latticeGeometry, {ring} from '#src/lib/gallery/curios/lattice.ts'
import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import {inside, line} from '#src/lib/materials/filters.ts'
import {goldReflectance} from '#src/lib/materials/GoldMaterial.ts'
import {studioEnvironment} from '#src/lib/materials/metal.ts'

import Plate from '../base/Plate.ts'

// Enlarge the original service in its plane so even a whole turkey can use the same china. Keep the paint coordinates in the artist’s frame.
const scale = 1.18
const radius = 0.219
const wellRadius = 0.161
const lobes = 12
/** From the flat well up over the rolled lip, then back under the plate to its unglazed foot. */
const profile = (wellHeight: number) => [[wellRadius, wellHeight], [0.172, 0.0135], [0.201, 0.027], [radius - 0.004, 0.03], [radius, 0.028], [radius - 0.004, 0.025], [0.173, 0.009], [0.126, 0.005], [0.123, 0], [0.116, 0], [0.113, 0.004]] as const
function plateGeometry(detail: number, wellHeight: number) {
  const rows = profile(wellHeight).map(([r, y]) => ring(60 * detail, a => {
    const flute = (r - wellRadius) / (radius - wellRadius)
    const scallop = Math.max(0, flute) ** 1.5 * (1 - Math.cos(lobes * a)) / 2
    return {
      position: [(r - 0.005 * scallop) * Math.sin(a), y - 0.0015 * scallop, (r - 0.005 * scallop) * Math.cos(a)],
      values: [r],
    }
  }))
  return latticeGeometry(rows, {
    extra: {
      name: 'chinaRadius',
      size: 1,
    },
    start: {
      position: [0, wellHeight, 0],
      values: [0],
    },
    end: {
      position: [0, 0.004, 0],
      values: [0],
    },
  }).scale(scale, 1, scale)
}
/** An ivory service with a petrol-blue scalloped border. Two gold swags cross between each pair of lobes. */
function porcelainMaterial() {
  const material = new MeshPhysicalNodeMaterial({
    envMap: studioEnvironment,
    envMapIntensity: 0.35,
    roughness: 0.26,
    clearcoat: 0.6,
    clearcoatRoughness: 0.13,
  })
  const r = attribute<'float'>('chinaRadius', 'float')
  const angle = atan(positionLocal.z, positionLocal.x)
  const band = inside(r.sub(0.204).abs().sub(0.009))
  const wave = angle.mul(lobes * 2).cos().mul(0.004)
  const swags = line(r.sub(0.204).sub(wave), 0.00055).max(line(r.sub(0.204).add(wave), 0.00055))
  const gold = swags.max(line(r.sub(0.194), 0.0008)).max(line(r.sub(0.215), 0.0013)).max(line(r.sub(0.178), 0.0007))
  material.name = 'Banquet porcelain'
  material.colorNode = mix(mix(color(0xFF_F4_DE), color(0x23_55_62), band), vec3(...goldReflectance), gold)
  material.metalnessNode = gold.mul(0.78)
  material.roughnessNode = mix(float(0.26), float(0.21), gold)
  return material
}

export default class ScallopedGiltPlate extends Plate {
  readonly id = 'scalloped-gilt'
  readonly radius = radius * scale
  readonly title = 'Scalloped gilt porcelain'
  readonly wellRadius = wellRadius * scale

  constructor() {
    super(0.123 * scale, 0.03)
  }

  createModel(detail = 1) {
    return new PickupModel([{
      name: 'scalloped-porcelain',
      geometry: plateGeometry(detail, this.wellHeight),
      material: porcelainMaterial(),
    }])
  }
}
