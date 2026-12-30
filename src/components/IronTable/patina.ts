import type {Node} from 'three/webgpu'

import {texture} from 'three/tsl'

import pixelField from '#src/lib/materials/pixelFields/index.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {size} from './burnishing.ts'
import {height, width} from './witnessMarks.ts'

const anisotropy = graphicsProfile.surfaceAnisotropy
// Requested as soon as the Forge’s code is here, so they are often made before its tables are.
const burnishing = pixelField('burnishing', {
  anisotropy,
  blank: [128, 128, 128, 128],
  height: size,
  width: size,
})
const witnessMarks = pixelField('witnessMarks', {
  anisotropy,
  blank: [0, 0, 0, 255],
  height,
  width,
})
export const noise = (p: Node<'vec2'>) => texture(burnishing, p.mul(1 / 8)).sub(0.5)
export const marks = (p: Node<'vec2'>) => texture(witnessMarks, p)
