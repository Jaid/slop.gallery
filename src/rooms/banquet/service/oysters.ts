import type {Finish, FoodPiece} from './modeling.ts'

import {attribute, float, mix, mx_noise_float, normalView, positionLocal, positionViewDirection, vec3} from 'three/tsl'
import {Float32BufferAttribute, MeshPhysicalNodeMaterial, SphereGeometry} from 'three/webgpu'

import {mergeParts} from '#src/lib/geometry.ts'
import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import {studioEnvironment} from '#src/lib/materials/metal.ts'

import {finish, mixFinish, point, ring, skin} from './modeling.ts'

const chalk = finish(0xDD_D4_B7, 0.63)
const shale = finish(0x51_4F_55, 0.77)
const mauve = finish(0xCB_B7_CA, 0.2)
const nacre = finish(0xF5_EB_D8, 0.17)
const celadon = finish(0x9E_CB_C1, 0.2)
const frill = finish(0x70_72_57, 0.23)
const flesh = finish(0xE5_CE_A9, 0.18)
/** Three half shells with their hinges turned loosely inward. The single pearl rests in the largest cup. */
export default function oysters(detail: number): Array<FoodPiece> {
  return [0.31, 2.45, 4.65].map((turn, i) => {
    const scale = [1.04, 0.92, 0.98][i]
    const parts: FoodPiece['parts'] = [{
      geometry: oyster(detail, i + 0.56).scale(scale, scale * 1.14, scale),
      material: 'shell',
    }]
    if (!i) {
      const pearl = new SphereGeometry(0.013, 20 * detail, 12 * detail)
      parts.push({
        geometry: pearl.scale(1.02, 0.97, 1).translate(0.005, 0.047, -0.014),
        material: 'pearl',
      })
    }
    return {
      name: ['pearl-oyster', 'fluted-oyster', 'cupped-oyster'][i],
      position: [0.084 * Math.sin(turn), 0, 0.084 * Math.cos(turn)],
      turn,
      parts,
    }
  })
}

/** Aragonite on the inside, chalk scales outside and a wash of liquor over the meat. */
export function oysterMaterial() {
  const material = new MeshPhysicalNodeMaterial({
    envMap: studioEnvironment,
    envMapIntensity: 0.85,
    clearcoatRoughness: 0.075,
    iridescenceIOR: 1.47,
  })
  const pigment = attribute<'vec4'>('foodFinish', 'vec4')
  const radius = attribute<'float'>('shellRadius', 'float')
  const shell = radius.greaterThanEqual(0).toFloat()
  const lining = pigment.w.smoothstep(0.22, 0.55).oneMinus().mul(shell)
  const grain = mx_noise_float(positionLocal.mul(140))
  const growth = radius.mul(98).add(grain.mul(2)).sin().mul(visibleDetail(radius.fwidth(), 0.065)).mul(shell)
  const facing = normalView.dot(positionViewDirection).abs()
  const orient = vec3(0, 2.8, 4.8).add(radius.mul(6)).add(facing.mul(5)).cos().mul(0.22).add(0.78)
  material.name = 'Oyster and mother-of-pearl'
  material.colorNode = pigment.rgb.mul(mix(vec3(1), orient, lining.mul(0.76))).mul(growth.mul(0.055).add(grain.mul(0.12)).add(1))
  material.normalNode = heightNormal(growth.mul(0.00026).add(grain.mul(0.00027)))
  material.roughnessNode = pigment.w
  material.clearcoatNode = mix(float(0.9), float(0.06), pigment.w.smoothstep(0.28, 0.62))
  material.iridescenceNode = lining.mul(0.84)
  material.iridescenceThicknessNode = radius.mul(260).add(grain.mul(58)).add(300)
  return material
}

function oyster(detail: number, seed: number) {
  // Run from the concave lining over the fluted lip, then back down over the shell’s overlapping growth scales. +z is the wide end, −z the narrow hinge.
  const section: ReadonlyArray<readonly [number, number, Finish]> = [
    [0.26, 0.0075, nacre],
    [0.6, 0.013, celadon],
    [0.8, 0.023, nacre],
    [0.94, 0.034, mauve],
    [0.975, 0.036, chalk],
    [1, 0.037, nacre],
    [0.995, 0.031, shale],
    [0.9, 0.028, chalk],
    [0.934, 0.025, shale],
    [0.76, 0.017, chalk],
    [0.79, 0.015, shale],
    [0.54, 0.005, chalk],
    [0.34, 0, shale],
  ]
  const around = 42 * detail
  const rows = section.map(([r, height, color], row) => ring(around, a => {
    const flute = Math.cos(9 * a + 1.1 * Math.sin(2 * a + seed) + seed + 0.8 * r)
    const irregular = 1 + 0.045 * Math.cos(3 * a + seed) + 0.026 * Math.sin(5 * a + seed * 2)
    const reach = r * irregular * (1 + 0.045 * r * flute)
    const x = 0.058 * reach * Math.sin(a) * (0.85 + 0.29 * Math.cos(a)) + 0.006 * r * Math.cos(2 * a + seed)
    const z = (0.071 + 0.007 * Math.cos(a)) * reach * Math.cos(a)
    const y = height * (1 + r * (0.19 * Math.cos(a) + 0.17 * flute + 0.09 * Math.sin(2 * a + seed)))
    const tint = row < 4 ? mixFinish(color, nacre, 0.45 + 0.35 * Math.cos(2 * a + 4 * r + seed)) : mixFinish(color, shale, 0.14 * (1 - flute))
    return point(x, y, z, tint)
  }))
  const shell = skin(rows, point(0, 0.007, 0, nacre), point(0, 0.001, 0, shale))
  // The lining gets its orient, the cut shell its growth lines. The flesh (−1) gets neither.
  const radii = new Float32Array(shell.getAttribute('position').count)
  for (const [i, [r]] of section.entries()) {
    radii.fill(r, i * around, (i + 1) * around)
  }
  shell.setAttribute('shellRadius', new Float32BufferAttribute(radii, 1))
  // The shucked oyster: the dark ruffled mantle folds back on itself around a plump, offset muscle.
  const mantle = skin(([[0.24, 0.032, flesh], [0.49, 0.03, flesh], [0.66, 0.02, flesh], [0.74, 0.017, frill], [0.88, 0.021, flesh], [1, 0.019, frill], [0.93, 0.012, flesh], [0.48, 0.007, flesh]] as const).map(([r, y, color]) => ring(21 * detail, a => {
    const fold = Math.cos(7 * a + 1.4 * Math.sin(2 * a + seed)) * (0.5 + 0.5 * Math.sin(a))
    const reach = r * (1 + 0.11 * fold * r + 0.19 * Math.sin(2 * a + 0.7))
    const x = 0.012 * (1 - r) + 0.03 * reach * Math.sin(a) * (1 - 0.27 * Math.cos(a))
    const z = -0.024 * (1 - r) + 0.048 * reach * Math.cos(a)
    return point(x, y + 0.004 * r * fold + 0.003 * Math.sin(a + 5 * r), z, mixFinish(color, flesh, 0.35 + 0.31 * Math.cos(a + seed)))
  })), point(0.012, 0.033, -0.024, flesh), point(0, 0.007, 0, flesh))
  const mantleRadii = new Float32Array(mantle.getAttribute('position').count)
  mantle.setAttribute('shellRadius', new Float32BufferAttribute(mantleRadii.fill(-1), 1))
  return mergeParts([shell, mantle])
}
