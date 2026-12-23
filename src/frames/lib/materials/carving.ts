import type {FrameSurface} from './frameAttributes.ts'
import type {Node} from 'three/webgpu'

import {abs, clamp, float, Fn, If, Loop, max, normalViewGeometry, select, smoothstep, vec2, vec4} from 'three/tsl'

import {visibleDetail} from '#src/lib/materials/filters.ts'

import {ornamentMember} from '../frameGeometry.ts'
import {fittedPeriod, surfaceBeside} from './frameAttributes.ts'

/** a carving worked out at the pixel’s footprint, see {@link footprintOf}, as a height */
export type Carving = (footprint: Float) => Float

/**
 * Carved ornament for frames as height fields from 0 to 1, to scale by a depth and hand to a material’s relief: classical enrichments repeating along a band of the moulding, fitted so a whole number of them runs into each miter.
 *
 * A band lies between two offsets past the opening; `t` is where a point lies within it, 0 at its inner edge and 1 at its outer one.
 */

type Float = Node<'float'>

/** where the point lies across the band from `from` to `to` meters out past the opening, and 1 inside it, 0 outside */
export function band(surface: FrameSurface, from: number, to: number) {
  const t = surface.reach.sub(from).div(to - from)
  return {
    t: clamp(t, 0, 1),
    inside: select(t.greaterThanEqual(0).and(t.lessThanEqual(1)).and(surface.isOrnament.lessThan(0.5)), float(1), float(0)),
  }
}

/** The phase along the member, 0 to 1 per repeat, of a pattern repeating about every `period` meters on a band `reach` out past the opening, symmetric about the member’s middle and meeting itself in the miters. */
export function repeatPhase(surface: FrameSurface, period: number, reach: number) {
  const fitted = fittedPeriod(surface.openingHalf, period, reach)
  return surface.along.div(fitted).fract()
}

/** How many meters of the frame a pixel spans at the shaded point, which carvings fade by. */
export const footprintOf = (surface: FrameSurface) => surface.footprint

/** What a pixel sees of a carving, see {@link acrossPixel}. */
export type SeenCarving = {
  /** its mean height, in meters */
  height: Float
  /** how far it rises across the pixel, to the right and down the screen, in meters */
  rise: Node<'vec2'>
  /** how much its slopes within the pixel stray from that rise, as their variance, for {@link scattered} */
  spread: Float
}

/** how far apart the samples of a pixel lie, in pixels: a little into its neighbors, over which the temporal antialiasing nudges it anyway */
const sampleStep = 0.9
/** the most a carving scatters reflections by, as the square of a roughness squared, which leaves even the finest gilt a sheen */
const mostScattered = 0.06

/**
 * Samples a carving all across the pixel, in a grid of three by three, and fits a plane to what it finds.
 *
 * The normals `heightNormal` takes from a height come from the differences between neighboring pixels, one guess for every block of four. Where a carving is about as fine as the pixels, that guess is another with every nudge of the camera, so the temporal antialiasing never settles and polished leaf glitters forever. The plane’s slope is each pixel’s own and hardly changes with the nudges, which also draws the carving sharper. What the plane misses is no slope but roughness, see {@link scattered}.
 *
 * Works out the carving nine times, so `carve` must take no derivatives of its own; the pixel’s footprint is in the surface it gets.
 */
export function acrossPixel(carve: (surface: FrameSurface) => Float): SeenCarving {
  const seen = Fn(() => {
    const beside = surfaceBeside()
    // Heights count from the first sample: up close, their squares would differ by less than their rounding.
    const base = float(0).toVar('carvingBase')
    // the mean height, its lean to the right and down, and its mean square, all weighted toward the pixel’s middle
    const sums = vec4(0).toVar('carvingSums')
    Loop(9, ({i}) => {
      const offset = vec2(float(i.mod(3)).sub(1), float(i.div(3)).sub(1)).toVar('carvingOffset')
      const height = carve(beside(offset.mul(sampleStep))).toVar('carvingSample')
      If(i.equal(0), () => {
        base.assign(height)
      })
      height.subAssign(base)
      const weight = float(2).sub(offset.x.abs()).mul(float(2).sub(offset.y.abs())).div(16)
      sums.addAssign(vec4(height, height.mul(offset), height.mul(height)).mul(weight))
    })
    const mean = sums.x
    const lean = sums.yz.mul(2)
    const missed = sums.w.sub(mean.mul(mean)).sub(lean.dot(lean).div(2)).max(0)
    // A crease through the middle of the pixel misses the plane by a quarter of its slope’s square.
    const step = beside(vec2(0)).footprint.mul(sampleStep).max(1e-6)
    return vec4(mean.add(base), lean.div(sampleStep), missed.mul(4).div(step.mul(step)))
  })().toVar('seenCarving')
  return {
    height: seen.x,
    rise: seen.yz,
    spread: seen.w,
  }
}

/**
 * The roughness of a surface whose carving strays by `spread` within the pixel, see {@link acrossPixel}: slopes too fine to see scatter its reflections like the roughness of the material itself.
 *
 * The bend of the moulding under the carving counts too. A highlight on a polished round can be thinner than a pixel and pulses with every nudge of the camera, along with its glow, as three widens the roughness by the bend for less than polished metal needs.
 */
export function scattered(roughness: Float, spread: Float) {
  const [right, down] = [normalViewGeometry.dFdx(), normalViewGeometry.dFdy()]
  const bend = right.dot(right).add(down.dot(down)).div(2)
  // what three adds for the bend by itself
  const added = right.abs().max(down.abs())
  const strayed = (by: Float) => roughness.pow(4).add(by.min(mostScattered)).pow(0.25)
  return strayed(spread).max(strayed(spread.add(bend)).sub(max(added.x, added.y, added.z)))
}

/** Fades a carving to its average before its features, `size` meters across, get small enough to shimmer, at the pixel’s `footprint`, see {@link footprintOf}. */
export function legible(surface: FrameSurface, height: Float, size: number, footprint: Float = footprintOf(surface)) {
  return height.mul(visibleDetail(footprint, size)).add(float(0.5).mul(visibleDetail(footprint, size).oneMinus()))
}

/**
 * The carving of whatever a point lies on, as a height: the members’, that of its kind of ornament, or `others` for the kinds without one of their own, nothing by default. A shader branch works out only that one, so patterns only some pieces carry cost the rest nothing, which a `select` of them all would evaluate everywhere.
 * The pixel’s footprint is worked out once before the branch and handed to each carving, which must take no derivatives of its own: inside a branch, neighboring pixels may not run them.
 */
export function carvingByPiece(surface: FrameSurface, {members, ornaments = [], others}: {
  members: Carving
  ornaments?: ReadonlyArray<readonly [kind: number, carving: Carving]>
  others?: Carving
}): Float {
  return Fn(() => {
    const footprint = footprintOf(surface).toVar('carvingFootprint')
    const kind = surface.member.round().toVar('carvingKind')
    const height = float(0).toVar('carving')
    const chain = ornaments.reduce((branch, [own, carving]) => branch.ElseIf(kind.equal(ornamentMember + own), () => {
      height.assign(carving(footprint))
    }), If(kind.lessThan(ornamentMember), () => {
      height.assign(members(footprint))
    }))
    if (others) {
      chain.Else(() => {
        height.assign(others(footprint))
      })
    }
    return height
  })()
}

const dome = (x: Float, y: Float) => clamp(float(1).sub(x.mul(x)).sub(y.mul(y)), 0, 1).sqrt()

/** Bead and reel along a round: a long bead and two thin reels per repeat. */
export function beadAndReel(phase: Float, t: Float) {
  const across = t.mul(2).sub(1)
  const bead = dome(phase.sub(0.32).div(0.3), across)
  const reel = (center: number) => dome(phase.sub(center).div(0.06), across.mul(0.9)).mul(0.8)
  return max(bead, max(reel(0.74), reel(0.89)))
}

/** Acanthus leaves along a band, each a lobed leaf with a raised midrib, overlapping the next. */
export function acanthus(phase: Float, t: Float) {
  const x = phase.sub(0.5).mul(2)
  // The leaf narrows toward its tip at the band’s outer edge, its edge scalloped into lobes.
  const width = float(1).sub(t.mul(t).mul(0.8)).mul(float(0.82).add(t.mul(14).sin().abs().mul(0.18)))
  const leaf = smoothstep(0.16, -0.1, abs(x).sub(width))
  const midrib = smoothstep(0.12, 0, abs(x)).mul(0.35)
  const veins = abs(x.mul(5).sub(t.mul(3)).sin()).mul(0.15)
  const cup = float(1).sub(abs(x).div(max(width, float(0.05)))).mul(0.55).add(0.35)
  const curl = smoothstep(0.75, 1, t).mul(0.25)
  return leaf.mul(cup.add(midrib).sub(veins).add(curl))
}

/** A ribbon wound round a rod: diagonal bands with grooves between. */
export function ribbon(phase: Float, t: Float) {
  const twist = phase.add(t.mul(0.5)).fract()
  return smoothstep(0, 0.12, twist).mul(smoothstep(1, 0.7, twist)).mul(dome(float(0), t.mul(2).sub(1)))
}

/** Gadroons: convex lobes side by side, tilted a little. */
export function gadroons(phase: Float, t: Float) {
  const x = phase.add(t.mul(0.25)).fract().sub(0.5).mul(2)
  return dome(x, t.mul(2).sub(1).mul(0.6))
}

/** Round reeds side by side across a band, `count` of them. */
export function reeds(t: Float, count: number) {
  const x = t.mul(count).fract().sub(0.5).mul(2)
  return dome(x, float(0))
}
