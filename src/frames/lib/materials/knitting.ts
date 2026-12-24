import type {FrameSurface} from './frameAttributes.ts'
import type {Node} from 'three/webgpu'

import {bool, float, mix, mx_noise_float, normalView, positionViewDirection, select, texture, vec2, vec3} from 'three/tsl'
import {DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshPhysicalNodeMaterial, RepeatWrapping, SRGBColorSpace} from 'three/webgpu'

import {insideBy, riseNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import TransparentSpriteOutputsNode from '#src/lib/rendering/TransparentSpriteOutputsNode.ts'

import {acrossPixel, footprintOf, scattered} from './carving.ts'
import {frameSurface} from './frameAttributes.ts'

/** a place in the knitting: the stitch counted along its row and the row, whole numbers at the edges between two of them */
export type KnitPlace = {
  column: Float
  /** what the fabric itself does under the stitches, in meters: a rib, a cable, a bobble */
  relief?: Float
  row: Float
}
type Float = Node<'float'>

type Vec2 = Node<'vec2'>

/**
 * How far round a ring made by `ringSweep` a point lies, in periods of about `period` meters, a whole number of which fit where the ring is `radius` from the middle its corners turn about. Every band of a pattern takes its own radius, like the rounds of a yoke, which gain stitches on their way out.
 */
export function ringPhase({along, openingHalf, reach}: FrameSurface, radius: number, period: number) {
  const total = openingHalf.add(Math.PI * 2 * radius)
  return along.add(reach.mul(radius)).div(total).mul(total.div(period).round().max(1))
}

/** how far the two legs of a stitch stand apart at its foot and further up, and how thick the yarn is, all in stitches */
const leg = {
  foot: 0.085,
  spread: 0.2,
  half: 0.215,
}
export type WoolOptions = {
  /** the color of the yarn a stitch is knitted from */
  dye: (stitch: Vec2, surface: FrameSurface, footprint: Float) => Node<'vec3'>
  /** how high the yarn stands over the gaps between it, in meters */
  loft?: number
  place: (surface: FrameSurface) => KnitPlace
  /** how wide a stitch is, in meters */
  size: number
}

/** what the fuzz of a wool needs to know */
export type FuzzOptions = {
  /** the color of the yarn below, seen without its stitches */
  dye: (surface: FrameSurface) => Node<'vec3'>
  /** how many hairs there are, from 0 to 1 */
  hairy?: number
}

/**
 * The right side of plain knitting: every stitch a V of two plump legs, spun from two plies, that comes up out of the one below and is covered by the one above. Gives how high the yarn stands, from 0 deep in a gap to 1, which stitch it belongs to, so a color ends where its yarn does, and where across the yarn the point lies, from −1 to 1.
 */
export function stockinette({column, row}: Pick<KnitPlace, 'column' | 'row'>) {
  const a = column.fract().sub(0.5)
  const b = row.fract()
  const yarn = (up: Float) => {
    const across = a.abs().sub(up.smoothstep(-0.35, 1.05).mul(leg.spread).add(leg.foot)).div(leg.half)
    const round = across.mul(across).oneMinus().max(0).sqrt()
    const rising = up.add(0.4).div(0.34).clamp()
    const lift = up.smoothstep(1.3, -0.1).mul(0.42).add(0.1)
    const ply = up.mul(1.9).add(across.mul(0.32)).fract().sub(0.5).abs().mul(2).smoothstep(0, 0.42).mul(0.13)
    return {
      across,
      height: round.mul(0.5).add(lift).sub(float(0.13).sub(ply)).mul(rising.mul(float(2).sub(rising))).mul(across.abs().lessThan(1).select(float(1), float(0))),
    }
  }
  const own = yarn(b)
  const next = yarn(b.sub(1))
  const above = next.height.greaterThan(own.height)
  return {
    across: select(above, next.across, own.across),
    height: own.height.max(next.height),
    stitch: vec2(column.floor(), row.floor().add(select(above, float(1), float(0)))),
  }
}

/**
 * A knitting chart as a texture, a texel to a stitch, its first line the topmost row: `dye` tells the color of a stitch, which blends into its neighbors’ only once stitches get smaller than pixels.
 */
export function knitChart(lines: ReadonlyArray<string>, yarns: Readonly<Record<string, number>>) {
  const width = lines[0].length
  const height = lines.length
  const pixels = new Uint8Array(width * height * 4)
  for (const [i, line] of lines.toReversed().entries()) {
    if (line.length !== width) {
      throw new Error(`Line ${height - i} of the chart has ${line.length} stitches instead of ${width}.`)
    }
    for (let j = 0; j < width; j++) {
      const yarn = yarns[line[j]]
      pixels.set([yarn >> 16, yarn >> 8 & 255, yarn & 255, 255], (i * width + j) * 4)
    }
  }
  const map = new DataTexture(pixels, width, height)
  map.colorSpace = SRGBColorSpace
  map.wrapS = RepeatWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return {
    /** the color of a stitch, counted in columns and rows, seen by a pixel `footprint` stitches wide */
    dye: (stitch: Vec2, footprint: Float) => texture(map, stitch.add(0.5).div(vec2(width, height))).level(footprint.max(1).log2()).rgb,
    height,
    width,
  }
}

/** Knitted wool: soft, matte and a little hairy, its light coming back from within the yarn rather than off it. */
export default class WoolMaterial extends MeshPhysicalNodeMaterial {
  constructor({dye, loft = 0.0021, place, size}: WoolOptions) {
    super({
      sheen: 1,
      sheenRoughness: 0.62,
    })
    const surface = frameSurface()
    const seen = acrossPixel(beside => {
      const at = place(beside)
      return stockinette(at).height.mul(loft).add(at.relief ?? 0)
    })
    const at = place(surface)
    const {across, height, stitch} = stockinette(at)
    const pixel = footprintOf(surface)
    const near = visibleDetail(pixel, size * 1.5)
    const yarn = dye(stitch, surface, pixel.div(size)).toVar('woolYarn')
    // Loose fibers lie every which way over the stitches, lighter where they stand off them.
    const {position: p} = surface
    const strands = mx_noise_float(vec3(p.xy.mul(410), p.z.mul(410)).add(mx_noise_float(p.mul(90)).mul(2.2)))
    const hairs = strands.abs().smoothstep(0.1, 0).mul(visibleDetail(pixel, 0.0016))
    const fluff = mx_noise_float(p.mul(1500)).mul(0.5).add(0.5)
    const deep = mix(float(0.62), height.div(0.9).clamp(), near)
    const hollow = surface.cavity.smoothstep(0, 1)
    const lit = deep.mul(0.74).add(0.42).mul(hollow.mul(-0.62).add(1)).mul(fluff.mul(0.16).mul(near).add(0.93))
    // Seen along the surface, the fuzz closes over the stitches.
    const grazing = normalView.dot(positionViewDirection).clamp().oneMinus().pow(3)
    const pale = mix(yarn, vec3(1), 0.12)
    this.colorNode = mix(yarn.mul(lit), pale.mul(0.9), hairs.mul(0.2).mul(deep).add(grazing.mul(0.24)).clamp())
    this.sheenNode = mix(yarn, vec3(1), 0.18).mul(0.42).mul(hollow.oneMinus())
    this.roughnessNode = scattered(float(0.9).sub(across.abs().mul(0.02)), seen.spread)
    this.normalNode = riseNormal(seen.rise)
  }
}

/**
 * The fibers that stand off a wool, for thin layers around it, each a ring of its own a little further out: hairs that lie across each other, thinner and fewer in the outer layers, whose `cavity` tells how far out they are from 0 to 1. They soften its outline, which nothing knitted has a sharp one of, and blend into whatever is behind them.
 */
export class WoolFuzz extends MeshPhysicalNodeMaterial {
  constructor({dye, hairy = 0.5}: FuzzOptions) {
    super({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      roughness: 1,
    })
    const surface = frameSurface()
    const {cavity: height, position: p} = surface
    const pixel = footprintOf(surface)
    const bent = p.add(vec3(mx_noise_float(p.mul(95)), mx_noise_float(p.mul(95).add(31)), mx_noise_float(p.mul(95).add(67))).mul(0.0075))
    // Every hair is a line along which a noise is nought, a fifth of a millimeter thick.
    const hair = (frequency: number, seed: number) => {
      const field = mx_noise_float(bent.mul(frequency).add(height.mul(1.7)).add(seed))
      const slope = field.fwidth().div(pixel).max(frequency * 0.35)
      const width = float(0.00013).mul(height.mul(-0.45).add(1))
      return insideBy(field.abs().div(slope).sub(width), pixel).mul(width.mul(2).div(pixel).min(1))
    }
    const tuft = mx_noise_float(p.mul(62).add(height.mul(3))).mul(0.5).add(0.5)
    const thick = tuft.smoothstep(float(1 - hairy).mul(0.4).add(height.mul(0.32)), 0.86)
    const lines = hair(150, 0).max(hair(210, 9)).max(hair(120, 23))
    this.colorNode = mix(dye(surface), vec3(1), 0.14)
    this.opacityNode = lines.mul(thick).mul(height.mul(-0.5).add(1)).mul(0.8)
    this.mrtNode = new TransparentSpriteOutputsNode
    this.maskShadowNode = bool(false)
  }
}
