import type {OrnamentPoint} from './ornaments.ts'
import type {BufferGeometry} from 'three/webgpu'

import {CatmullRomCurve3, Vector3} from 'three/webgpu'

import leanNormals from './leanNormals.ts'
import {pipe} from './ornaments.ts'

/** a shed antler: the path of its beam from the burr to the last tip and its tines, each from a share of the way along the beam to its own tip, bent through a point in between */
export type Antler = {
  beam: ReadonlyArray<OrnamentPoint>
  /** half the thickness of the beam over its burr */
  thickness: number
  tines: ReadonlyArray<{
    at: number
    /** half its thickness where it springs from the beam, as a share of the beam’s */
    root?: number
    tip: OrnamentPoint
    via: OrnamentPoint
  }>
}

const curve = (points: ReadonlyArray<OrnamentPoint>) => new CatmullRomCurve3(points.map(point => new Vector3(...point)), false, 'centripetal')
const sample = (path: CatmullRomCurve3, steps: number) => Array.from({length: steps + 1}, (_, i): OrnamentPoint => {
  const {x, y, z} = path.getPointAt(i / steps)
  return [x, y, z]
})
/**
 * An antler modeled in the round: a beam that swells into its burr, thins toward the tip and flattens where a tine leaves it, and tines that taper to a worn point. The `uv` of a piece run from 0 at its root to 1 at its tip and round it; the beam is of the kind `kind`, the tines of the one after.
 */
export function antler({beam, thickness, tines}: Antler, {kind = 0, sides = 6, steps = 14}: {
  kind?: number
  sides?: number
  steps?: number
} = {}) {
  const spine = curve(beam)
  const forks = tines.map(({at}) => at)
  const parts = [share(pipe(sample(spine, steps), t => {
    // The burr closes the end it was shed from.
    const burr = 1 + 0.52 * Math.exp(-(((t - 0.026) / 0.022) ** 2))
    const fork = forks.reduce((sum, at) => sum + 0.16 * Math.exp(-(((t - at) / 0.045) ** 2)), 0)
    return thickness * Math.max(0.02, Math.min(1, t / 0.012) ** 0.5 * burr * (1 + fork) * (1 - 0.52 * t ** 1.3) * Math.min(1, (1 - t) / 0.24) ** 0.62)
  }, sides, {kind}), spine.getLength())]
  for (const {at, root = 0.66, tip, via} of tines) {
    const {x, y, z} = spine.getPointAt(at)
    const path = curve([[x, y, z], via, tip])
    parts.push(share(pipe(sample(path, Math.max(4, Math.round(steps * 0.45))), t => thickness * root * (1 - 0.4 * at) * Math.max(0.025, (1 - t) ** 0.62 * (1 + 0.35 * Math.exp(-t / 0.1))), Math.max(4, sides - 1), {kind: kind + 1}), path.getLength()))
  }
  return parts
}

/** Turns meters along a piece into a share of its length. */
function share(part: BufferGeometry, length: number) {
  const uv = part.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, uv.getX(i) / length)
  }
  return leanNormals(part)
}
