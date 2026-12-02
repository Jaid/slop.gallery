import type {PendantMount} from './pendants/CeilingProbe.ts'

import corridor, {corridorHallSpan, corridorPassage} from './corridor.ts'
import {lodgeWindow} from './lodge.ts'
import {passageLightDrop} from './pendants/mounts.ts'

const span = corridorPassage.spans[corridorHallSpan]
export const corridorHall = {
  x: span.start[0],
  floorY: corridor.floorY,
  height: corridor.height,
  north: span.start[1] + span.from,
  south: span.start[1] + span.to,
  /** The boarding sits just in front of the structural walls. */
  radius: corridorPassage.width / 2 - 0.13,
  spring: 1.95,
  dado: 1.04,
  ribDepth: 0.28,
  ribInset: 0.14,
} as const
const {dado, floorY, height, north, radius, ribDepth, ribInset, south, spring, x} = corridorHall

/** The cut in the boarding accepts the four panels of the Lodge’s existing deep reveal. */
export const corridorHallOpening = {
  bottom: lodgeWindow.bottom - floorY - lodgeWindow.lining,
  top: lodgeWindow.top - floorY + lodgeWindow.lining,
  north: lodgeWindow.z - lodgeWindow.width / 2 - lodgeWindow.lining,
  south: lodgeWindow.z + lodgeWindow.width / 2 + lodgeWindow.lining,
} as const

const rise = height - spring
const halfSegments = 14
/** The east half of the section, in local meters. It starts below the deck and ends at the crown. */
export const corridorHallHalfProfile = [-0.04, 0.15, 0.21, dado, corridorHallOpening.bottom, spring, ...Array.from({length: halfSegments - 1}, (_, i) => spring + rise * Math.sin((i + 1) / halfSegments * Math.PI / 2)), corridorHallOpening.top, height].toSorted((a, b) => a - b).map(y => {
  const fraction = Math.max(0, y - spring) / rise
  return [radius * Math.sqrt(Math.max(0, 1 - fraction ** 2)), y] as const
})

/** Where the east boarding meets the through-window, interpolated on the same facets the hall draws. */
export function corridorHallLiningX(y: number) {
  const index = corridorHallHalfProfile.findIndex(([, level]) => level >= y)
  if (index <= 0) {
    return x + (index === 0 ? radius : 0)
  }
  const [[ax, ay], [bx, by]] = corridorHallHalfProfile.slice(index - 1, index + 1)
  return x + ax + (bx - ax) * (y - ay) / (by - ay)
}

/** Inward unit normal to the elliptical section, continued vertically down its straight legs. */
export function corridorHallNormal(offset: number, y: number) {
  const a = -offset / radius ** 2
  const b = -Math.max(0, y - spring) / rise ** 2
  const length = Math.hypot(a, b)
  return [a / length, b / length] as const
}

// The window sits between two frames. The other ten bays run at equal pitch to the stairs.
const endReveal = 0.05
const lastRib = south - ribDepth / 2 - endReveal
const afterWindow = lodgeWindow.z + 2.15
export const corridorHallRibs = [north + ribDepth / 2 + endReveal, lodgeWindow.z - 2.15, ...Array.from({length: 11}, (_, i) => afterWindow + (lastRib - afterWindow) * i / 10)]

/** Seven of the frames carry lanterns. The others fall between their pools of light. */
export const corridorHallLanterns = corridorHallRibs.filter((_, i) => i % 2 === 0).map((z): PendantMount => ({
  anchor: [x, floorY + height - ribInset, z],
  normal: [0, -1, 0],
  drop: passageLightDrop - ribInset,
  light: [x, floorY + height - passageLightDrop, z],
}))

export const corridorHallLampIds = ['lantern_north', 'lantern_window', 'lantern_north_inner', 'lantern_middle', 'lantern_south_inner', 'lantern_return', 'lantern_south'] as const
