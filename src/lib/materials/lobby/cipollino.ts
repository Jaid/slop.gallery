import type {Node} from 'three/webgpu'

import {mx_noise_vec3, texture, vec2, vec3, vec4} from 'three/tsl'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {visibleDetail} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import {extent as fractureExtent, ranges as fractureRanges, size as fractureSize} from './fractures.ts'
import {zero} from './grain.ts'
import {width as micaColumns, extent as micaExtent, ranges as micaRanges, height as micaRows} from './mica.ts'

/** A cut through the quarry’s block. */
export type Cut = {
  /** how far a pixel to the right and one down lie away in the block, in meters, as if the slab went on forever. So a joint leaves no seam in the mip levels. */
  dx: Vec3
  dy: Vec3
  /** the place in the block, in meters */
  point: Vec3
  /** how steeply the sheets of mica climb along the cut */
  rake: Float
}
type Float = Node<'float'>
type Vec3 = Node<'vec3'>

/** A place in the block on the tile of fractures. No plane holds every face of a molding, so the depth leans over both axes of the front: no face is ever looked at edge on, and the veins carry on around corners. */
const flat = (v: Vec3) => v.xy.add(v.z.mul(vec2(0.82, -0.57))).div(fractureExtent)
const scaled = (bytes: Node<'vec4'>, ranges: readonly [number, number, number, number]) => bytes.sub(zero).mul(vec4(...ranges).mul(255 / 127)).toVar()

/**
 * The veins of the Lobby’s cipollino, folded in space like {@link CipollinoMaterial}’s own, so their broad bands lie in the same places while the fine veins within them fall differently.
 *
 * Only the three broadest layers of its noise are worked out for every pixel. All the finer ones come from two small tiles, which the broad ones fold and bend until no repeat can be seen. Those are filtered along the wall and across it separately, so the veins stay sharp along a wall seen at a glance, where noise has to fade both ways.
 */
export default function cipollino({dx, dy, point: p, rake}: Cut, {grit, pixel, sand}: {
  grit: Node<'vec4'>
  pixel: Float
  sand: Node<'vec4'>
}) {
  const {surfaceAnisotropy: anisotropy} = graphicsProfile
  const detail = (meters: number) => visibleDetail(pixel, meters)
  const billow = mx_noise_vec3(p.mul(0.8)).toVar()
  const ripple = mx_noise_vec3(p.mul(2.4)).mul(detail(1 / 2.4)).toVar()
  const broken = scaled(texture(pixelField('fractures', {
    anisotropy,
    width: fractureSize,
    height: fractureSize,
    blank: [128, 128, 128, 128],
  }), flat(p)).grad(flat(dx), flat(dy)), fractureRanges)
  const fold = billow.mul(0.406).add(ripple.mul(0.12))
  const climb = (v: Vec3) => v.x.add(v.z).mul(rake).add(v.y.mul(0.78))
  const layer = climb(p).add(fold.y).add(broken.r).add(grit.a.mul(0.0022)).toVar()
  const wash = mx_noise_vec3(vec3(p.x, layer, p.z).mul(vec3(0.95, 2.85, 0.95))).toVar()
  // The folds squeeze the sheets a little, so read them a little softer.
  const along = (v: Vec3, across: Float) => vec2(v.x.sub(v.z.mul(0.6)), across).div(micaExtent)
  const sheets = scaled(texture(pixelField('mica', {
    anisotropy,
    width: micaColumns,
    height: micaRows,
    blank: [128, 128, 128, 128],
  }), along(p, layer)).grad(along(dx, climb(dx)).mul(1.1), along(dy, climb(dy)).mul(1.1)), micaRanges)
  // White spar runs across the grain where water found a fissure, 59 cm apart. The stream fades and returns as a hairline.
  const cut = p.y.mul(0.82).sub(p.x.mul(0.74)).sub(p.z).add(fold.x.mul(1.26)).add(broken.r.mul(1.15)).add(grit.b.mul(0.0042)).add(grit.a.mul(0.0014)).toVar()
  const hair = broken.g.add(wash.y).add(grit.b.mul(0.075)).add(sand.b.mul(0.06)).toVar()
  return {
    /** how much green mica there is, mostly within ±0.6 */
    lode: wash.x.add(sheets.r).add(broken.a).add(grit.b.mul(0.06)).add(grit.a.mul(0.05)).add(sand.a.mul(0.03)).toVar(),
    /** broad changes of tone around zero */
    tone: billow.x.mul(0.32).add(wash.y.mul(0.18)).add(broken.b.mul(0.13)),
    /** how chalky the marble between the sheets is, as a shade around zero */
    chalk: sheets.g.add(wash.z.mul(0.09)).add(ripple.y.mul(0.1)),
    /** the thin skins of mica, each where a value passes zero, long ones and finer ones */
    skins: sheets.ba,
    /** the distance to the nearest fissure in meters, for a place that lies `offset` meters further into the block */
    fissure: (offset?: Vec3) => (offset ? cut.add(offset.dot(vec3(-0.74, 0.82, -1))) : cut).mul(5.3).sin().abs().mul(0.189),
    /** how much spar fills the fissures here */
    strength: ripple.z.add(broken.b).smoothstep(-0.08, 0.45).toVar(),
    /** a web of the finest threads of spar, which comes and goes */
    threads: bandBy(hair, 0.016, hair.fwidth().max(0.04)).mul(broken.a.smoothstep(-0.02, 0.05)).mul(detail(0.009)),
  }
}
