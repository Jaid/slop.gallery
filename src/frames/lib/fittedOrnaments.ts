import type {Placement} from './frameGeometry.ts'

/**
 * Fills each member between its corner ornaments with an integral number of repeats. A repeat spans `spacing` along x in its own coordinates; its x scale makes its ends meet its neighbors exactly. `inset` is measured inward from the opening’s corner and may be negative; on very small works it leaves a positive run. The limit is shared by all four members, so even the largest works stay within a fixed triangle budget. Layout does not depend on graphics quality.
 */
export default function fittedOrnaments(halfWidth: number, halfHeight: number, {inset, limit, spacing}: {
  inset: number
  limit: number
  spacing: number
}): Array<Placement> {
  if (![halfWidth, halfHeight, inset, spacing].every(Number.isFinite) || halfWidth <= 0 || halfHeight <= 0 || spacing <= 0 || !Number.isSafeInteger(limit) || limit < 4) {
    throw new RangeError('A fitted ornament run needs positive dimensions and spacing, a finite inset and a limit of at least four.')
  }
  // Even a very small opening keeps a nonzero run, so no placement has a singular scale.
  const lengths = [halfWidth, halfHeight, halfWidth, halfHeight].map(half => (half - Math.min(inset, half / 2)) * 2)
  const countsAt = (gap: number) => lengths.map(length => Math.max(1, Math.round(length / gap)))
  let gap = spacing
  while (countsAt(gap).reduce((sum, count) => sum + count, 0) > limit) {
    gap *= 1.04
  }
  const counts = countsAt(gap)
  return counts.flatMap((count, member) => {
    const angle = -member * Math.PI / 2
    const [ox, oy] = [Math.round(Math.sin(-angle)), Math.round(Math.cos(angle))]
    const [rx, ry] = [Math.round(Math.cos(angle)), Math.round(Math.sin(angle))]
    const distance = member % 2 === 0 ? halfHeight : halfWidth
    const step = lengths[member] / count
    return Array.from({length: count}, (_, index): Placement => {
      const offset = (index + 0.5 - count / 2) * step
      return {
        position: [ox * distance + rx * offset, oy * distance + ry * offset, 0],
        angle,
        scale: [step / spacing, 1, 1],
      }
    })
  })
}
