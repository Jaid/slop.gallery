import type {FloorFinish} from './base/LaidWoodMaterial.ts'
import type {Boards} from './woods.ts'

import hsl from 'okhsl'
import {timbers, WoodColor} from 'wood-materials'

import PlankFloorMaterial from './PlankFloorMaterial.ts'

/** dark walnut boards along z, of the same wood as the Cell’s paneling and beams, a little lighter */
const boards: Boards = {
  layout: {
    angle: Math.PI / 2,
    width: 0.14,
    length: [1.3, 2.6],
    bevel: 0.002,
    seam: 0.001,
    seed: 31,
  },
  timber: {
    ...timbers.walnut,
    title: 'Cell walnut boards',
    color: new WoodColor({
      dark: hsl.integer(50, 50, 18),
      light: hsl.integer(56, 54, 34),
      ring: hsl.integer(51, 46, 9),
      variation: 0.2,
    }),
  },
}
/** thick, glossy varnish, which mirrors the room through a blur, as strongly at grazing angles as looking down */
const varnish: FloorFinish = {
  roughness: {
    mirrored: 0.15,
    matte: 0.72,
  },
  reflection: {
    strength: 0.2,
    grazingStrength: 0,
    gaussianBlur: 13,
    loss: 0,
  },
}

/** The Cell’s floor: varnished walnut boards, mirroring the room where `reflections` lets them. */
export default function createCellFloor(reflections: boolean) {
  return new PlankFloorMaterial(boards, reflections, varnish)
}
