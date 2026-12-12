import type {MarbleStyle} from './marble.ts'

import {max, normalWorldGeometry, positionWorld, select, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial} from 'three/webgpu'

import {marble} from './marble.ts'

/** Honed marble with continuous veins across adjoining walls and casings. Map upright faces along the wall and up, sills and soffits in the horizontal plane. */
export default class MarbleWallMaterial extends MeshStandardNodeMaterial {
  constructor(style: MarbleStyle, seed: number) {
    super({
      roughness: 0.62,
      metalness: 0,
      envMapIntensity: 1,
    })
    const n = normalWorldGeometry
    const vertical = n.y.abs().lessThan(0.5)
    const along = vec3(n.z, 0, n.x.negate()).normalize()
    const u = select(vertical, positionWorld.dot(along), positionWorld.x)
    const v = select(vertical, positionWorld.y, positionWorld.z)
    this.colorNode = marble({
      style,
      seed,
      u,
      v,
      footprint: max(u.fwidth(), v.fwidth()),
    }).color
  }
}
