import type {WallOpening} from '../placement/wallGeometry.ts'

import {Vector2} from 'three/webgpu'

import {openingArc} from '../placement/wallGeometry.ts'
import {openingSegments} from './architecture.ts'

/** how many pieces the straight head of a rectangular opening is cut into, so that it can follow a round wall */
const straightDivisions = 128

/**
 * The outline of an opening in the wall’s plane: along its bottom, then over its head from the right jamb to the left one, which closes it down to the bottom again.
 * Its head comes in `headDivisions` pieces: for an arch as many chords as its wall’s cutter takes, see {@link openingSegments}, so the outline follows the edge the wall is cut along point by point. Whatever is lofted between two outlines gives both as many as the one on its wall.
 */
export default function openingOutline(hole: WallOpening, headDivisions = hole.profile === 'arch' ? openingSegments(hole) * 2 : straightDivisions) {
  if (hole.profile === 'round') {
    throw new RangeError('A round opening has no jambs to outline down to its bottom.')
  }
  const bottom = hole.bottom ?? 0
  const half = hole.width / 2
  const {radius, center} = openingArc(hole)
  const spring = Math.atan2(Math.sqrt(Math.max(0, radius ** 2 - half ** 2)), half)
  const head = Array.from({length: headDivisions + 1}, (_, i) => {
    if (hole.profile !== 'arch') {
      return new Vector2(hole.u + half - hole.width * i / headDivisions, hole.height)
    }
    const angle = spring + (Math.PI - spring * 2) * i / headDivisions
    return new Vector2(hole.u + Math.cos(angle) * radius, center + Math.sin(angle) * radius)
  })
  return [new Vector2(hole.u - half, bottom), new Vector2(hole.u + half, bottom), ...head]
}
