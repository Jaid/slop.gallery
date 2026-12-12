import type {Wall} from '../placement/wallGeometry.ts'

/**
 * Wall-local u ranges a horizontal band of wall dressing can run along without crossing a walk-through opening or its trim.
 * The ends are pulled in by `inset`, so bands of neighboring walls meet at the corners instead of reaching through them.
 */
export function wallDressingSpans(wall: Pick<Wall, 'holes' | 'width'>, padding: number, inset = 0): Array<readonly [number, number]> {
  let spans: Array<readonly [number, number]> = [[-wall.width / 2 + inset, wall.width / 2 - inset]]
  for (const hole of wall.holes ?? []) {
    if ((hole.bottom ?? 0) > 0) {
      continue
    }
    const left = hole.u - hole.width / 2 - padding
    const right = hole.u + hole.width / 2 + padding
    spans = spans.flatMap(([start, end]) => [[start, Math.min(end, left)], [Math.max(start, right), end]] as const).filter(([start, end]) => end - start > 1e-6)
  }
  return spans
}

/** Equal fields along one run of paneling, as [center, width] pairs. A short pier takes one field or, if even that would crowd its edges, plain wood. */
export function wainscotFields(start: number, end: number, {fieldWidth, margin, minimum = 0.1}: {
  fieldWidth: number
  margin: number
  minimum?: number
}) {
  const length = end - start
  const count = Math.max(1, Math.round(length / fieldWidth))
  const pitch = length / count
  const width = pitch - margin * 2
  return width > minimum ? Array.from({length: count}, (_, i) => [start + pitch * (i + 0.5), width] as const) : []
}
