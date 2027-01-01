import type {Node} from 'three/webgpu'

import {texture, vec2} from 'three/tsl'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {size} from '../antechamber/mineral.ts'
import pixelField from '../pixelFields/index.ts'

/** the middle of a byte that stands for zero */
export const zero = 128 / 255

/** The grain of the stone at two sizes, read along the wall in meters: clouds in blue and grit in alpha. `dust` is both as a shade around zero. */
export default function grain(wall: Node<'vec2'>) {
  const map = pixelField('mineral', {
    anisotropy: graphicsProfile.surfaceAnisotropy,
    width: size,
    height: size,
    blank: [128, 128, 128, 128],
  })
  // Turned off the axes, so its repeat never lines up with a joint or a course.
  const askew = vec2(wall.x.mul(0.84).add(wall.y.mul(0.54)), wall.y.mul(0.84).sub(wall.x.mul(0.54)))
  const grit = texture(map, askew.mul(1.87)).sub(zero).toVar()
  const sand = texture(map, wall.yx.mul(6.1)).sub(zero).toVar()
  return {
    grit,
    sand,
    dust: grit.b.mul(0.06).add(grit.a.mul(0.17)).add(sand.b.mul(0.09)).add(sand.a.mul(0.12)),
  }
}
