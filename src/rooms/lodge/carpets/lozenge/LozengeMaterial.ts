import type {Node} from 'three/webgpu'

import {float, max, min, mix, normalWorldGeometry, positionGeometry, select, texture, vec2, vec3} from 'three/tsl'

import lodgeInterior from '#src/lib/gallery/lodgeInterior/layout.ts'
import {insideBy, visibleDetail, worldNormalToView} from '#src/lib/materials/filters.ts'
import noiseTile from '#src/lib/materials/noiseTile.ts'

import WoolMaterial from '../base/WoolMaterial.ts'
import {dyes} from '../lib/palette.ts'
import tone from '../lib/tone.ts'
import pattern from './pattern.ts'

type Float = Node<'float'>

const {size: [width, depth]} = lodgeInterior.rug
/** texels along either side of the noise */
const tile = 128
/** how wide a weft row is, in meters */
const row = 0.006
const palette = {
  charcoal: tone(dyes.charcoal),
  cream: tone(dyes.cream),
  ochre: tone(dyes.ochre),
  rust: tone(dyes.rust),
  madder: tone(dyes.madder),
  slate: tone(dyes.slate),
}
/** Shapes that all grow at the rate of one distance share its footprint, so it is only derived once. Every edge is filtered against it. */
const outlines = (distance: Float, name: string) => {
  const pixel = distance.fwidth().toVar(name)
  return (edge: Float | number) => insideBy(distance.sub(edge), pixel)
}

/**
 * The flat-woven wool of the lozenge kilim, drawn on the top face of a thin box, whose sides show the binding.
 *
 * The pattern is computed per pixel and needs no texture. The wool’s grain and the drift of its dye come from two reads of one small tile of noise, whose mips average out before it can crawl.
 */
export default class LozengeMaterial extends WoolMaterial {
  constructor() {
    super('Lozenge kilim')
    // The sheen the kilim always had
    this.specularIntensity = 1
    const noise = this.own(noiseTile({
      name: 'Kilim wool',
      seed: 'kilim',
      size: tile,
    }))
    const place = positionGeometry.xz.toVar('carpetPlace')
    const ax = place.x.abs().toVar('carpetX')
    const az = place.y.abs().toVar('carpetZ')
    const pixel = place.fwidth()
    const footprint = max(pixel.x, pixel.y).toVar('carpetFootprint')
    // Field: a nested lozenge medallion and four small diamonds near the corners.
    const [reachX, reachZ] = pattern.medallion
    // Scaled to meters, so the edges lie apart by true distances.
    const meters = Math.min(reachX, reachZ) * 0.7
    const lozenge = ax.div(reachX).add(az.div(reachZ)).mul(meters).toVar('carpetLozenge')
    const insideLozenge = outlines(lozenge, 'carpetLozengePixel')
    const ring = (radius: number) => insideLozenge(radius * meters)
    // Latches all run one way, in whole columns from tip to tip of the medallion, like the teeth of a comb. None stands on the tips, where it would join its mirror image into a bar.
    const {halfWidth, period: latchPeriod} = pattern.latches
    const column = ax.div(latchPeriod).fract().sub(0.5).abs().mul(latchPeriod)
    const latch = insideBy(column.sub(halfWidth), pixel.x).mul(ring(1.098)).mul(ax.lessThan(reachX - latchPeriod).toFloat()).mul(visibleDetail(footprint, 0.03))
    let field: Node<'vec3'> = mix(palette.rust, palette.charcoal, max(ring(1), latch))
    field = mix(field, palette.cream, ring(0.93))
    field = mix(field, palette.madder, ring(0.87))
    field = mix(field, palette.ochre, ring(0.62))
    field = mix(field, palette.charcoal, ring(0.56))
    field = mix(field, palette.slate, ring(0.5))
    field = mix(field, palette.cream, ring(0.26))
    field = mix(field, palette.madder, ring(0.17))
    const spot = ax.sub(width / 2 - 0.55).abs().add(az.sub(depth / 2 - 0.5).abs()).toVar('carpetSpot')
    const insideSpot = outlines(spot, 'carpetSpotPixel')
    field = mix(field, palette.ochre, insideSpot(0.17))
    field = mix(field, palette.charcoal, insideSpot(0.11))
    field = mix(field, palette.cream, insideSpot(0.05))
    // Border: a chain of whole diamonds between cream lines, which runs on round every corner through a diamond standing on the miter.
    const {band: [from, to], chains: [chainX, chainZ], inset, reach} = pattern.border
    const edgeX = float(width / 2).sub(ax).toVar('carpetEdgeX')
    const edgeZ = float(depth / 2).sub(az).toVar('carpetEdgeZ')
    const edge = min(edgeX, edgeZ).toVar('carpetEdge')
    const side = select(edgeX.lessThan(edgeZ), vec3(az, chainZ.half, chainZ.period), vec3(ax, chainX.half, chainX.period)).toVar('carpetSide')
    const link = side.x.sub(side.y).div(side.z).fract().sub(0.5).abs().mul(2).mul(reach).add(edge.sub(inset).abs())
    const corner = edgeX.sub(inset).abs().add(edgeZ.sub(inset).abs())
    const diamond = select(side.x.greaterThan(side.y), corner, link).toVar('carpetDiamond')
    // The same width for both of them, as the distance kinks between neighboring diamonds and jumps nowhere.
    const insideDiamond = outlines(diamond, 'carpetDiamondPixel')
    let border: Node<'vec3'> = mix(palette.madder, palette.ochre, insideDiamond(reach))
    border = mix(border, palette.charcoal, insideDiamond(reach - 0.022))
    border = mix(border, palette.cream, insideDiamond(reach - 0.045))
    const edgePixel = edge.fwidth().toVar('carpetEdgePixel')
    const within = (distance: number) => insideBy(edge.sub(distance), edgePixel)
    let weave: Node<'vec3'> = mix(field, palette.charcoal, within(0.3))
    weave = mix(weave, palette.cream, within(0.27))
    weave = mix(weave, border, within(to))
    weave = mix(weave, palette.cream, within(from))
    weave = mix(weave, palette.charcoal, within(0.06))
    // Wool: weft rows, single yarns and dye-lot drift (abrash) in long bands.
    const grain = texture(noise, place.mul(vec2(260 / tile, 130 / tile))).sub(0.5).toVar('carpetGrain')
    // Smoother between its texels, which here lie far apart, than a texture’s own filter.
    const lot = place.mul(vec2(0.6, 6)).toVar('carpetLot')
    const drift = texture(noise, lot.floor().add(lot.fract().smoothstep(0, 1)).add(0.5).div(tile)).level(float(0)).r.sub(0.5)
    const phase = place.y.mul(Math.PI * 2 / row).toVar('carpetPhase')
    const rows = visibleDetail(footprint, row).toVar('carpetRows')
    const shade = phase.sin().mul(0.04).mul(rows).add(grain.r.mul(0.11).mul(visibleDetail(footprint, 0.008))).add(drift.mul(0.07)).add(1)
    const top = normalWorldGeometry.y.greaterThan(0.5)
    this.dye(select(top, weave.mul(shade), palette.charcoal.mul(0.8)), 0.9)
    const pile = grain.gb.mul(0.26).mul(visibleDetail(footprint, 0.01))
    const tilt = vec3(pile.x, 0, pile.y.add(phase.cos().mul(0.12).mul(rows)))
    this.normalNode = worldNormalToView(select(top, normalWorldGeometry.add(tilt), normalWorldGeometry).normalize())
  }
}
