import type {Wall} from '../placement/wallGeometry.ts'

import {Vector3} from 'three/webgpu'

import {wallFace} from './architectureDimensions.ts'

/** Where a layer of a wall ends at a corner: `reach` meters past the end of the wall’s center line and `slant` meters less per meter out of it. */
export type EndCut = {
  reach: number
  slant: number
}
/** the cuts at a wall’s −x and +x ends, undefined where they stay square */
export type EndCuts = readonly [EndCut | undefined, EndCut | undefined]

const tolerance = 1e-6
/** The cuts of a wall’s trim with the given miters: along the bisector of a corner it is mitered in, and square in line with the next wall’s face round an outside corner it isn’t. */
export function trimCuts({outsideCorners, miters: defaultMiters}: Wall, miters = defaultMiters): EndCuts {
  const cut = (end: 0 | 1): EndCut | undefined => {
    const slant = miters?.[end] ?? 0
    const corner = outsideCorners?.[end]
    if (slant) {
      return {
        reach: -(corner?.inset ?? 0),
        slant,
      }
    }
    const reach = corner ? wallFace * corner.slant - corner.inset : 0
    // A wall that already runs on to the next one’s face keeps its end.
    return Math.abs(reach) > tolerance ? {
      reach,
      slant: 0,
    } : undefined
  }
  return [cut(0), cut(1)]
}
/** The cuts of a wall’s plaster, which only outside corners need: in an inside one, the plaster of both walls ends behind the other’s face. */
export const plasterCuts = (wall: Wall) => trimCuts(wall, [-(wall.outsideCorners?.[0]?.slant ?? 0), -(wall.outsideCorners?.[1]?.slant ?? 0)])
/**
 * Moves the coordinate `x` along the wall at `depth` in front of its center line to where the cuts leave it: from an end onto its cut, and from beyond a cut back onto it.
 * A curved wall is cut flat before it bends, so its coordinate follows the curve to where the cut, straight on from its end, crosses it there.
 */
export function cutTo({width, curveRadius}: Wall, cuts: EndCuts, x: number, depth: number) {
  const side = x < 0 ? -1 : 1
  const cut = cuts[side < 0 ? 0 : 1]
  if (!cut) {
    return x
  }
  const past = cut.reach - cut.slant * depth
  const end = width / 2 + (curveRadius ? curveRadius * Math.asin(past / (curveRadius - depth)) : past)
  const reach = side * x
  return side * (reach > width / 2 - tolerance ? end : Math.min(reach, end))
}
/** The upright planes of a wall’s ends in its frame, bent if it is, as its cuts leave them. */
export function endPlanes({width, curveRadius}: Wall, cuts: EndCuts) {
  return cuts.map((cut, end) => {
    const side = end ? 1 : -1
    const angle = curveRadius ? side * width / 2 / curveRadius : 0
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
    const along = new Vector3(side * cos, 0, side * sin)
    const inward = new Vector3(-sin, 0, cos)
    const point = curveRadius ? new Vector3(curveRadius * sin, 0, curveRadius - curveRadius * cos) : new Vector3(side * width / 2, 0, 0)
    return {
      point: point.addScaledVector(along, cut?.reach ?? 0),
      normal: along.addScaledVector(inward, cut?.slant ?? 0).normalize(),
    }
  })
}
