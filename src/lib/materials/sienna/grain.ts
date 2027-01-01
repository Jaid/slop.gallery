import type {Node} from 'three/webgpu'

import {modelPosition, texture, vec2} from 'three/tsl'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import pixelField from '../pixelFields/index.ts'
import {size} from '../vesper/limeAndLeaf.ts'

/** The Vesper’s gilding next door has a field of mottling and slopes. Take cuts of it at different scales on every wall, unrelated to the repeat of the drawing. */
export default function grain(p: Node<'vec2'>) {
  const map = pixelField('limeAndLeaf', {
    width: size,
    height: size,
    anisotropy: graphicsProfile.surfaceAnisotropy,
    blank: [128, 128, 128, 128],
  })
  const at = p.add(modelPosition.xz)
  return (x: number, y = x) => texture(map, at.mul(vec2(x, y))).sub(0.5)
}
