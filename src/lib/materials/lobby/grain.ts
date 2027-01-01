import type {Node} from 'three/webgpu'

import {texture, vec2} from 'three/tsl'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {size} from '../antechamber/mineral.ts'
import pixelField from '../pixelFields/index.ts'

type Point = Node<'vec2'>

/** the middle of a byte that stands for zero */
export const zero = 128 / 255
/** Turned off the axes, so the repeat of the grain never lines up with a joint or a course. */
const askew = (p: Point) => vec2(p.x.mul(0.84).add(p.y.mul(0.54)), p.y.mul(0.84).sub(p.x.mul(0.54)))

/** The grain of stone and lime at two sizes, read along the wall in meters: clouds in blue, grit in alpha and, for lime, their slopes in red and green. `dust` is both as a shade around zero. */
export default function grain(wall: Point) {
  const map = pixelField('mineral', {
    anisotropy: graphicsProfile.surfaceAnisotropy,
    width: size,
    height: size,
    blank: [128, 128, 128, 128],
  })
  const grit = texture(map, askew(wall).mul(1.87)).sub(zero).toVar()
  const sand = texture(map, wall.yx.mul(6.1)).sub(zero).toVar()
  return {
    grit,
    sand,
    dust: grit.b.mul(0.06).add(grit.a.mul(0.17)).add(sand.b.mul(0.09)).add(sand.a.mul(0.12)),
  }
}
