import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import hsl from 'okhsl'
import {atan, color, cos, float, Fn, If, Loop, mix, mx_cell_noise_float, mx_cell_noise_vec3, mx_noise_float, positionLocal, sin, vec2, vec3} from 'three/tsl'

import {heightNormal, insideBy, slopeNormal} from '#src/lib/materials/filters.ts'

import {amountNode} from '../lib/canvasSurface.ts'
import {threadCoverage} from '../lib/coverage.ts'
import latticeCell from '../lib/latticeCell.ts'

/** how the pane froze over: the material’s fields */
export type RimeKnobs = {
  /** how thick the ferns and the rime grow, from bare glaze at 0 to their full white at 1 */
  frost: Amount
  /** how far the frost reaches in from the edges, as a share of the work’s shorter side, at most 35 cm */
  reach: Amount
  /** how large the ferns and facets are against the size they were made at, which the position is divided by already */
  scale: Amount
}
type Float = Node<'float'>
type Vec2 = Node<'vec2'>

/** how far apart the ferns of the three generations sprout at scale 1, in meters: long feathers, finer ones growing between them and the tiny ones the rime along the edges is made of */
export const fernPitches = [0.07, 0.022, 0.006] as const
/** how far apart a fern’s barbs grow along its stem, against the fern’s pitch */
const barbShare = 0.034
/** how far forward a fern’s barbs reach from its stem, as the cotangent of their angle to it, about 55°, and a barb’s barbules from the barb, about 45° */
const barbLean = 0.7
const barbuleLean = 1
const barbSine = Math.sin(Math.atan(1 / barbLean))
/** how far apart a barb’s barbules grow, against its barbs’ spacing */
const barbuleShare = 0.3
/** half a stem’s, a barb’s and a barbule’s width at the root, against the fern’s pitch */
const stemShare = 0.009
const barbWidthShare = 0.0048
const barbuleWidthShare = 0.0022
/** how much frost a fern’s feather holds between its barbs, so from afar it reads as a pale plume */
const plume = 0.22
/** how far a fern’s stem bends away from straight over a pitch, at most, in radians */
const bend = 0.4
/** how far apart the facets of the rime lie, each tilting its own way, in meters at scale 1 */
export const facetPitch = 0.0007
/** how steeply a rime facet tilts at most, in meters per meter */
const facetSlope = 0.32
/**
 * Feather frost, the ferns of ice that grow over a cold window, `pitch` apart: two sprout in each square of a lattice, and each grows away from the nearest edge of the work, bending a little, a stem with barbs leaning forward on either side and barbules leaning forward off the barbs. Its barbs are longest halfway up the stem and each grows to a length of its own, so the feather’s outline is ragged. It ends within a pitch, so the ferns of the 3 × 3 squares round a point are all that can reach it, and they overlap where they meet.
 * Stems, barbs and barbules are drawn from their exact distances, no narrower than a pixel but no brighter over it than they are wide, and the feather holds a little frost between its barbs; barbs and barbules too dense for the pixels fade into it, so from afar a fern settles into a pale plume instead of crawling.
 */
const fernLayer = (pitch: number, layer: number) => Fn(([position, halfExtent, pixel]: [Vec2, Vec2, Float]) => {
  const base = position.div(pitch).floor().toVar()
  const frost = float(0).toVar()
  const barbPitch = barbShare * pitch
  const barbulePitch = barbuleShare * barbPitch
  const barbClear = pixel.smoothstep(barbPitch * 0.15, barbPitch * 0.5).oneMinus()
  const barbuleClear = pixel.smoothstep(barbulePitch * 0.15, barbulePitch * 0.5).oneMinus()
  // Two sprouts in each square, so the ferns crowd and overlap like frost does.
  Loop(18, ({i}) => {
    const square = i.div(2)
    const cell = base.add(vec2(float(square.mod(3)), float(square.div(3))).sub(1))
    const stream = float(i.mod(2)).mul(4).add(layer * 16)
    const random = mx_cell_noise_vec3(vec3(cell, stream))
    const shape = mx_cell_noise_vec3(vec3(cell, stream.add(1)))
    const sprout = cell.add(random.xy.mul(0.8).add(0.1)).mul(pitch)
    const from = position.sub(sprout).toVar()
    // A fern reaches less than a pitch from its sprout, so only the nearer sprouts are worked out.
    If(from.dot(from).lessThan(pitch * pitch), () => {
      // Away from the nearest edge, sharpened toward whichever edge is nearer, so ferns stand square on the sides and lean in at the corners.
      const toward = sprout.div(halfExtent)
      const away = toward.mul(toward.abs().pow(vec2(3))).negate()
      const angle = atan(away.y, away.x).add(random.z.sub(0.5).mul(1.1))
      const along = vec2(cos(angle), sin(angle))
      const u = from.dot(along)
      // Bent along a parabola, one way or the other, so no two ferns run alike.
      const across = from.dot(vec2(along.y.negate(), along.x)).sub(u.mul(u).mul(shape.x.sub(0.5).mul(bend / pitch))).abs()
      // Its stem at most 0.75 of a pitch long and its barbs at most 0.24 long, so with their lean and the bend it never reaches a point a pitch away, while the sprouts outside the 3 × 3 squares round a point lie at least 1.1 pitches away.
      const reach = shape.y.mul(0.35).add(0.4).mul(pitch)
      const growth = u.div(reach).clamp()
      // Thickest a little way up, sprouting from a point and thinning to the tip.
      const stem = threadCoverage(across, growth.oneMinus().mul(0.75).add(0.25).mul(growth.mul(9).clamp().sqrt()).mul(stemShare * pitch), pixel).mul(u.smoothstep(0, reach.mul(0.06))).mul(insideBy(u.sub(reach), pixel))
      // Each barb grows to a length of its own, longest halfway up the stem.
      const barbPhase = u.sub(across.mul(barbLean)).div(barbPitch)
      const barb = barbPhase.round()
      const rootGrowth = barb.mul(barbPitch).div(reach).clamp()
      const length = rootGrowth.mul(Math.PI).sin().pow(0.6).mul(mx_cell_noise_float(vec3(barb, cell.x.add(cell.y.mul(57)), stream.add(2))).mul(0.55).add(0.45)).mul(shape.z.mul(0.4).add(0.6).mul(reach).mul(0.32))
      const fromBarb = barbPhase.sub(barb).mul(barbPitch * barbSine)
      const share = across.div(length.max(1e-6))
      const onBarb = insideBy(across.sub(length), pixel)
      const barbs = threadCoverage(fromBarb.abs(), share.oneMinus().max(0).mul(0.7).add(0.3).mul(barbWidthShare * pitch), pixel).mul(onBarb)
      // Barbules lean forward off the barb, each side no further than halfway to the next barb.
      const barbulePhase = across.sub(fromBarb.abs().mul(barbuleLean)).div(barbulePitch)
      const toBarbule = barbulePhase.sub(barbulePhase.round()).abs().mul(barbulePitch * Math.SQRT1_2)
      const barbuleLength = share.oneMinus().max(0).mul(0.45 * barbPitch * barbSine)
      const barbules = threadCoverage(toBarbule, barbuleWidthShare * pitch, pixel).mul(insideBy(fromBarb.abs().sub(barbuleLength), pixel)).mul(onBarb)
      // Barbs and barbules too dense for the pixels to tell apart fade into the frost of the feather they make.
      const feather = share.oneMinus().max(0).mul(onBarb).mul(barbClear.oneMinus().mul(0.3).add(plume))
      frost.assign(frost.max(stem.max(barbs.mul(barbClear)).max(barbules.mul(barbuleClear).mul(0.8)).max(feather)))
    })
  })
  return frost
}, {
  position: 'vec2',
  halfExtent: 'vec2',
  pixel: 'float',
  return: 'float',
})
const fernLayers = fernPitches.map((pitch, index) => fernLayer(pitch, index + 3))
/** how deep into the frost each generation of ferns grows, from where it starts to where it is full */
const fernDepths = [[0.22, 0.5], [0.38, 0.7], [0.7, 1]] as const

/**
 * A frozen window over the print: ferns of ice grow in from its edges and close up into a crust of rime along them, under a glaze of clear ice that lies over all of it.
 *
 * The frost reaches in by a share of the work’s shorter side, furthest in the corners, where two edges cool it, and its front is ragged. Three generations of ferns grow there, each away from the nearest edge: long feathers, finer ones between them and, along the edges, tiny ones that close up into rime. Each facet of the frost tilts its own way and glitters, while a pixel spanning several of them shows a rougher, paler crust. The ice glaze is glossy over all of it, a little uneven, and tints the print a cold blue.
 */
export default function paintRime(material: MeshPhysicalNodeMaterial, {fine, footprint, image, luminance, position, uvPerMeter}: CanvasSurface, knobs: RimeKnobs) {
  const scale = amountNode(knobs.scale)
  const frost = amountNode(knobs.frost)
  // Worked out in a function of its own, so the pixel’s footprint is taken before any branch, where its derivatives would be undefined, and the ferns are only worked out where they grow.
  const frosted = Fn(() => {
    const pixel = footprint.div(scale).toVar('rimePixel')
    // In meters, whatever the scale: the frost grows in from the work’s own edges.
    const halfExtent = vec2(0.5).div(uvPerMeter).toVar('rimeHalfExtent')
    const reach = halfExtent.x.min(halfExtent.y).mul(amountNode(knobs.reach).mul(2)).min(0.35)
    const toward = vec2(1).sub(halfExtent.sub(positionLocal.xy.abs()).div(reach)).max(0)
    const ragged = mx_noise_float(position.mul(3.2)).mul(0.3).add(mx_noise_float(position.mul(13)).mul(0.22)).add(mx_noise_float(position.mul(41)).mul(0.08))
    const depth = toward.length().add(ragged).toVar('rimeDepth')
    const halfExtentScaled = halfExtent.div(scale).toVar('rimeHalfExtentScaled')
    const cover = float(0).toVar('rimeCover')
    If(depth.greaterThan(fernDepths[0][0]), () => {
      // Warped a little, so barbs and stems wander like crystals that grew rather than lines that were drawn.
      const warped = position.add(vec2(mx_noise_float(position.mul(60)), mx_noise_float(position.mul(60).add(9.7))).mul(0.0012)).toVar('rimeWarped')
      cover.assign(fernLayers[0](warped, halfExtentScaled, pixel).mul(depth.smoothstep(...fernDepths[0])))
      If(depth.greaterThan(fernDepths[1][0]), () => {
        cover.assign(cover.max(fernLayers[1](warped, halfExtentScaled, pixel).mul(depth.smoothstep(...fernDepths[1])).mul(0.85)))
      })
      If(depth.greaterThan(fernDepths[2][0]), () => {
        cover.assign(cover.max(fernLayers[2](warped, halfExtentScaled, pixel).mul(0.55).add(0.45).mul(depth.smoothstep(...fernDepths[2]))))
      })
    })
    return cover.mul(frost).min(1)
  })().toVar('rimeFrosted')
  // Each facet of frost tilts its own way and flashes on its own; from afar they fade into a rough crust.
  const facet = latticeCell(position, facetPitch, 6).random(0)
  const tilt = vec2(cos(facet.x.mul(2 * Math.PI)), sin(facet.x.mul(2 * Math.PI))).mul(facet.y.sqrt().mul(facetSlope)).mul(fine(facetPitch))
  const glaze = mx_noise_float(position.mul(7)).mul(0.6).add(mx_noise_float(position.mul(23)).mul(0.25))
  // Grains of frost a little brighter and duller than one another, which settle to their average from afar.
  const frostColor = color(hsl.integer(232, 38, 94)).mul(luminance.mul(0.22).add(0.78)).mul(facet.z.sub(0.5).mul(fine(facetPitch)).mul(0.22).add(1))
  material.colorNode = mix(image.mul(color(hsl.integer(236, 22, 97))), frostColor, frosted.mul(0.9))
  material.normalNode = slopeNormal(tilt.mul(frosted))
  material.roughnessNode = mix(float(0.16), fine(facetPitch).oneMinus().mul(0.2).add(0.42), frosted)
  material.clearcoatNode = frosted.mul(-0.6).add(0.85)
  material.clearcoatRoughness = 0.05
  material.clearcoatNormalNode = heightNormal(glaze.mul(0.00028))
  material.sheenNode = frosted.mul(0.8)
  material.sheenColor.set(hsl.integer(230, 45, 90))
  material.sheenRoughness = 0.35
}
