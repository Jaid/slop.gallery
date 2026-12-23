import type {FrameSurface} from '../lib/materials/frameAttributes.ts'

import {atan, color, float, Fn, If, max, min, mix, mx_cell_noise_float, roughness, select, vec2, vec3, vec4} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {insideBy, riseNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {acrossPixel, footprintOf, scattered} from '../lib/materials/carving.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import frameStudio from '../lib/materials/frameStudio.ts'

/** The stones round a point of the band from `inner` to `outer` meters out: which one it lies in and where, how far from its seam, its tone and the height of its tilted, beveled table. */
function stones(surface: FrameSurface, inner: number, outer: number) {
  const radius = (outer - inner) / 1.9
  const pitch = Math.sqrt(3)
  // UV within a run of smalti (one tile per integer), then two IDs for its bed. The square corner tablets use both members’ common XY, so even the tilt of a tile continues across the miter.
  const bed = Fn(() => {
    const out = vec4().toVar()
    If(surface.along.abs().greaterThan(surface.openingHalf.add(inner)), () => {
      const q = surface.position.xy.abs().sub(surface.opening).sub((inner + outer) / 2).div((outer - inner) / 2)
      const h = max(q.x.abs(), q.y.abs())
      const radial = h.mul(6).min(5.99999)
      const vertical = q.x.abs().greaterThan(q.y.abs())
      const along = select(vertical, q.y, q.x).div(h.max(0.0001))
      const side = select(vertical, q.x.sign(), q.y.sign().mul(2))
      out.assign(vec4(along.add(1).mul(radial.floor().add(0.5)), radial, side.sub(8), surface.position.x.sign().mul(2).add(surface.position.y.sign())))
    }).Else(() => {
      // Fit a whole number of overlapping fans between the middle and each corner tablet.
      const half = surface.openingHalf.add(inner)
      const x = surface.along.div(half).mul(half.div(pitch * radius).round().max(1))
      const y = surface.reach.sub(inner).div(radius).add(0.28)
      const row = y.mul(2).floor()
      const local = (course: typeof row) => vec2(x.sub(course.mul(0.5)).add(0.5).fract().sub(0.5).mul(pitch), y.sub(course.mul(0.5)))
      // The crown of the preceding course hides the feet of two fans behind it.
      const previous = row.sub(1)
      const course = select(local(previous).length().lessThan(1), previous, row)
      const p = local(course)
      const radial = p.length().mul(6).min(5.99999)
      const ring = radial.floor()
      // Each arc starts half a stone out of register with the next. Wider arcs need more stones, not wider ones.
      const phase = atan(p.x, p.y.max(1e-6)).div(Math.PI).mul(ring.mul(2).add(3)).add(ring.mul(0.5))
      out.assign(vec4(phase, radial, course, x.sub(course.mul(0.5)).add(0.5).floor().add(surface.member.round().mul(111))))
    })
    return out
  })().toVar()
  const ring = bed.y.floor()
  const cell = vec3(bed.x.floor(), ring.add(bed.z.mul(8)), bed.w)
  const stoneSize = radius / 6
  const fade = visibleDetail(footprintOf(surface), stoneSize)
  const tone = mix(float(0.5), mx_cell_noise_float(cell), fade).toVar()
  const f = bed.xy.fract().sub(0.5)
  const edges = float(0.5).sub(f.abs()).mul(vec2(stoneSize * 1.2, stoneSize))
  const seam = min(edges.x, edges.y)
  // A tilted table and a softened cut edge. Fade their heights together before individual tesserae are smaller than a pixel.
  const cant = vec2(tone, mx_cell_noise_float(cell.add(37))).sub(0.5)
  const bevel = max(float(0.0012).sub(seam), 0)
  return {
    bed,
    cell,
    fade,
    height: f.dot(cant).mul(0.0021).sub(bevel.mul(0.6)).mul(fade),
    radius,
    ring,
    seam,
    tone,
  }
}

/** Gold sandwich glass, cut into little wedges laid along the arcs rather than printed with arcs over a square grid. Each wedge has its own gold, bedding angle and reflection. */
export default class SmaltiMaterial extends MeshPhysicalNodeMaterial {
  constructor(inner: number, outer: number) {
    super({
      envMap: frameStudio,
      clearcoat: 0.28,
    })
    const surface = frameSurface()
    const footprint = footprintOf(surface)
    const {bed, cell, fade, radius, ring, seam, tone} = stones(surface, inner, outer)
    const glass = mix(float(0.91), insideBy(float(0.00032).sub(seam), footprint), fade)
    // Peacock-blue hearts, a bronze line defining each scallop and a pale electrum course inside it. Most of the field is warm leaf.
    const gold = mix(color(0xBE_81_2E), color(0xFF_DF_88), tone)
    const border = mix(color(0xA6_6C_29), color(0xD6_A5_4F), tone)
    const pale = mix(color(0xF6_CF_70), color(0xFF_ED_B7), tone)
    const blue = mix(color(0x12_52_53), color(0x2F_81_84), tone)
    const enamel = ring.lessThan(2).or(bed.z.lessThan(-3).and(ring.equal(3)).and(cell.x.mod(2).equal(0)))
    const stone = select(enamel, blue, select(ring.equal(5), border, select(ring.equal(4), pale, gold)))
    const mortar = color(0x79_57_37)
    const pattern = visibleDetail(footprint, radius * 0.6)
    this.colorNode = mix(mortar, mix(gold, stone, pattern), glass)
    this.metalnessNode = glass.mul(mix(0.85, select(enamel, 0.35, 0.9), pattern))
    const {rise, spread} = acrossPixel(point => stones(point, inner, outer).height)
    this.roughnessNode = scattered(mix(float(0.7), tone.mul(0.12).add(0.29), glass), spread)
    this.clearcoatRoughnessNode = scattered(float(0.34), spread)
    const normal = riseNormal(rise)
    this.normalNode = normal
    this.clearcoatNormalNode = normal
    // The rough tiles reflect the frame studio. None are polished enough to need a screen-space ray.
    this.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  }
}
