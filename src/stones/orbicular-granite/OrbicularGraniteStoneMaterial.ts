import {color, float, mix, mx_noise_float, mx_noise_vec3, positionGeometry, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy} from '#src/lib/materials/filters.ts'

import {inclusionCell, stoneFootprint, stoneGrain} from '../lib/stoneField.ts'

/** Orbicular granite. Feldspar and dark biotite grow around mineral nuclei, leaving different rings in each cut through the rock. */
export default class OrbicularGraniteStoneMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({roughness: 0.31})
    this.name = 'Orbicular granite'
    const p = positionGeometry
    const footprint = stoneFootprint()
    const spacing = 0.39
    // Warp the whole volume before placing orbicules. There are no clipped circles at cell walls and no surface projection.
    const bed = p.add(mx_noise_vec3(p.mul(2.4)).mul(0.16)).mul(vec3(0.92, 1.13, 1)).add(vec3(1.14, 0.31, 0.64)).toVar()
    const cell = inclusionCell(bed.div(spacing), 0.12, 41)
    const size = cell.traits.x.mul(0.105).add(0.295).toVar()
    const radial = cell.offset.length().div(size).toVar()
    const direction = cell.offset.div(cell.offset.length().max(0.0001))
    const growth = radial.add(mx_noise_float(direction.mul(3.2).add(8)).mul(0.063)).toVar()
    const pixel = footprint.div(size.mul(spacing)).mul(1.8).min(0.12).toVar()
    const ring = (edge: number) => insideBy(growth.sub(edge), pixel)
    const orbicule = ring(1).toVar()
    const biotite = ring(0.91).sub(ring(0.73)).add(ring(0.55).sub(ring(0.45))).toVar()
    const core = ring(0.34).toVar()
    const grain = stoneGrain(p, footprint, 0.008)
    const grit = stoneGrain(p.add(9), footprint, 0.0032)
    const cloud = mx_noise_float(p.mul(27)).toVar()
    const dark = mix(color(0x22_2C_2E), color(0x58_61_65), grain.smoothstep(-0.53, 0.53))
    const crystals = stoneGrain(p.add(16), footprint, 0.024)
    const ground = mix(mix(dark, color(0x87_7F_78), 0.3), color(0xB4_A8_9E), grain.mul(0.45).add(crystals).add(cloud.mul(0.29)).smoothstep(-0.18, 0.62))
    // Elongated feldspar crystals radiate across the pale mantles from each nucleus.
    const rays = stoneGrain(direction.mul(0.22).add(cell.traits.mul(7)), footprint.div(radial.max(0.35)), 0.012)
    const feldspar = mix(color(0xB9_AC_9B), color(0xD1_C9_B9), cell.traits.y).mul(rays.mul(0.27).add(cloud.mul(0.23)).add(1))
    const mantle = mix(feldspar, dark, biotite.mul(cell.traits.z.mul(0.32).add(0.57)))
    const nucleus = mix(color(0x87_60_50), color(0xC3_94_7E), grain.add(cloud.mul(0.8)).smoothstep(-0.45, 0.52))
    const stone = mix(ground, mix(mantle, nucleus, core), orbicule)
    const mica = grit.smoothstep(0.13, 0.53)
    this.colorNode = stone.mul(grit.mul(0.27).add(grain.mul(0.32)).add(1)).mul(float(1).sub(mica.mul(0.49)))
    this.roughnessNode = float(0.36).sub(orbicule.mul(0.09)).add(biotite.mul(orbicule).mul(0.11)).add(mica.mul(0.12))
    this.normalNode = heightNormal(grit.mul(0.00008).add(grain.mul(0.0001)).sub(biotite.mul(orbicule).mul(0.000035)))
  }
}
