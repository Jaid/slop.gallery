import type {Wall} from '#src/lib/placement/wallGeometry.ts'
import type {Object3D} from 'three/webgpu'

import {uniform, vec2} from 'three/tsl'
import {Vector3, Vector4} from 'three/webgpu'

import {corniceBands, wallFace, wallOpeningTrim} from '#src/lib/gallery/architectureDimensions.ts'
import {siennaChairRail} from '#src/lib/gallery/sienna.ts'
import {openingArc} from '#src/lib/placement/wallGeometry.ts'

import {localWallPlane} from '../walls/localWallPlane.ts'

/** Each Sienna wall has at most one semicircular opening. On a solid wall put the jamb beyond the corner. */
export function measureWall(wall: Wall) {
  const hole = wall.holes?.[0]
  const {center, radius} = hole ? openingArc(hole) : {
    center: 0,
    radius: 0,
  }
  const cornice = corniceBands[0]
  const half = wall.width / 2 - wallFace
  const top = wall.height - cornice.drop - cornice.height / 2
  // On the unbroken walls there are two pairs of birds. On a wall with an arch, fit one pair on the left, never a fraction on the narrow piers.
  const span = hole ? half + hole.u - radius - wallOpeningTrim : half * 2
  const pairs = span < 4 ? 0 : Math.round(span / 6)
  const panel = Math.min((top - siennaChairRail) * 0.88, span / (2 * Math.max(pairs, 1)))
  return {
    size: new Vector4(half, top, panel, pairs),
    arch: new Vector3(hole?.u ?? wall.width * 2, center, radius + wallOpeningTrim),
  }
}

/** From `WallSurface`’s local meters and placed wall, so a single shader fits both the main room and the lower vestibule. */
export default function wallLayout() {
  const measures = new WeakMap<Wall, ReturnType<typeof measureWall>>
  const of = (object: Object3D) => measures.getOrInsertComputed(object.userData.wall as Wall, measureWall)
  const size = uniform(new Vector4).onObjectUpdate(({object}) => of(object!).size)
  const arch = uniform(new Vector3).onObjectUpdate(({object}) => of(object!).arch)
  const {point: p, pixel} = localWallPlane()
  const height = size.y.sub(siennaChairRail)
  const up = p.y.sub(siennaChairRail)
  const casing = vec2(p.x.sub(arch.x), p.y.sub(arch.y).max(0)).length().sub(arch.z)
  const side = size.x.sub(p.x.abs()).min(casing)
  const edge = up.min(height.sub(up)).min(side)
  return {
    p,
    pixel,
    up,
    height,
    side,
    edge,
    halfWidth: size.x,
    arch,
    casing,
    panels: {
      width: size.z,
      pairs: size.w,
      // Across the long hanging run, from its middle.
      x: p.x.sub(arch.x.sub(arch.z).min(size.x).sub(size.x).mul(0.5)),
    },
    shade: edge.smoothstep(0, 0.14).mul(0.32).add(0.68),
  }
}
