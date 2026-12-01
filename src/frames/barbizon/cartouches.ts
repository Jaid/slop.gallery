import type FrameProfile from '../lib/FrameProfile.ts'
import type {PlanePoint, RestingSurface} from '../lib/ornaments.ts'

import {corners, middles, place} from '../lib/frameGeometry.ts'
import {sheet, smoothPath, spiralPath, tube} from '../lib/ornaments.ts'

type Bed = {
  seat: RestingSurface
  under: RestingSurface
}

/** A casting bridges the little hollows under it; it does not take a kink at every turn of the torus. Its skirts still end in the actual wood. */
function castingBed(profile: FrameProfile, reach: RestingSurface): Bed {
  return {
    under: (x, y) => profile.heightAt(reach(x, y)),
    seat: (x, y) => profile.front - 0.057 * (Math.max(0, 0.11 - reach(x, y)) / 0.076) ** 1.5,
  }
}
/** A ribbon cast against the moulding. Its broad back sweeps out of the clasp and winds into a fine volute. The eye of the volute stays put when the curves are cut finer. */
function scroll(stem: ReadonlyArray<PlanePoint>, eye: PlanePoint, turns: number, width: number, {under, seat}: Bed, detail: number) {
  const [endX, endY] = stem.at(-1)!
  const radius = Math.hypot(endX - eye[0], endY - eye[1])
  const start = Math.atan2(endY - eye[1], endX - eye[0])
  const path = [...smoothPath(stem, 2 * detail), ...spiralPath(eye, start, start + turns * 2 * Math.PI, radius, radius * 0.2, 16 * detail).slice(1)]
  const [tipX, tipY] = path.at(-1)!
  const bed: RestingSurface = (x, y) => {
    const floor = under(x, y)
    // The thin tail winds down into the wood. Elsewhere only the broad clasp bridges the cove; the ribbon stands at most its width off it.
    const lift = Math.min(1, Math.hypot(x - tipX, y - tipY) / (width * 0.6)) ** 2
    return floor - 0.001 + lift * (0.001 + Math.min(width, Math.max(0, seat(x, y) - floor)))
  }
  return tube(path, t => width * (0.03 + 0.97 * Math.sin(Math.PI * (0.17 + t * 0.83)) ** 0.82), bed, {
    kind: 1,
    sides: 4 * detail,
    flatten: 0.65,
    foot: (x, y) => under(x, y) - 0.002,
  })
}
/** Half the corner clasp, curling in along the top member. Its reflection across the miter curls down the other one. Coordinates are relative to the corner of the image. */
const cornerScroll = (bed: Bed, detail: number) => scroll([[0.076, 0.089], [0.044, 0.111], [0.005, 0.114], [-0.033, 0.103], [-0.052, 0.077]], [-0.032, 0.077], 1.12, 0.0095, bed, detail)
/** Half the middle clasp, relative to the middle of the image edge. */
const middleScroll = (bed: Bed, detail: number) => scroll([[0.026, 0.097], [0.048, 0.113], [0.069, 0.114], [0.084, 0.104], [0.089, 0.091]], [0.076, 0.091], -1.08, 0.0075, bed, detail)
/** The two casts with their scrolls, on identical seats in both mesh resolutions. */
export function cartouches(profile: FrameProfile, halfWidth: number, halfHeight: number, detail: number) {
  const corner = corners(halfWidth, halfHeight, 0, 0)
  const middle = middles(halfWidth, halfHeight, 0, 0)
  const atCorner = castingBed(profile, Math.max)
  const atMiddle = castingBed(profile, (_, y) => y)
  return [
    place(cornerFan(atCorner, detail), corner),
    place(cornerScroll(atCorner, detail), [...corner, ...corner.map(spot => ({
      ...spot,
      // Reflection through the diagonal of the miter exchanges x and y.
      angle: spot.angle! + Math.PI / 2,
      scale: [1, -1, 1] as const,
    }))]),
    place(middleMedallion(atMiddle, detail), middle),
    place(middleScroll(atMiddle, detail), [...middle, ...middle.map(spot => ({
      ...spot,
      scale: [-1, 1, 1] as const,
    }))]),
  ]
}
/** Seven raised tongues fanning up the miter between the scrolls. A scallop at the tip of each turns over the torus; the heel and sides die into the cove. */
function cornerFan(bed: Bed, detail: number) {
  const tongues = 7
  const across = tongues * 4 * detail
  const along = 6 * detail
  return sheet(across, along + 1, (column, row) => {
    const side = column / across * 2 - 1
    const u = Math.min(row / along, 1)
    const rib = (1 - Math.cos(column / across * tongues * 2 * Math.PI)) / 2
    const angle = Math.PI / 4 + side * (0.34 + 0.38 * u)
    const radius = 0.006 + 0.115 * u * (1 - 0.3 * side ** 2) * (1 - 0.09 * u ** 3 * (1 - rib))
    const x = 0.04 + Math.cos(angle) * radius
    const y = 0.04 + Math.sin(angle) * radius
    const swell = (1 - Math.abs(side) ** 8) * Math.sin(u * Math.PI * 0.77) ** 0.72
    const under = bed.under(x, y)
    const bridge = Math.max(0, bed.seat(x, y) - under)
    const lift = row > along ? -0.002 : -0.001 + swell * (bridge + 0.0045 + 0.0075 * rib)
    return [x, y, under + lift]
  }, {kind: 2})
}
/** An oval reserve with a convex polished face, a narrow sunk channel and a lobed rim standing over the middle of the torus. */
function middleMedallion({under, seat}: Bed, detail: number) {
  const around = 24 * detail
  const rings = 6 * detail
  return sheet(around, rings + 1, (column, row) => {
    const angle = column / around * Math.PI * 2
    const r = Math.min(1, row / rings)
    const lobe = (1 + Math.cos(8 * angle)) / 2
    const x = 0.042 * r * Math.cos(angle)
    const y = 0.098 + 0.025 * r * Math.sin(angle) * (1 + 0.1 * r ** 4 * lobe)
    const face = 0.009 * Math.max(0, 1 - (r * 1.5) ** 2)
    const rim = (0.004 + 0.0025 * lobe) * Math.exp(-(((r - 5 / 6) / 0.11) ** 2))
    return [x, y, row > rings ? under(x, y) - 0.002 : seat(x, y) + 0.0025 + face + rim]
  }, {
    kind: 3,
    pole: true,
    wrap: true,
  })
}
