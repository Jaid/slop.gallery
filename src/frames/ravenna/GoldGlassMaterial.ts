import type {FrameSurface} from '../lib/materials/frameAttributes.ts'

import {atan, float, Fn, If, mix, mx_cell_noise_float, vec2, vec3, vec4} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {insideBy, riseNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import {acrossPixel, footprintOf, scattered} from '../lib/materials/carving.ts'
import {fittedPeriod, frameSurface, fromCorner} from '../lib/materials/frameAttributes.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {burnishedReflectionOutputs} from '../lib/materials/GiltMaterial.ts'

export const field = {
  from: 0.018,
  middle: 0.065,
  to: 0.112,
}
export const roundelRadius = 0.042
const rows = 9
const chip = (field.to - field.from) / rows
const repeat = 16 // chips per lozenge
/** The chips round a point: which one it lies in and where in it, how far from its edge, its tone and the height of its tilted face over the mortar. */
function chips(surface: FrameSurface) {
  const seen = visibleDetail(footprintOf(surface), chip * 1.6)
  const at = fromCorner(surface, field.middle)
  const radius = at.length().toVar()
  // xy: cell coordinates, z: lapis, w: garnet. The change of laying direction at a corner is hidden under its gold bezel.
  const layout = Fn(() => {
    const tile = vec4(0).toVar()
    If(radius.lessThan(roundelRadius), () => {
      const v = radius.div(roundelRadius).mul(5)
      const ring = v.floor()
      const sectors = ring.add(1).mul(8)
      const u = atan(at.y, at.x.add(1e-8)).div(2 * Math.PI).add(0.5).mul(sectors).add(0.5).mod(sectors)
      // Select whole chips, not a star painted across their faces. Successive rings narrow each of the eight rays to a single chip.
      const acrossRay = u.floor().div(sectors).mul(8).add(0.5).fract().sub(0.5).abs().mul(2)
      const ray = acrossRay.oneMinus().pow(2).mul(0.66).add(0.25)
      // The heart is a single round garnet chip; no pinwheel of slivers at the pole.
      const heart = ring.equal(0)
      tile.assign(vec4(heart.select(0.5, u), heart.select(v.mul(0.5).add(0.5), v), ring.add(0.5).div(5).greaterThan(ray).select(1, 0), heart.select(1, 0)))
    }).Else(() => {
      // Leave a clear gold course between the last complete lozenge and the bezel rather than sawing through a blue chip at the miter.
      const end = field.middle - roundelRadius - chip
      const period = fittedPeriod(surface.openingHalf, chip * repeat, end, true)
      const along = surface.along.mul(repeat).div(period)
      const t = surface.reach.sub(field.from).div(field.to - field.from)
      // Slightly wandering courses, with both bindings still meeting a full row.
      const v = t.mul(rows).add(along.mul(0.61).sin().mul(t.mul(Math.PI).sin()).mul(0.13))
      const row = v.floor()
      const u = along.add(0.5).add(row.mod(2).mul(0.32)).add(along.mul(0.84).add(row).sin().mul(0.12))
      const x = u.floor().add(repeat / 2).mod(repeat).sub(repeat / 2).abs()
      const y = row.sub(4).abs()
      const inRun = surface.along.abs().lessThan(surface.openingHalf.add(end))
      const diamond = x.add(y).equal(3).and(inRun).select(1, 0)
      tile.assign(vec4(u, v, diamond, x.add(y).equal(0).and(inRun).select(1, 0)))
    })
    return tile
  })().toVar()
  const cell = layout.xy.floor()
  const local = layout.xy.fract().sub(0.5)
  // Rounded, as the interpolated member can land a hair under a whole number, where the noise would take the next cell.
  const seed = surface.member.round().mul(29).add(3)
  // A roundel straddles a miter. Both members must give each of its radial chips the same tilt and tone.
  const key = vec3(cell, radius.lessThan(roundelRadius).select(91, seed))
  const tone = mix(float(0.5), mx_cell_noise_float(key), seen).toVar()
  const slant = vec2(mx_cell_noise_float(key.add(7)), mx_cell_noise_float(key.add(17))).sub(0.5)
  const q = local.abs().sub(0.4)
  const edge = q.max(0).length().add(q.x.max(q.y).min(0)).sub(tone.mul(0.025).add(0.057))
  const face = edge.smoothstep(0.025, -0.09)
  return {
    edge,
    height: face.mul(local.dot(slant).mul(0.0036).add(0.0021)).mul(seen),
    layout,
    radius,
    seen,
    tone,
  }
}

/** Gold leaf fused under clear glass. Each tessera has a slightly tilted face, a rounded shoulder and a bed of ocher mortar showing through its joints. Only the inlaid chips are colored glass all the way through. */
export default class GoldGlassMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
    })
    const surface = frameSurface()
    const pixel = footprintOf(surface).toVar()
    const {edge, layout, radius, seen, tone} = chips(surface)
    const glass = mix(float(0.92), insideBy(edge, pixel.div(chip)), seen)
    const foil = mix(vec3(0.76, 0.39, 0.099), vec3(1, 0.75, 0.36), tone)
    // The matrix and the circular insets keep their own average tone even when a chip no longer fills a pixel.
    const inset = insideBy(radius.sub(roundelRadius), pixel)
    const motif = visibleDetail(pixel, chip * 3)
    const blue = mix(mix(float(12 / (rows * repeat)), float(0.72), inset), layout.z, motif)
    const red = mix(mix(float(1 / (rows * repeat)), float(0.04), inset), layout.w, motif)
    const enamel = blue.add(red).min(1)
    const glassColor = foil.mul(enamel.oneMinus()).add(vec3(0.014, 0.09, 0.25).mul(blue)).add(vec3(0.32, 0.019, 0.035).mul(red))
    this.colorNode = mix(vec3(0.09, 0.05, 0.024), glassColor, glass)
    this.metalnessNode = glass.mul(enamel.mul(-0.78).add(0.93))
    const {rise, spread} = acrossPixel(point => chips(point).height)
    this.roughnessNode = scattered(mix(float(0.76), tone.mul(0.13).add(0.218), glass), spread)
    this.clearcoatRoughnessNode = scattered(float(0.22), spread)
    this.normalNode = riseNormal(rise)
    this.clearcoatNode = glass.mul(0.6)
    this.clearcoatNormalNode = this.normalNode
    this.mrtNode = burnishedReflectionOutputs()
  }
}
