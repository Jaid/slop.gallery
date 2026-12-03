import type {PlanePoint, RestingSurface} from '../lib/ornaments.ts'

import {curled, sheet, smoothPath, tube} from '../lib/ornaments.ts'

/** The right-hand scroll and the leaf between it and its mirror on the top-right miter. */
export function cornerCartouche(rest: RestingSurface, detail: number) {
  return {
    scroll: scroll([[0.086, 0.091], [0.048, 0.098], [0.009, 0.086], [-0.027, 0.067]], rest, 0.012, 1.04, detail),
    leaf: trefoil([0.053, 0.053], Math.PI / 4, rest, detail),
  }
}

/** One scroll along the top member and the leaf that stands between it and its mirror. */
export function middleCartouche(rest: RestingSurface, detail: number) {
  return {
    scroll: scroll([[0.005, 0.085], [0.027, 0.093], [0.049, 0.084], [0.064, 0.07]], rest, 0.01, -1.02, detail),
    leaf: trefoil([0, 0.055], Math.PI / 2, rest, detail),
  }
}

/** A carved C-scroll following the moulding, tapering to a low tight curl at the end. */
function scroll(points: ReadonlyArray<PlanePoint>, rest: RestingSurface, radius: number, turns: number, detail: number) {
  const path = curled(smoothPath(points, 3 * detail), radius, turns, 12 * detail, 0.28)
  return tube(path, t => 0.0085 * (1 - 0.89 * t ** 1.65), rest, {
    sides: 4 * detail,
    flatten: 0.94,
    kind: 1,
  })
}
/** Grooved trefoil rising from a leaf’s stem into three separate lobes. */
function trefoil([x, y]: PlanePoint, angle: number, rest: RestingSurface, detail: number) {
  const along = 9 * detail
  const across = 12 * detail
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  return sheet(along, across, (column, row) => {
    const u = column / along
    const v = row / across * 2 - 1
    // The three tips curl out over the sides of the cove. Their valleys are cut into the same piece.
    const lobe = Math.cos(v * Math.PI * 3) * 0.5 + 0.5
    const forward = u * (0.034 + 0.007 * lobe)
    const span = v * (0.001 + Math.sin(u * Math.PI * 0.65) * 0.015)
    const px = x + forward * dx - span * dy
    const py = y + forward * dy + span * dx
    const ridge = (1 - v ** 6) * (0.42 + 0.58 * lobe)
    const rise = Math.sin(Math.PI * u ** 0.72) * ridge * 0.012
    const lift = 0.006 * u ** 3 * (1 - v ** 4) * lobe
    return [px, py, rest(px, py) - 0.0007 + rise + lift]
  }, {
    kind: 2,
    cavity: (column, row) => 0.4 - 0.92 * Math.cos(row * Math.PI * 6 / across) * Math.sin(column / along * Math.PI / 2),
  })
}
