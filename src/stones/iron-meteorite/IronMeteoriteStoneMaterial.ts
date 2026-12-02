import {color, float, max, mix, mx_noise_float, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {cellRandom} from '../lib/cells.ts'
import {stoneFootprint, stoneGrain} from '../lib/stoneField.ts'

// Four distinct {111} plane families of one octahedral crystal, not four directions painted on the surface.
const planeFamilies = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]] as const

/** Etched iron-nickel. Broad kamacite plates meet along silver taenite edges, with darker plessite left between them. */
export default class IronMeteoriteStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      metalness: 0.96,
      roughness: 0.38,
    })
    this.name = 'Etched iron meteorite'
    const p = positionGeometry
    const footprint = stoneFootprint()
    // Rotate the crystal as a whole; face cuts expose different angles and spacings of the plates.
    const lattice = vec3(p.x.mul(0.96).add(p.z.mul(0.28)), p.y, p.z.mul(0.96).sub(p.x.mul(0.28))).toVar()
    const plessite = stoneGrain(p.add(16), footprint, 0.024)
    const micro = stoneGrain(p, footprint, 0.0035)
    let alloy = mix(color(0x4C_4F_56), color(0x85_86_83), plessite.mul(0.83).add(0.52).clamp())
    let roughness = plessite.mul(0.15).add(0.54)
    let relief = plessite.mul(0.00006)
    const spacing = 0.054
    const pixel = footprint.div(spacing).mul(1.6).min(0.27)
    const resolved = visibleDetail(footprint, spacing * 0.6).toVar()
    for (const [family, axes] of planeFamilies.entries()) {
      const normal = vec3(...axes).normalize()
      const across = lattice.dot(normal)
      const inPlane = lattice.sub(normal.mul(across))
      // Uneven spacing, but the plate faces stay parallel. Independent swaths in the plane give tapered ends.
      const phase = across.div(spacing).add(mx_noise_float(vec3(across.mul(7), family * 4.1, 1)).mul(0.7)).toVar()
      const layer = phase.floor()
      const traits = cellRandom(vec3(layer, family, 0), 31)
      const edge = phase.fract().sub(0.5).abs().sub(traits.x.mul(0.18).add(0.16))
      const extent = mx_noise_float(inPlane.mul(4.5).add(vec3(traits.z.mul(54), family * 15, 8)))
      const distance = max(edge, extent.sub(0.02).mul(0.42)).toVar()
      const plate = insideBy(distance, pixel).mul(resolved).toVar()
      const rim = insideBy(distance, pixel).sub(insideBy(distance.add(0.061), pixel)).mul(resolved).toVar()
      const gray = mix(color(0x8F_9C_A1), color(0xD6_CD_BF), traits.y.mul(0.82).add(0.06))
      alloy = mix(alloy, gray, plate)
      alloy = mix(alloy, color(0xE2_E2_DF), rim.mul(0.93))
      roughness = mix(roughness, traits.z.mul(0.17).add(0.26), plate).sub(rim.mul(0.06))
      relief = mix(relief, float(-0.000065), plate).add(rim.mul(0.00007))
    }
    // Small sulfide inclusions stand out against the pale nickel-rich edges.
    const troilite = mx_noise_float(p.mul(22).add(41)).smoothstep(0.58, 0.69).mul(visibleDetail(footprint, 0.028)).toVar()
    this.colorNode = mix(alloy, color(0x66_51_42), troilite).mul(micro.mul(0.14).add(1))
    this.roughnessNode = mix(roughness, float(0.59), troilite).add(micro.mul(0.045)).clamp(0.14, 0.72)
    this.normalNode = heightNormal(relief.add(micro.mul(0.00004)).sub(troilite.mul(0.00006)))
  }
}
