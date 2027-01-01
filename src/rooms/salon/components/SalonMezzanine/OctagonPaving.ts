import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, max, mix, normalWorldGeometry, positionWorld, vec2} from 'three/tsl'

import {salonMezzanine} from '#src/lib/gallery/salonMezzanine.ts'
import {inside, line} from '#src/lib/materials/filters.ts'
import {TravertineFloorMaterial} from '#src/lib/materials/travertine/index.ts'

/** Pale octagonal tiles with black cabochons and a double border following the guard, honed rather than mirrored. */
export default class OctagonPaving extends TravertineFloorMaterial {
  constructor() {
    const {size, center, width, chamfer} = salonMezzanine
    const tile = 0.5
    super({
      origin: center,
      tile,
      reflections: false,
    })
    const stone = this.colorNode as Node<'vec3'>
    const p = positionWorld.xz.sub(vec2(...center))
    const edge = p.abs().sub(vec2(size[0] / 2 - width, size[1] / 2 - width))
    // The black outer course forms one full threshold stone across the opening, instead of cutting through a row of cabochons.
    const toWall = float(width).sub(edge.x.max(edge.y))
    const inset = toWall.min(max(edge.x, edge.y, edge.x.add(edge.y).add(chamfer).mul(Math.SQRT1_2)))
    const local = p.div(tile).fract().sub(0.5).abs().mul(tile)
    const corner = local.x.add(local.y).sub(tile * Math.SQRT1_2)
    const nero = color(hsl.integer(38, 17, 18)).mul(stone.r.mul(0.5).add(0.75))
    const field = mix(stone, nero, inside(corner.negate()))
    const seam = line(corner.max(local.x.max(local.y).sub(tile / 2)), 0.0016)
    const border = max(inside(inset.sub(0.28)), line(inset.sub(0.35), 0.018))
    const paved = mix(field.mul(float(1).sub(seam.mul(0.48))), nero, border)
    const nosing = mix(paved, color(hsl.integer(75, 64, 69)), line(inset.sub(0.243), 0.009))
    this.roughnessNode = (this.roughnessNode as Node<'float'>).sub(border.mul(0.2))
    this.colorNode = mix(color(hsl.integer(30, 75, 32)), nosing, normalWorldGeometry.y.step(0.5))
  }
}
