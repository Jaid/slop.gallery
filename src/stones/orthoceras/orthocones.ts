import type {Node} from 'three/webgpu'

import {float, max, mix, select, vec3} from 'three/tsl'

import {insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import {cellRandom} from '../lib/cells.ts'

type Float = Node<'float'>

/** A section through a bed of long nautiloid shells, swept into an approximate alignment by the current. */
export function orthocones(bed: Node<'vec3'>, pixel: Float, silt: Float) {
  const pocketSize = vec3(0.32, 0.136, 0.185)
  const lattice = bed.div(pocketSize)
  const pocket = lattice.floor().toVar()
  const random = cellRandom(pocket, 7).toVar()
  const habit = cellRandom(pocket, 8).toVar()
  const center = cellRandom(pocket, 9).sub(0.5).mul(vec3(0.14, 0.12, 0.2)).add(0.5)
  const local = lattice.fract().sub(center).mul(pocketSize).toVar()
  // With the jitters and tilts here, the longest and widest cone (25.6 × 7 cm) has room to spare in its pocket.
  const bearing = habit.x.mul(0.54).sub(0.27)
  const dip = habit.y.mul(0.32).sub(0.16)
  const direction = select(habit.z.lessThan(0.5), float(-1), float(1))
  const axis = vec3(bearing.cos(), dip, bearing.sin()).normalize().mul(direction)
  const axial = local.dot(axis).toVar()
  const radial = local.dot(local).sub(axial.pow2()).max(0).sqrt().toVar()
  const length = random.y.pow(0.7).mul(0.116).add(0.14)
  const lengthwise = axial.div(length).add(0.5).clamp().toVar()
  const aperture = length.mul(random.z.mul(0.026).add(0.11))
  const radius = mix(float(0.0026), aperture, lengthwise)
  const width = pixel.mul(1.2).min(0.006) // never bleed through a pocket wall
  const outline = insideBy(max(radial.sub(radius), axial.abs().sub(length.mul(0.5))), width).toVar()
  const wall = insideBy(radius.sub(0.0025).sub(radial), width).toVar()
  // Concave septa get farther apart toward the aperture. The last, open chamber is filled with sediment.
  const growth = lengthwise.mul(3.2).add(1).toVar()
  const rate = habit.x.mul(4.2).add(7.6).toVar()
  const curve = habit.y.mul(0.29).add(0.23)
  const phase = growth.log2().mul(rate).add(radial.div(radius).clamp().pow2().mul(curve)).add(habit.x)
  const interval = length.mul(Math.LN2 / 3.2).div(rate).mul(growth)
  const chambered = lengthwise.smoothstep(0.77, 0.88).oneMinus()
  const partition = insideBy(phase.add(0.5).fract().sub(0.5).abs().sub(0.103), width.div(interval)).toVar()
  const septa = mix(float(0.206), partition, visibleDetail(pixel.div(interval), 1)).mul(chambered)
  const siphuncle = insideBy(radial.sub(0.0016), width).mul(chambered).mul(visibleDetail(pixel, 0.006))
  const spar = mix(float(0.34), float(0.63), habit.z).mul(chambered).add(septa.mul(0.57)).add(siphuncle.mul(0.36))
  const shell = outline.mul(select(random.x.lessThan(silt.mul(0.86).add(0.39)), float(1), float(0)))
    .mul(visibleDetail(pixel, 0.098)).toVar()
  return {
    shell,
    wall: shell.mul(wall),
    calcite: shell.mul(spar.max(wall.mul(0.93)).clamp()),
    tint: habit.z,
  }
}
