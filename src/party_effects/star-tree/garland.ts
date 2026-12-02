import type {PartyOffset} from '../lib/partySite.ts'

import hsl from 'okhsl'

type FoilStar = {
  delay: number
  radius: number
  roll: number
  /** where the star comes to rest on the tree, relative to the portal */
  seat: PartyOffset
  tint: number
}

const base = -0.78
const green = hsl.integer(157, 83, 58)
const red = hsl.integer(19, 95, 59)
const gold = hsl.integer(80, 90, 77)
/** A green spiral for the fir and a counterwound cord of smaller gilt and ruby stars. Equal steps along the cord, rather than in height, keep its stars apart near the narrow tip. */
function strand(count: number, turns: number, gilded: boolean): Array<FoilStar> {
  return Array.from({length: count}, (_, i) => {
    const height = 1 - Math.sqrt(1 - i / (count - 1) * 0.9936)
    const angle = height * Math.PI * 2 * turns + (gilded ? 1.3 : 0)
    const reach = (1 - height) * (gilded ? 1.08 : 1)
    return {
      seat: [Math.cos(angle) * reach, base + 2.1 * height, 1.26 + Math.sin(angle) * reach],
      delay: height * 1.45 + (gilded ? 0.08 : 0),
      radius: (gilded ? 0.074 : 0.113) * (1 - 0.28 * height),
      roll: i * 2.4,
      tint: gilded ? (i % 3 === 0 ? red : gold) : green,
    }
  })
}

export const topper: FoilStar = {
  seat: [0, 1.39, 1.26],
  delay: 1.52,
  radius: 0.24,
  roll: 0,
  tint: gold,
}
/** The GPU flies the same Bézier arcs the camera frames: from the portal, via the control point, to the seat. The final drift is straight. */
export const garland = [...strand(92, 4.7, false), ...strand(43, -3.2, true), topper].map(star => {
  const [x, y, z] = star.seat
  return {
    ...star,
    control: [x * 1.32, y * 0.5 + 0.57, z * 0.4] as const,
    loose: [x * 1.42, y + 0.59, z + 0.35] as const,
  }
})
/** seconds to fly into place, the time the lowest stars lift off again and how long each takes to disappear */
export const flight = 0.65
export const release = 2.85
export const fading = 0.95
export const ripple = 0.4
/** Clearance below the portal to exhibit the tree at its designed height, including the lowest stars’ points. Raise the tree by any shortfall. */
export const clearance = 0.16 - base
