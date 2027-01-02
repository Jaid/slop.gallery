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
/** The cuts of a wall’s baseboard: like those of its other trim, or back into an opening right at an end, where nothing is left of it beside the opening. */
export function baseboardCuts(wall: Wall): EndCuts {
  const [start, end] = trimCuts(wall, wall.baseboardMiters)
  const inset = (index: 0 | 1, cut: EndCut | undefined): EndCut | undefined => {
    const reach = wall.baseboardInsets?.[index]
    return reach ? {
      reach: -reach,
      slant: 0,
    } : cut
  }
  return [inset(0, start), inset(1, end)]
}
/** The cuts of a wall’s plaster, which only outside corners need: in an inside one, the plaster of both walls ends behind the other’s face. */
export const plasterCuts = (wall: Wall) => trimCuts(wall, [-(wall.outsideCorners?.[0]?.slant ?? 0), -(wall.outsideCorners?.[1]?.slant ?? 0)])
/**
 * Between which places along a wall its parts follow its curve or slope: past an end at an outside corner, they run on straight and level, so they meet the next wall’s whatever this one does before.
 * At its other ends, what reaches past them follows it on, like a board over the end of a raking wall.
 */
export function wallRun({width, outsideCorners, miters, baseboardMiters = miters}: Wall): readonly [number, number] {
  const reach = (end: 0 | 1) => (outsideCorners?.[end] || (baseboardMiters?.[end] ?? 0) < 0 ? width / 2 : Infinity)
  return [-reach(0), reach(1)]
}
/** Moves the coordinate `x` along the wall at `depth` in front of its center line to where the cuts leave it, before the wall bends: from an end onto its cut, and from beyond a cut back onto it. */
export function cutTo({width}: Wall, cuts: EndCuts, x: number, depth: number) {
  const side = x < 0 ? -1 : 1
  const cut = cuts[side < 0 ? 0 : 1]
  if (!cut) {
    return x
  }
  const end = width / 2 + cut.reach - cut.slant * depth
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
