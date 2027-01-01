import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {attribute, float, mix, normalWorldGeometry, positionGeometry, texture, vec2, vec3} from 'three/tsl'
import {ClampToEdgeWrapping, DataTexture, HalfFloatType, LinearFilter, RGFormat} from 'three/webgpu'

import {insideBy, visibleDetail, worldNormalToView} from '#src/lib/materials/filters.ts'

import WoolMaterial from '../base/WoolMaterial.ts'
import pile from '../lib/pile.ts'
import Spool from '../lib/Spool.ts'
import tone from '../lib/tone.ts'
import {extent, grid, layerHeight, survey} from './terrain.ts'

/** contour lines carved into every layer */
const lines = 4
/** the blues of the water from the shore to the deepest, and how deep it gets where each but the first begins */
const blues = [hsl.integer(212, 62, 60), hsl.integer(222, 74, 47), hsl.integer(232, 82, 35)]
const depths = [0.14, 0.36]
/** How high the land rises and how deep the water is, as measured for cutting the felt, so what is drawn by it runs along the cut edges. */
function createTerrainMap() {
  const {columns, elevation, rows, water} = survey()
  const field = new Float16Array(columns * rows * 2)
  for (const [index, height] of elevation.entries()) {
    field[index * 2] = height
    field[index * 2 + 1] = water[index]
  }
  const map = new DataTexture(new Uint16Array(field.buffer, field.byteOffset, field.length), columns, rows, RGFormat, HalfFloatType)
  map.name = 'Trail map terrain'
  map.wrapS = ClampToEdgeWrapping
  map.wrapT = ClampToEdgeWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearFilter
  map.needsUpdate = true
  return map
}

/** Tufted wool, dyed by its layer, with the lake and the stream let into the lowest and the finer contours carved between the steps. */
export default class TrailMapMaterial extends WoolMaterial {
  constructor() {
    super('Trail map')
    const spool = new Spool('trail map')
    this.own(spool.map)
    const {columns, rows} = survey()
    const map = this.own(createTerrainMap())
    const place = positionGeometry.xz.toVar('mapPlace')
    const pixels = place.fwidth()
    const pixel = pixels.x.max(pixels.y).toVar('mapPixel')
    const wool = pile({
      pixel,
      place,
      spool,
      tuft: 0.0055,
    })
    const read = (at: Node<'vec2'>) => texture(map, at.add(vec2(...extent)).div(grid).add(0.5).div(vec2(columns, rows))).level(float(0))
    const land = read(place).toVar('mapLand')
    const reach = grid
    const rise = vec2(read(place.add(vec2(reach, 0))).r.sub(read(place.sub(vec2(reach, 0))).r), read(place.add(vec2(0, reach))).r.sub(read(place.sub(vec2(0, reach))).r)).div(reach * 2)
    const steepness = rise.length().max(0.35).toVar('mapSteepness')
    const dye = attribute<'vec4'>('dye', 'vec4')
    const height = positionGeometry.y
    // Only the faces of the layers themselves carry what the survey tells, not what is sewn on them.
    const layer = land.r.floor()
    const isGround = height.sub(layer.mul(layerHeight(1) - layerHeight(0)).add(layerHeight(0))).abs().lessThan(0.0007).toFloat().toVar('mapGround')
    const isValley = height.lessThan(layerHeight(0) + 0.0004).toFloat()
    /** how far the contour lines within a layer and the next layer’s edge lie off, in meters */
    const share = land.r.fract()
    const toLine = share.mul(lines).add(0.5).fract().sub(0.5).abs().div(steepness.mul(lines))
    const inner = share.smoothstep(0.6 / lines, 0.9 / lines).mul(share.smoothstep(1 - 0.6 / lines, 1 - 0.3 / lines).oneMinus())
    const groove = toLine.smoothstep(0.0012, pixel.add(0.0032)).oneMinus().mul(visibleDetail(pixel, 0.016)).mul(inner).mul(isGround)
    const foot = share.oneMinus().div(steepness).smoothstep(0, 0.02).oneMinus().mul(isGround).mul(layer.lessThan(7).toFloat())
    // Water deepens in steps, each its own blue, like the tints of a chart. The fire’s light holds little blue, so even the deepest stays light enough to read as water.
    const slopeOfWater = land.g.fwidth().max(0.0001).toVar('mapWaterPixel')
    const beyond = (depth: number) => insideBy(float(depth).sub(land.g), slopeOfWater)
    let water: Node<'vec3'> = tone(blues[0])
    for (const [index, depth] of depths.entries()) {
      water = mix(water, tone(blues[index + 1]), beyond(depth))
    }
    /** how many pixels the line between two blues is wide: 4 mm, but never less than one */
    const shoreWidth = float(0.004).div(pixel).max(1)
    const shores = depths.reduce<Node<'float'>>((sum, depth) => sum.add(land.g.sub(depth).abs().div(slopeOfWater).div(shoreWidth).smoothstep(0.5, 1.5).oneMinus()), float(0)).mul(visibleDetail(pixel, 0.016))
    const wet = land.g.smoothstep(-0.05, -0.02).mul(isValley)
    const lot = spool.readBroad(wool.row, 6, 5)
    const face = mix(dye.rgb, water, wet).mul(lot.r.mul(0.24).add(1))
    const carved = groove.add(shores.mul(wet)).mul(-0.34).add(1).mul(foot.mul(-0.45).add(1))
    this.dye(wool.color(face).mul(dye.w).mul(carved), 0.7)
    this.normalNode = worldNormalToView(normalWorldGeometry.add(vec3(wool.slope.x, 0, wool.slope.y)).normalize())
    this.roughnessNode = wool.roughness
  }
}
