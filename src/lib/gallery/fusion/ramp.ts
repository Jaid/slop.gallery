/** A smooth step over an interval, also for falling edges where to < from. */
export const ramp = (from: number, to: number, t: number) => {
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)))
  return u * u * (3 - 2 * u)
}
