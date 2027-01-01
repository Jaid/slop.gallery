import type {Node} from 'three/webgpu'

import {normalWorldGeometry, positionWorld, texture, vec2} from 'three/tsl'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {size} from '../antechamber/mineral.ts'
import pixelField from '../pixelFields/index.ts'

/** Borrow the Antechamber’s mineral field: clouding at three unrelated scales and the slope of the fine grain. Shift opposite walls along the normal, not at the joints between meshes. */
export default function grain(p: Node<'vec2'>) {
  const map = pixelField('mineral', {
    width: size,
    height: size,
    blank: [128, 128, 128, 128],
    anisotropy: graphicsProfile.surfaceAnisotropy,
  })
  const at = p.add(positionWorld.xz.dot(normalWorldGeometry.xz.abs()).mul(vec2(0.13, 0.29)))
  const read = (scale: number) => texture(map, at.mul(scale)).sub(128 / 255)
  const cloud = read(0.173)
  const flow = read(0.613)
  const seed = read(2.741)
  return {
    cloud: cloud.b,
    flow: flow.b,
    grit: seed.a.add(flow.a.mul(0.65)),
    slope: seed.rg.add(flow.gr.mul(0.78)),
  }
}
