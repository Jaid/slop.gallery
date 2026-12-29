import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'
import type {BufferGeometry} from 'three/webgpu'

import {attribute, mix, mx_noise_float, positionGeometry} from 'three/tsl'
import {Color, MeshStandardNodeMaterial, SphereGeometry, Vector3} from 'three/webgpu'

import {ring} from '#src/lib/gallery/curios/lattice.ts'
import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import Dish from '../base/Dish.ts'
import {coloredLattice, linearColor, paint} from '../lib/pigment.ts'

const scarlet = 0xD8_31_18
const vermilion = 0xED_4E_23
const seam = 0x90_23_1A
const joint = 0xFF_9A_53
const horn = 0x82_27_19
/** Sections measured in centimeters along a limb: center, radii across and up, dorsal color. */
type Section = readonly [x: number, y: number, z: number, width: number, height: number, hex: number]

/** A continuous tapered shell, with its narrow belly turned away from the back whatever heading it takes. */
function shell(sections: Array<Section>, sides: number) {
  const centers = sections.map(([x, y, z]) => new Vector3(x, y, z))
  const rows = sections.map(([, , , width, height, hex], i) => {
    const tangent = centers[Math.min(i + 1, centers.length - 1)].clone().sub(centers[Math.max(0, i - 1)]).normalize()
    const across = new Vector3(tangent.z, 0, -tangent.x)
    across.normalize()
    const up = tangent.clone().cross(across)
    const dorsal = new Color(hex)
    const belly = new Color(0xFF_AD_6A)
    return ring(sides, angle => {
      const c = Math.cos(angle)
      return {
        position: centers[i].clone().addScaledVector(across, width * Math.sin(angle)).addScaledVector(up, height * c).toArray(),
        values: dorsal.clone().lerp(belly, Math.max(0, -c) ** 2 * 0.6).toArray(),
      }
    })
  })
  const cap = (i: number) => ({
    position: centers[i].toArray(),
    values: linearColor(sections[i][5]),
  })
  return coloredLattice(rows, cap(0), cap(centers.length - 1))
}
/** Five shingled abdominal plates over a tapering, slightly curled tail, spread out into five leaves of a fan. */
function abdomen(detail: number) {
  const sections: Array<Section> = []
  for (let i = 0; i < 5; i++) {
    const z = -11.2 + i * 1.56
    const x = (along: number) => -1.65 * (1 - (i + along / 1.56) / 5) ** 2
    const w = 1.75 + i * 0.25
    const y = 1.28 + i * 0.17
    sections.push([x(0), y, z, w * 0.87, y * 0.74, seam], [x(0.19), y + 0.019, z + 0.19, w, y * 0.96, vermilion], [x(1.43), y + 0.156, z + 1.43, w * 0.97, y * 0.86, scarlet])
  }
  sections.push([0, 2.15, -3.2, 2.8, 1.75, seam])
  const parts = [shell(sections, 12 * detail)]
  for (let i = -2; i <= 2; i++) {
    const angle = i * 0.36 - 0.22
    parts.push(shell([[0, 1.02, 0.66, 0.69, seam], [2.4, 0.69, 1.04, 0.58, vermilion], [4.6, 0.48, 1.18, 0.36, scarlet], [5.4, 0.41, 0.64, 0.25, horn]].map(([along, y, width, height, red]) => [-1.6 + Math.sin(angle) * along + i * 0.23, y + (2 - Math.abs(i)) * 0.12, -10.8 - Math.cos(angle) * along, width * (i === 0 ? 1.2 : 0.88), height, red]), 6 * detail))
  }
  return parts
}
function limbs(side: number, detail: number) {
  const parts: Array<BufferGeometry> = []
  const mirrored = (sections: Array<Section>, sides: number) => shell(sections.map(([x, y, z, w, h, pigment]) => [x * side, y, z, w, h, pigment]), sides * detail)
  // The four walking legs bend out, then back under the body to their pointed feet.
  for (let i = 0; i < 4; i++) {
    const z = -3.1 + 1.55 * i
    const knee = 5.2 + 0.48 * i
    parts.push(mirrored([[2.5, 2, z, 0.45, 0.42, joint], [knee, 2.45, z - 1.4 + 0.46 * i, 0.48, 0.41, scarlet], [knee + 0.57, 1.78, z - 1.94 + 0.48 * i, 0.33, 0.32, joint], [knee + 0.85, 0.61, z - 3.1 + 0.65 * i, 0.24, 0.25, vermilion], [knee + 0.5, 0.14, z - 4.3 + 0.78 * i, 0.06, 0.06, horn]], 5))
  }
  // An elbow and narrow wrist before the swollen palm; the crusher is distinctly broader than the cutter.
  const width = side === 1 ? 2.35 : 1.62
  const advance = side === 1 ? 0 : 1.1
  parts.push(mirrored([[2.35, 2.4, 2.3, 0.84, 0.75, joint], [5.5, 2.1, 2.9, 1.17, 0.97, scarlet], [6.8, 1.55, 4.5, 1.04, 0.98, vermilion], [6.95, 1.48, 5.3, 0.79, 0.72, joint]], 7))
  parts.push(mirrored([[6.9, 1.48, 5.05, 0.8, 0.71, seam], [7.6, 1.7, 6.3, width * 0.85, 1.3, vermilion], [8, 1.75, 8.3, width, 1.6, scarlet], [8.2, 1.47, 9.9, width * 0.8, 1.17, scarlet], [9, 1.29, 11.6 + advance, width * 0.44, 0.75, scarlet], [8.6, 1.04, 13.85 + advance, side === 1 ? 0.64 : 0.36, 0.44, seam], [7.45, 0.95, 15 + advance, 0.09, 0.08, horn]], 8))
  parts.push(mirrored([[7.3, 1.51, 9.3, width * 0.63, 0.95, scarlet], [6.1, 1.35, 10.85, width * 0.44, 0.77, vermilion], [5.75, 1.22, 12.65 + advance, 0.5, 0.48, seam], [6.45, 1.14, 14.15 + advance, 0.09, 0.08, horn]], 6))
  // A black eye on a short stalk, and the long whip rising between the claws and bowing out over one.
  parts.push(mirrored([[1.25, 3.3, 5.2, 0.49, 0.48, scarlet], [2.06, 4.05, 6.3, 0.37, 0.38, vermilion]], 6))
  const eye = new SphereGeometry(0.46, 7 * detail, 4 * detail)
  parts.push(paint(eye.translate(side * 2.07, 4.1, 6.4), 0x21_18_10))
  const steps = 10 * detail
  parts.push(mirrored(Array.from({length: steps + 1}, (_, i): Section => {
    const t = i / steps
    const r = 0.24 * (1 - t) + 0.047
    return [1.06 + 9.8 * t ** 1.8, 3.2 + 3.45 * Math.sin(Math.PI * t) + 0.5 * t, 5.8 + (11.9 + advance) * Math.sin(t * 1.77), r, r, i < 2 * detail ? vermilion : horn]
  }), 4))
  return parts
}

/** The entire lobster, antennae and all, travels as one piece. */
export default class Lobster extends Dish {
  readonly id = 'boiled-lobster'
  readonly mass = 0.56
  readonly reach = 0.32
  readonly scales = [0.7, 1, 1.1] as const
  readonly shapes: ReadonlyArray<PickupShape> = [
    {
      kind: 'box',
      size: [0.063, 0.052, 0.217],
      position: [-0.003, 0.026, -0.045],
      border: 0.02,
    },
    ...[-1, 1].map((side): PickupShape => ({
      kind: 'box',
      size: [0.039, 0.031, 0.112],
      position: [side * 0.077, 0.0155, 0.106],
      border: 0.013,
    })),
  ]
  readonly title = 'Boiled lobster'

  createModel(detail = 1) {
    const carapace = shell([[0, 2.2, -3.9, 2.7, 1.88, seam], [0, 2.43, -3.64, 3.06, 2.2, vermilion], [0, 2.53, -2.35, 3.39, 2.53, scarlet], [0, 2.63, 1.28, 3.49, 2.63, scarlet], [0, 2.67, 3.3, 3.11, 2.32, vermilion], [0, 2.7, 5.55, 2.31, 1.45, scarlet], [0, 3.15, 6.64, 0.64, 0.52, seam], [0, 3.29, 8.1, 0.09, 0.1, vermilion]], 12 * detail)
    const geometry = mergeParts([carapace, ...abdomen(detail), ...limbs(-1, detail), ...limbs(1, detail)]).scale(0.01, 0.01, 0.01)
    const material = new MeshStandardNodeMaterial({roughness: 0.3})
    const p = positionGeometry
    const footprint = p.fwidth().length()
    const mottle = mx_noise_float(p.mul(136)).add(mx_noise_float(p.mul(315)).mul(0.56)).smoothstep(0.05, 0.73)
    const freckles = mx_noise_float(p.mul(840)).smoothstep(0.34, 0.64).mul(visibleDetail(footprint, 0.0025))
    // The cervical suture curves down either side of the carapace. Neither the legs nor the claws share the marking.
    const neck = p.z.sub(0.017).add(p.x.abs().mul(0.29)).abs().smoothstep(0.0024, 0.0005).mul(p.y.smoothstep(0.02, 0.035)).mul(p.x.abs().smoothstep(0.036, 0.029))
    const pigment = attribute<'vec3'>('color', 'vec3')
    material.colorNode = pigment.mul(mix(1, 0.47, mottle)).mul(mix(1, 0.48, freckles)).mul(mix(1, 0.52, neck))
    material.roughnessNode = mottle.mul(0.18).add(0.22)
    material.normalNode = heightNormal(freckles.mul(0.00024).sub(neck.mul(0.0009)))
    return new PickupModel([{
      name: 'lobster-shell',
      geometry,
      material,
    }])
  }
}
