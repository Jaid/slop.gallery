import type {Node} from 'three/webgpu'

import {texture, vec2} from 'three/tsl'
import {DataTexture, LinearFilter, LinearMipmapLinearFilter, MirroredRepeatWrapping, SRGBColorSpace} from 'three/webgpu'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

/** A weaver’s chart: squared paper on which every square is one dye. */
export type ChartPlan = {
  /** how wide a square is, in meters */
  cell: number
  columns: number
  /** the color of a square as 0xRRGGBB, counted from the middle of a quartered carpet or else from its corner at −x and −z */
  dye: (column: number, row: number) => number
  /** a number from 0 to 1 that goes along with the dye, 1 by default */
  mark?: (column: number, row: number) => number
  name: string
  /** whether the chart is a quarter of the carpet, which the others mirror */
  quartered: boolean
  rows: number
}

/** The chart as a texture with a texel per square. Up close, the squares keep crisp edges; from afar, they filter like any other texture. */
export default class Chart {
  readonly map: DataTexture

  constructor(private readonly plan: ChartPlan) {
    const {columns, dye, mark, name, quartered, rows} = plan
    const data = new Uint8Array(columns * rows * 4)
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const color = dye(column, row)
        data.set([color >> 16 & 255, color >> 8 & 255, color & 255, Math.round((mark?.(column, row) ?? 1) * 255)], (row * columns + column) * 4)
      }
    }
    const map = new DataTexture(data, columns, rows)
    map.name = name
    map.colorSpace = SRGBColorSpace
    if (quartered) {
      map.wrapS = MirroredRepeatWrapping
      map.wrapT = MirroredRepeatWrapping
    }
    map.magFilter = LinearFilter
    map.minFilter = LinearMipmapLinearFilter
    map.generateMipmaps = true
    map.anisotropy = graphicsProfile.surfaceAnisotropy
    map.needsUpdate = true
    this.map = map
  }

  /** The dye and mark at `thread`, where the yarn at `place` comes from, both in meters from the middle of the carpet. Neighboring dyes run into each other over `bleed` squares. */
  read(thread: Node<'vec2'>, place: Node<'vec2'>, bleed: number) {
    const {cell, columns, quartered, rows} = this.plan
    const middle = quartered ? vec2(0) : vec2(columns / 2, rows / 2)
    const at = thread.div(cell).add(middle)
    // The pixel is measured on the unperturbed cloth, so a stray yarn never picks a blurrier mip.
    const coordinates = place.div(vec2(columns * cell, rows * cell))
    const border = at.add(0.5).floor()
    const width = place.fwidth().div(cell).clamp(bleed, 1)
    const crisp = border.add(at.sub(border).div(width).clamp(-0.5, 0.5))
    return texture(this.map, crisp.div(vec2(columns, rows))).grad(coordinates.dFdx(), coordinates.dFdy())
  }
}
