import hsl from 'okhsl'
import {color, float, min, mix, mx_cell_noise_float, mx_noise_float, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {unit, wallCoordinates} from './coordinates.ts'

/** the tile pitch and half-width of the lime grout, in meters */
export const zelligeTile = {
  pitch: 0.12,
  joint: 0.0018,
} as const

/**
 * Sea-green glazed zellige: small, hand-cut tiles with irregular arrises, each fired to a different shade.
 * Glaze pools on the rounded edges and gathers in tiny pits. A slightly tilted, undulating face catches the light
 * differently on every tile; the recessed lime grout stays matte. Positions are in world meters on walls and ceiling.
 */
export default class ZelligeWallMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.3,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.7,
    })
    const {u, v, footprint} = wallCoordinates()
    const {pitch, joint} = zelligeTile
    const grid = vec2(u, v).div(pitch)
    const cell = grid.floor()
    const local = grid.fract().sub(0.5).mul(pitch)
    const random = (stream: number) => mx_cell_noise_float(vec3(cell, stream))
    const detail = visibleDetail(footprint, 0.012)
    const fine = visibleDetail(footprint, 0.004)
    // A shared world-space edge noise makes both sides of a joint agree, even at cell boundaries.
    const edgeNoise = mx_noise_float(vec2(u, v).mul(32)).mul(0.0012).mul(detail)
    const edge = min(float(pitch / 2).sub(local.x.abs()), float(pitch / 2).sub(local.y.abs())).add(edgeNoise)
    const tile = mix(float(1 - 4 * joint / pitch), insideBy(float(joint).sub(edge), footprint), detail)
    const shoulder = edge.sub(joint).div(0.008).clamp(0, 1).smoothstep(0, 1)
    const variation = random(1).mul(0.7).add(unit(mx_noise_float(vec3(u.mul(3), v.mul(3), 7))).mul(0.3))
    const glaze = mix(color(hsl.integer(188, 48, 23)), color(hsl.integer(179, 45, 46)), variation)
    const clouds = unit(mx_noise_float(vec3(u.mul(18), v.mul(18), 2)))
    const pits = unit(mx_noise_float(vec3(u.mul(160), v.mul(160), 8))).smoothstep(0.75, 0.88).mul(fine)
    const pooling = shoulder.oneMinus().mul(0.28)
    const face = glaze.mul(clouds.sub(0.5).mul(0.16).add(1).sub(pooling).sub(pits.mul(0.22)))
    const grout = color(hsl.integer(94, 9, 45)).mul(unit(mx_noise_float(vec3(u.mul(65), v.mul(65), 4))).mul(fine).mul(0.12).add(0.94))
    this.colorNode = mix(grout, face, tile)
    this.roughnessNode = mix(float(0.91), float(0.24).add(clouds.mul(0.12)).add(pits.mul(0.2)), tile)
    this.clearcoatNode = tile.mul(0.65)
    // The face returns to the joint at the arris so the per-tile tilt never jumps across cells.
    const tilt = local.x.mul(random(2).sub(0.5)).add(local.y.mul(random(3).sub(0.5))).mul(0.14)
    const waviness = mx_noise_float(vec3(u.mul(13), v.mul(13), 5)).mul(0.00045)
    this.normalNode = heightNormal(shoulder.mul(tilt.add(waviness).add(0.004)).sub(pits.mul(0.0002)).mul(detail))
  }
}
