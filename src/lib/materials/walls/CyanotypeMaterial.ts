import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_cell_noise_float, mx_cell_noise_vec3, mx_noise_float, select, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '../filters.ts'
import {turn} from '../sdf.ts'
import {wallPlane} from './wallPlane.ts'

type Float = Node<'float'>
type Vec2 = Node<'vec2'>

/** A contact print of a fern frond. Unbend the stem, then shear each leaflet back down to its attachment to evaluate just the nearest one. */
function fern(q: Vec2, pixel: Float) {
  const h = q.y.add(0.35)
  const t = h.div(0.7).clamp(0, 1)
  const x = q.x.sub(t.mul(t).mul(0.134)).add(0.035)
  const out = x.abs()
  const width = t.mul(-0.003).add(0.0038)
  const stem = insideBy(out.sub(width).max(h.negate()).max(h.sub(0.7)), pixel)
  // Two ranks of pinnae arch away from the rachis, half a station apart so the left and right tips interleave.
  const stagger = select(x.lessThan(0), float(0.022), float(0))
  const y = h.sub(out.mul(out).mul(2.1)).sub(out.mul(0.46))
  const station = y.sub(stagger).div(0.044).round().mul(0.044).add(stagger)
  const span = station.sub(0.068).div(0.62).clamp(0, 1).pow(0.66).mul(Math.PI).sin().max(0)
  const length = span.mul(0.176).add(0.009)
  const s = out.div(length).clamp(0, 1)
  const halfWidth = s.mul(s.oneMinus()).mul(4).sqrt().mul(span.mul(0.015).add(0.003))
  const fromRib = y.sub(station).abs()
  // Each pinna is itself divided almost to its rib. The divisions fade when they get too small to resolve.
  const division = out.sub(fromRib.mul(0.82)).mul(530).cos().mul(visibleDetail(pixel, 0.014))
  const lobes = division.mul(0.34).add(0.66)
  const margin = fromRib.sub(halfWidth.mul(lobes)).max(out.sub(length)).max(float(0.073).sub(station)).max(station.sub(0.681))
  // The tips lifted slightly off the sheet. Light leaked under them, softening their edges and printing the thin blades less densely than the veins.
  const pinna = insideBy(margin, pixel.max(s.mul(s).mul(0.004).add(0.0008)))
  const rib = fromRib.smoothstep(0, 0.0032).oneMinus()
  const tissue = fromRib.div(halfWidth.max(0.0001)).clamp(0, 1).mul(-0.21).add(division.mul(0.09)).add(0.64)
  return stem.max(pinna.mul(mix(tissue, float(0.95), rib)))
}
/** Staggered specimens, each with its own lean, handedness and size. The frond, including its turned tips, fits wholly inside its sheet of the repeat. */
function impressions(p: Vec2, pixel: Float) {
  const pitch = vec2(0.58, 0.87)
  const columns = p.div(pitch)
  const grid = vec2(columns.x, columns.y.add(mx_cell_noise_float(columns.x.floor().add(17))))
  const roll = mx_cell_noise_vec3(grid.floor())
  const local = grid.fract().sub(0.5).mul(pitch)
  const angle = roll.x.sub(0.5).mul(1.12)
  const scale = roll.y.mul(0.18).add(0.84)
  const q = vec2(local.x.mul(angle.cos()).add(local.y.mul(angle.sin())), local.y.mul(angle.cos()).sub(local.x.mul(angle.sin()))).div(scale)
  return fern(vec2(select(roll.z.lessThan(0.5), q.x.negate(), q.x), q.y), pixel.div(scale)).mul(roll.y.mul(0.24).add(0.72))
}

/** Herbarium paper, washed in Prussian blue with two exposures of pale fern silhouettes. No embossed leaves: the only relief is in the rag paper. */
export default class CyanotypeMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super({
      name: 'Herbarium cyanotype',
      roughness: 0.9,
    })
    const {p, pixel} = wallPlane()
    const wash = mx_noise_float(p.mul(2.3)).mul(0.19).add(mx_noise_float(p.mul(vec2(6, 15))).mul(0.14)).add(0.5)
    const tooth = mx_noise_float(p.mul(vec2(80, 118))).mul(visibleDetail(pixel, 0.013))
    const fiber = mx_noise_float(p.mul(vec2(51, 350))).mul(visibleDetail(pixel, 0.005))
    const paper = color(hsl.integer(135, 20, 85)).mul(fiber.mul(0.14).add(tooth.mul(0.16)).add(1))
    const blue = mix(color(hsl.integer(252, 78, 26)), color(hsl.integer(240, 69, 39)), wash).mul(tooth.mul(0.17).add(1))
    const print = impressions(p, pixel)
    // A smaller, softer ghost print slips between the sharp specimens, as if the paper had been exposed twice.
    const ghost = impressions(turn(p, 0.22).mul(1.31).add(vec2(0.26, 0.31)), pixel.mul(1.31).max(0.004))
    this.colorNode = mix(mix(blue, color(hsl.integer(225, 52, 60)), ghost.mul(0.57)), paper, print.mul(wash.mul(0.15).add(0.83)))
    this.roughnessNode = float(0.92).sub(wash.mul(0.07)).add(tooth.mul(0.04))
    this.normalNode = heightNormal(fiber.mul(0.0001).add(tooth.mul(0.00022)))
  }
}
