import type {PickupShape} from '#src/lib/gallery/pickups/Pickup.ts'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, positionGeometry, vec2, vec3} from 'three/tsl'
import {ExtrudeGeometry, MeshStandardNodeMaterial, Shape} from 'three/webgpu'

import {PickupModel} from '#src/lib/gallery/pickups/Pickup.ts'
import {mergeParts} from '#src/lib/geometry.ts'
import {heightNormal, inside, visibleDetail} from '#src/lib/materials/filters.ts'
import {studioEnvironment} from '#src/lib/materials/studio.ts'

import Dish from '../base/Dish.ts'

const radius = 0.151
const height = 0.055
const tipZ = 0.082
/** Bloomy white rind wraps the wheel, not the cut faces. Just inside the rind the paste has a golden, almost runny creamline. */
function brieMaterial() {
  const material = new MeshStandardNodeMaterial({
    envMap: studioEnvironment,
    envMapIntensity: 0.48,
  })
  const p = positionGeometry
  const toHeel = float(radius).sub(vec2(p.x, p.z.sub(tipZ)).length())
  const depth = p.y.min(float(height).sub(p.y)).min(toHeel)
  const fold = mx_noise_float(p.mul(vec3(160, 240, 88)))
  const rind = inside(depth.sub(fold.mul(0.0015).add(0.003)))
  const wrinkle = fold.abs().smoothstep(0.03, 0.48)
  const cream = mix(color(hsl.integer(85, 82, 77)), color(hsl.integer(92, 63, 87)), depth.smoothstep(0.003, 0.014))
  material.colorNode = mix(cream, mix(color(hsl.integer(84, 18, 89)), color(hsl.integer(88, 14, 95)), wrinkle), rind)
  material.roughnessNode = mix(float(0.32), float(0.82), rind)
  const pixel = p.fwidth()
  material.normalNode = heightNormal(wrinkle.mul(rind).mul(0.00032).mul(visibleDetail(pixel.x.max(pixel.y).max(pixel.z), 0.006)))
  return material
}

export default class Brie extends Dish {
  readonly id = 'brie'
  readonly mass = 0.29
  readonly reach = 0.24
  readonly scales = [0.9, 1.3, 2] as const
  readonly shapes: ReadonlyArray<PickupShape> = [
    {
      kind: 'box',
      size: [0.159, height, 0.083],
      position: [0, height / 2, -0.026],
      border: 0.009,
    },
    {
      kind: 'box',
      size: [0.051, height - 0.003, 0.074],
      position: [0, (height - 0.003) / 2, 0.046],
      border: 0.011,
    },
  ]
  readonly title = 'A wedge of ripe Brie'

  createModel(detail = 1) {
    const shape = new Shape
    shape.absarc(0, 0, radius, Math.PI / 2 - 0.58, Math.PI / 2 + 0.58, false)
    shape.lineTo(0, 0)
    shape.closePath()
    const ease = 0.002
    const wedge = new ExtrudeGeometry(shape, {
      depth: height - 2 * ease,
      bevelThickness: ease,
      bevelSize: ease,
      bevelOffset: -ease,
      bevelSegments: 2 * detail,
      curveSegments: 8 * detail,
    })
    wedge.rotateX(-Math.PI / 2).translate(0, ease, tipZ)
    return new PickupModel([{
      name: 'bloomy-rind-and-paste',
      geometry: mergeParts([wedge.deleteAttribute('uv')]),
      material: brieMaterial(),
    }])
  }
}
