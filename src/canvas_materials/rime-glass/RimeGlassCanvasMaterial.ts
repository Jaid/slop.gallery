import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {float, Fn, mx_cell_noise_vec3, mx_noise_float, uv, vec2, vec3} from 'three/tsl'

import {heightNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'

const pitch = 0.105
const fringe = 0.16

type Float = Node<'float'>

/** One ice fern growing in from an edge. Lengths and the pixel footprint are in meters. */
const iceFern = Fn(([along, inset, limit, pixel, salt, cell]: [Float, Float, Float, Float, Float, Float]) => {
  const seed = mx_cell_noise_vec3(vec3(cell, salt, 0)).toVar()
  const length = limit.mul(seed.y.mul(0.83).add(0.17)).max(0.001).toVar()
  const grow = inset.div(length).toVar()
  const tip = grow.clamp().toVar()
  const bend = tip.mul(seed.z.sub(0.5)).mul(0.058).add(tip.pow2().mul(seed.x.sub(0.5)).mul(0.028))
  const stem = along.sub(cell.mul(pitch)).sub(seed.x.sub(0.5).mul(0.054)).sub(bend).toVar()
  const across = stem.abs().toVar()
  const spine = across.sub(tip.oneMinus().mul(0.0013).add(0.00042))
  // Project along the branch axes to find each pair’s root on the spine. The two
  // sides grow at different angles and taper off at different lengths.
  const pairs = seed.z.mul(5).floor().add(4).min(length.div(0.0058).floor().max(1))
  const slope = stem.sign().mul(seed.z.sub(0.5)).mul(0.56).add(0.69).toVar()
  const start = grow.sub(across.mul(slope).div(length)).mul(pairs).toVar()
  const row = start.round().toVar()
  const root = row.div(pairs).clamp()
  const twig = stem.sign().mul(seed.y.sub(0.5)).mul(0.14).add(0.29)
  const reach = root.oneMinus().mul(root.smoothstep(0, 0.27)).mul(length.mul(twig)).toVar()
  const offshoot = start.sub(row).abs().mul(length.div(pairs)).div(slope.pow2().add(1).sqrt())
  const branch = offshoot.sub(root.oneMinus().mul(0.00058).add(0.00036)).max(across.sub(reach))
  const distance = spine.min(branch).max(inset.sub(length)).toVar()
  // Widen subpixel needles without making them any brighter, and fade their tips.
  const filter = pixel.mul(0.65).max(0.00055)
  const reachLimit = along.sub(cell.mul(pitch)).abs().smoothstep(pitch * 0.88, pitch).oneMinus()
  return distance.div(filter).smoothstep(-1, 1).oneMinus().mul(float(0.0015).div(filter).min(1)).mul(grow.smoothstep(0.78, 1).oneMinus()).mul(reachLimit)
}, {
  name: 'iceFern',
  along: 'float',
  inset: 'float',
  limit: 'float',
  pixel: 'float',
  salt: 'float',
  cell: 'float',
  return: 'float',
})
// Each fern fades out within one pitch. Read both bracketing cells so the
// fronds can cross halfway between their centers without being cut off.
function iceFerns(along: Float, inset: Float, limit: Float, pixel: Float, salt: Float) {
  const cell = along.div(pitch).floor().toVar()
  return iceFern(along, inset, limit, pixel, salt, cell).max(iceFern(along, inset, limit, pixel, salt, cell.add(1)))
}

/** Ice ferns and granular hoarfrost creep in from the edges of an otherwise clear pane. */
export default class RimeGlassCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Clear ice glazed with branching frost at the edges and a dusting of blue-white rime.'
  override readonly strength = 0.76
  override readonly title = 'Rime glass'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: 'needles and fine rime soften as the pixel footprint grows; the frosted margin stays',
      },
      {
        base: 'light',
        description: 'ice reflects softly in the clear middle and scatters light across the raised, matte frost',
      },
      {
        base: 'texture',
        description: 'RGB stays clear in the middle; the ice veils it near the edges',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, footprint, image, position, uvPerMeter}: CanvasSurface) {
    const coords = uv().sub(0.5).toVar()
    const edge = vec2(0.5).sub(coords.abs()).max(0).div(uvPerMeter).toVar()
    // Scale down the fringe on small prints. An intentional image crop crops its frost too.
    const limit = float(0.19).div(uvPerMeter.x.max(uvPerMeter.y)).min(fringe).toVar()
    const drift = mx_noise_float(position.mul(13)).toVar()
    const corner = edge.x.max(edge.y).div(limit.max(0.001)).smoothstep(0.2, 1.65).oneMinus()
    const inland = limit.mul(drift.mul(1.05).add(corner.mul(0.52)).add(0.61).clamp(0.17, 1)).toVar()
    const needles = iceFerns(position.x, edge.y, inland, footprint, coords.y.sign().add(1)).max(iceFerns(position.y, edge.x, inland, footprint, coords.x.sign().add(5)))
    const powder = mx_noise_float(position.mul(31)).mul(0.43).add(drift.mul(0.96)).add(corner.mul(0.32)).add(0.51)
    const rim = edge.x.min(edge.y).div(inland.mul(0.56).max(0.001)).smoothstep(0, 1).oneMinus().mul(powder.clamp())
    const grains = mx_noise_float(position.mul(165)).mul(fine(0.006)).mul(0.6).add(0.85)
    const frost = rim.mul(grains).mul(0.78).max(needles.mul(0.96)).clamp().toVar()
    const normal = heightNormal(frost.mul(0.00072))
    material.colorNode = vec3(0.59, 0.78, 0.87).mul(frost)
    material.emissiveNode = image.mul(frost.mul(-0.61).add(1))
    material.normalNode = normal
    material.roughnessNode = frost.mul(0.5).add(0.28)
    material.clearcoatNode = frost.mul(-0.41).add(0.44)
    material.clearcoatNormalNode = normal
    material.clearcoatRoughnessNode = frost.mul(0.45).add(0.23)
  }
}
