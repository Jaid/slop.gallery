import type FrameProfile from '../lib/FrameProfile.ts'
import type {PlanePoint, RestingSurface} from '../lib/ornaments.ts'

import {curled, sheet, smoothPath, tube} from '../lib/ornaments.ts'

/** The pair of C-scrolls in each corner follows the two rails over the miter; the middle cartouches are smaller and oval. The carving lies in the broad cove below the torus, leaving its leaf-and-berry crest in view. */
export function barbizonCartouches(profile: FrameProfile, detail: number) {
  const atCorner: RestingSurface = (x, y) => profile.heightAt(Math.max(x, y))
  const atMiddle: RestingSurface = (_, y) => profile.heightAt(y)
  const corner = curled(smoothPath([[0.085, 0.075], [0.055, 0.083], [0.02, 0.083], [-0.019, 0.077], [-0.043, 0.061]], 3 * detail), 0.012, 0.9, 12 * detail)
  const middle = curled(smoothPath([[0.014, 0.075], [0.033, 0.068], [0.055, 0.067], [0.07, 0.079]], 2 * detail), 0.008, -0.85, 10 * detail)
  return {
    corners: [crest(atCorner, detail), scroll(corner, atCorner, 0.011, detail), scroll(corner.map(([x, y]) => [y, x]), atCorner, 0.011, detail)],
    middles: [medallion(atMiddle, detail), scroll(middle, atMiddle, 0.0055, detail), scroll(middle.map(([x, y]) => [-x, y]), atMiddle, 0.0055, detail)],
  }
}

/** A rounded C-scroll whose stem flares where it joins the crest and tapers into the hollow of the curl. */
function scroll(path: ReadonlyArray<PlanePoint>, rest: RestingSurface, width: number, detail: number) {
  return tube(path, t => width * (0.24 + 0.76 * Math.sin(Math.PI * (0.15 + 0.85 * t)) ** 1.2) * (1 - 0.38 * t), rest, {
    flatten: 1.05,
    sides: 6 * detail,
    kind: 1,
  })
}
/** A lobed acanthus tongue climbing the corner diagonally, its midrib raised over the returning sides. */
function crest(rest: RestingSurface, detail: number) {
  const along = 12 * detail
  const across = 8 * detail
  return sheet(along, across, (column, row) => {
    const t = column / along
    const s = 2 * row / across - 1
    const rise = Math.sin(Math.PI * t) ** 0.75
    const breadth = 0.001 + 0.0195 * rise * (0.83 + 0.17 * Math.cos(t * Math.PI * 6))
    const r = 0.044 + 0.05 * t
    const x = r - s * breadth
    const y = r + s * breadth
    const vein = 0.66 + 0.34 * Math.cos(s * Math.PI * 3 - t * 1.3)
    const height = 0.022 * rise * (1 - s * s) * vein
    return [x, y, rest(x, y) + height - 0.0015]
  }, {
    cavity: (column, row) => Math.abs(2 * row / across - 1) * 1.35 - 0.55 + 0.16 * Math.cos(column / along * Math.PI * 6),
    kind: 2,
  })
}
/** An oval button surrounded by fluted petals, seat and lower edges buried in the cove. */
function medallion(rest: RestingSurface, detail: number) {
  const around = 24 * detail
  const rings = 5 * detail
  return sheet(around, rings, (column, row) => {
    const theta = column / around * Math.PI * 2
    const lobe = 0.5 + 0.5 * Math.cos(theta * 6)
    const t = row / rings
    const r = t * (0.82 + lobe * 0.18)
    const x = 0.029 * r * Math.cos(theta)
    const y = 0.074 + 0.017 * r * Math.sin(theta)
    const heart = 0.014 * Math.exp(-((t / 0.29) ** 2))
    const petal = 0.01 * Math.sin(Math.PI * t) ** 1.4 * (0.28 + 0.72 * lobe)
    return [x, y, rest(x, y) + heart + petal - 0.0015]
  }, {
    cavity: (column, row) => row / rings * 0.85 - 0.35 - 0.3 * Math.cos(column / around * Math.PI * 12),
    kind: 3,
    pole: true,
    wrap: true,
  })
}
