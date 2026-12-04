import type {Node} from 'three/webgpu'

import {mx_cell_noise_float, mx_cell_noise_vec3, step, vec3} from 'three/tsl'

/** how a glitter’s grains are strewn: how far apart, how many pixels each spans at least and how often its squares may double */
export type GlitterSpacing = {
  /** how many times the squares double at most, the coarsest standing for 4^levels grains */
  levels: number
  /** how far apart the grains lie at scale 1, in meters, one at most in each square this wide */
  pitch: number
  /** how many pixels a square spans at least, so a grain is never narrower than a couple of them: one only partly covering a pixel would mix its facet with what lies below into a surface neither has, which flashes as neither does */
  pixelsPerSquare: number
}

type Float = Node<'float'>

/**
 * The square of a glitter’s lattice the fragment at `position` lies in, `pixel` meters a pixel wide, both divided by the material’s scale: one grain at most lies in each.
 *
 * The squares double in size until they span `pixelsPerSquare` pixels, so from afar each flash is one grain standing for all the grains it covers, and the glitter keeps its mean sparkle instead of aliasing. Between two sizes, each square of the coarser one picks either at random, so the facets never blend into tilts no grain has. `name` prefixes its shader variables.
 */
export default function glitterLattice(position: Node<'vec2'>, pixel: Float, {levels, pitch, pixelsPerSquare}: GlitterSpacing, name: string) {
  const detail = pixel.mul(pixelsPerSquare / pitch).max(1).log2().min(levels).toVar(`${name}Detail`)
  const finest = detail.floor()
  const coarser = position.div(finest.add(1).exp2().mul(pitch)).floor()
  const level = finest.add(step(mx_cell_noise_float(vec3(coarser, finest.add(1).mul(7))), detail.fract())).toVar(`${name}Level`)
  const size = level.exp2().mul(pitch)
  const square = position.div(size)
  const cell = square.floor()
  return {
    /** how many times the square doubled, 0 for one grain’s own */
    level,
    /** where in the square the fragment lies, −0.5 to 0.5 along each axis */
    local: square.fract().sub(0.5),
    /** Three random numbers of the square, 0–1, a set of its own for each `stream` at least 3 apart. */
    random: (stream: number) => mx_cell_noise_vec3(vec3(cell, level.mul(11).add(stream))),
    /** how wide the square is, in meters at scale 1 */
    size,
  }
}
