/** The triangle ceiling for a whole frame in Fast and Heavy. This budget also sets its layout in Cinematic. */
export const frameTriangleBudget = 8192

/** Stop sampling once the ornament’s curves are smooth. Most goldwork was cut for twice the linear resolution in Cinematic; the larger ceiling needn’t make those meshes heavier. */
export function ornamentBudget(budget: number, finest = 2) {
  return Math.min(budget, frameTriangleBudget * finest ** 2)
}

/** How finely to sample each curved axis without growing a surface faster than its triangle allowance. */
export function frameDetail(budget: number, finest?: number) {
  return Math.max(1, Math.floor(Math.sqrt(ornamentBudget(budget, finest) / frameTriangleBudget)))
}
