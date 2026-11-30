import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, min, mix, mx_noise_float, positionWorld, select, vec2, vec3} from 'three/tsl'

import {visibleDetail} from '../filters.ts'
import FloorFinishMaterial from './FloorFinishMaterial.ts'
import {cellRandom, floorFootprint, floorJoint} from './grid.ts'

type Float = Node<'float'>

/** Irregular, tightly packed granules, each cut by its neighbors, with a random shade and a fine boundary. */
function corkGranules(point: Node<'vec2'>) {
  const cell = point.floor()
  let nearest: Float = float(10)
  let second: Float = float(10)
  let shade: Float = float(0)
  for (const x of [-1, 0, 1]) {
    for (const y of [-1, 0, 1]) {
      const id = cell.add(vec2(x, y))
      const center = id.add(vec2(cellRandom(id, 2), cellRandom(id, 3)).mul(0.8).add(0.1))
      const distance = point.sub(center).length().toVar(`corkDistance${x + 1}${y + 1}`)
      const closer = distance.lessThan(nearest)
      shade = select(closer, cellRandom(id, 4), shade).toVar(`corkShade${x + 1}${y + 1}`)
      second = select(closer, nearest, min(second, distance)).toVar(`corkSecond${x + 1}${y + 1}`)
      nearest = min(nearest, distance).toVar(`corkNearest${x + 1}${y + 1}`)
    }
  }
  return {
    boundary: second.sub(nearest),
    shade,
  }
}

/** Waxed cork tiles, made of compressed bark granules and fine pores, with quiet staggered joints. */
export default class CorkFloorMaterial extends FloorFinishMaterial {
  constructor(origin: readonly [number, number], reflections = true) {
    const p = positionWorld.xz.sub(vec2(...origin))
    const pixel = floorFootprint()
    const row = p.y.div(0.3).floor()
    const grid = p.div(vec2(0.6, 0.3)).add(vec2(row.mod(2).mul(0.5), 0))
    const cell = grid.floor()
    const local = grid.fract().sub(0.5).mul(vec2(0.6, 0.3))
    const edge = float(0.3).sub(local.x.abs()).min(float(0.15).sub(local.y.abs()))
    const joint = floorJoint(edge, pixel, 0.0013).toVar('corkJoint')
    const tone = cellRandom(cell, 1)
    // Each tile is cut from a different part of the bark. A smooth warp and elongated cells break up the regularity of the underlying lattice.
    const warp = vec2(mx_noise_float(vec3(local.mul(15), tone.mul(30))), mx_noise_float(vec3(local.mul(15), tone.mul(30).add(4)))).mul(0.0055)
    const bark = local.add(warp).mul(vec2(65, 95)).add(vec2(tone.mul(97), tone.mul(73)))
    const {boundary, shade} = corkGranules(bark)
    const detail = visibleDetail(pixel, 0.016)
    const chips = mix(float(0.5), shade, detail)
    const fissures = boundary.smoothstep(0, 0.14).oneMinus().mul(detail)
    const flecks = mx_noise_float(vec3(local.mul(vec2(100, 180)), tone.mul(50))).mul(visibleDetail(pixel, 0.014))
    const finePores = flecks.smoothstep(0.24, 0.55).mul(visibleDetail(pixel, 0.014))
    const chipTone = chips.mul(0.48).add(tone.mul(0.25)).add(flecks.mul(0.12)).add(0.12).clamp(0, 1)
    const cork = mix(color(hsl.integer(63, 42, 40)), color(hsl.integer(80, 43, 76)), chipTone)
    const textured = mix(cork, color(hsl.integer(54, 35, 31)), fissures.mul(0.3).add(finePores.mul(0.22)).min(0.55))
    const edgeRelief = edge.smoothstep(0.001, 0.006).mul(0.0007).mul(visibleDetail(pixel, 0.014))
    super({
      color: mix(textured, color(hsl.integer(63, 29, 35)), joint).toVec3(),
      height: edgeRelief.sub(fissures.mul(0.00013)).sub(finePores.mul(0.0001)).add(flecks.mul(0.00008)),
      joint,
      roughness: float(0.64).add(joint.mul(0.18)),
    }, {
      body: hsl.integer(68, 39, 50),
      grazingStrength: 0.14,
      loss: 4,
      name: 'Waxed cork',
      reflections,
      roughness: 0.64,
      strength: 0.012,
    })
  }
}
