import type {FloorOrigin} from './cutFloor.ts'

import hsl from 'okhsl'
import {atan, color, float, mix, mx_noise_float, vec2} from 'three/tsl'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import PlanarMirrorMaterial from '../PlanarMirrorMaterial.ts'
import {cutFloor, floorPixel, floorPoint, strip} from './cutFloor.ts'

/** Blue lias flags sawn through a fossil bed: coiled ammonites with calcite septa and a peppering of little hollow crinoid stems, honed flush with the limestone. */
export default class AmmoniteFloorMaterial extends PlanarMirrorMaterial {
  constructor(origin: FloorOrigin, reflections: boolean) {
    const p = floorPoint(origin)
    const pixel = floorPixel()
    const slab = cutFloor(p, 0.87, 0.53, true)
    const grit = mx_noise_float(p.mul(155)).mul(visibleDetail(pixel, 0.012))
    const arris = slab.edge.add(grit.mul(0.001))
    const joint = strip(arris, 0.0019, pixel)
    super(null, {
      color: hsl.integer(0, 0, 100),
      roughness: 0.49,
      reflection: reflections ? {
        strength: 0.028,
        grazingStrength: 0.19,
        loss: 3.6,
        mask: joint.oneMinus(),
      } : undefined,
    })
    this.name = 'Ammonite limestone'
    const quarry = p.add(vec2(slab.roll(1), slab.roll(2)).mul(18))
    const bedding = mx_noise_float(quarry.mul(vec2(2, 7)))
    let stone = mix(color(hsl.integer(210, 13, 40)), color(hsl.integer(80, 17, 58)), slab.roll(3).mul(0.52).add(bedding.mul(0.27)).add(0.21))
    // Rust-colored, toothlike pressure seams break off and reappear along the bedding planes.
    const seam = mx_noise_float(quarry.mul(vec2(2.7, 11))).add(mx_noise_float(quarry.mul(vec2(95, 38))).mul(0.13)).add(grit.mul(0.045))
    const suture = seam.abs().smoothstep(0.012, 0.085).oneMinus().mul(bedding.smoothstep(0.12, 0.52)).mul(visibleDetail(pixel, 0.024))
    stone = mix(stone, color(hsl.integer(61, 25, 31)), suture.mul(0.72))
    // Each coil fits inside its jittered cell. The quarry coordinates jump at joints, so a fossil cut off by a mason never continues on the next flag.
    const cell = cutFloor(quarry, 0.33, 0.33, true)
    const q = cell.local.add(vec2(grit.mul(0.0008), mx_noise_float(quarry.mul(48)).mul(0.0026))).sub(vec2(cell.roll(0), cell.roll(1)).sub(0.5).mul(0.11))
    const turn = cell.roll(2).mul(2 * Math.PI)
    const s = vec2(q.dot(vec2(turn.cos(), turn.sin())), q.dot(vec2(turn.sin().negate(), turn.cos())).mul(cell.roll(6).mul(1.6).add(1)))
    const r = s.length().max(0.00001)
    const angle = atan(s.y, s.x).div(2 * Math.PI).add(0.5)
    // One turn triples the radius. At the angle cut the last turn ends in a flat aperture; the inner whorls match exactly across the cut.
    const outside = cell.roll(3).mul(0.062).add(0.043).mul(angle.sub(1).mul(Math.log(3)).exp())
    const seen = cell.roll(4).smoothstep(0.42, 0.53).mul(visibleDetail(pixel, 0.075))
    // Oblique cuts miss whorls and expose only fragments of others, feathering into the matrix where the spar has weathered out.
    const spar = mx_noise_float(quarry.mul(61)).add(grit.mul(0.32))
    const preserved = spar.mul(0.58).add(s.x.mul(14)).add(cell.roll(7).mul(0.7)).smoothstep(-0.42, 0.32)
    const fossil = insideBy(r.sub(outside), pixel).mul(seen).mul(preserved)
    const winding = r.div(outside).log().div(Math.log(3))
    const shellDistance = winding.add(0.5).fract().sub(0.5).abs().mul(r).mul(Math.log(3))
    const wall = strip(shellDistance, 0.0016, pixel)
    // Septa curve back as they approach the wall; the little chambers alternate between mudstone and crystalline fill.
    const chambers = angle.mul(16).add(winding.fract().mul(Math.PI).sin().mul(0.28))
    const septum = strip(chambers.add(0.5).fract().sub(0.5).abs().mul(r).mul(2 * Math.PI / 16), 0.0009, pixel)
    const chamber = mx_noise_float(vec2(chambers.floor(), winding.floor()).add(cell.roll(5).mul(31)))
    const calcite = mix(color(hsl.integer(73, 31, 56)), color(hsl.integer(88, 25, 78)), spar.mul(0.39).add(cell.roll(8).mul(0.34)).add(0.32).clamp(0, 1))
    let face = mix(stone, mix(color(hsl.integer(60, 21, 33)), calcite, chamber.mul(0.29).add(spar.mul(0.15)).add(0.28)), fossil)
    face = mix(face, calcite, wall.max(septum.mul(0.85)).mul(fossil))
    // Oblique sections of sea-lily stems: tiny light ellipses with a darker central canal.
    const stems = cutFloor(quarry, 0.065, 0.065, true)
    const center = vec2(stems.roll(6), stems.roll(7)).sub(0.5).mul(0.044)
    const axis = stems.roll(11).mul(Math.PI)
    const piece = stems.local.sub(center)
    const stem = vec2(piece.dot(vec2(axis.cos(), axis.sin())), piece.dot(vec2(axis.sin().negate(), axis.cos())).mul(stems.roll(8).mul(2.8).add(1))).length()
    const stemRadius = stems.roll(9).mul(0.006).add(0.0025)
    const shell = insideBy(stem.sub(stemRadius), pixel).sub(insideBy(stem.sub(stemRadius.mul(stems.roll(12).mul(0.47).add(0.1))), pixel)).mul(stems.roll(10).smoothstep(0.74, 0.81)).mul(fossil.oneMinus()).mul(visibleDetail(pixel, 0.018)).mul(spar.add(bedding).smoothstep(-0.64, 0.25))
    face = mix(face, calcite, shell.mul(0.8)).mul(grit.mul(0.13).add(bedding.mul(0.07)).add(1))
    this.colorNode = mix(face, color(hsl.integer(76, 11, 38)).mul(grit.mul(0.3).add(1)), joint)
    this.roughnessNode = float(0.5).add(grit.mul(0.08)).sub(fossil.mul(0.17)).add(joint.mul(0.31))
    this.normalNode = heightNormal(arris.smoothstep(0, 0.005).mul(0.0015).add(grit.mul(0.00017)))
  }
}
