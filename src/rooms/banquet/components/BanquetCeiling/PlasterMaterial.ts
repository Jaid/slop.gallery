import type {Node} from 'three/webgpu'

import {attribute, cameraProjectionMatrix, float, mix, positionGeometry, positionView, screenSize, texture, transformNormalToView, vec2, vec3, vec4} from 'three/tsl'

import {size as tileSize} from '#src/components/IronTable/burnishing.ts'
import {Finish} from '#src/components/SolarStairFlight/ceiling/Finish.ts'
import {banquetCeilingUnderside} from '#src/lib/gallery/banquet.ts'
import {heightNormal} from '#src/lib/materials/filters.ts'
import pixelField from '#src/lib/materials/pixelFields/index.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {ceiling, panes} from './Lining.ts'
import {shoulder} from './plaster.ts'

type Float = Node<'float'>

/** what the profile along the walls averages to: its color in linear light, a little lighter than that of its paint, as its steps catch more light than they shade, and how steeply it rises from the walls into the ceiling */
const [profileColor, profileSlope] = [[0.84, 0.78, 0.67], 0.72] as const
/** The noise of the Forge’s iron, read obliquely, so the grain carries on over the short upright faces. */
function grain() {
  const tile = pixelField('burnishing', {
    anisotropy: graphicsProfile.surfaceAnisotropy,
    blank: [128, 128, 128, 128],
    height: tileSize,
    width: tileSize,
  })
  const p = positionGeometry.xz.add(positionGeometry.y.mul(vec2(0.65, -0.83)))
  const broad = texture(tile, p.mul(0.083)).sub(0.5)
  const rag = texture(tile, p.yx.mul(vec2(-0.49, 0.63)).add(broad.rg.mul(0.037))).sub(0.5)
  const tooth = texture(tile, p.mul(2.17)).sub(0.5)
  return {
    rag,
    sand: tooth.b.add(rag.a.mul(0.66)).add(tooth.g.mul(0.51)),
    wash: broad.g.add(rag.r.mul(0.52)).add(rag.g.mul(0.43)),
  }
}
/** A soft bead of the given radius around `offset` on average over a pixel `width` wide, worked out exactly, so it fades from afar instead of crawling. */
function bead(distance: Float, width: Float, offset: number, radius: number) {
  const area = (at: Float) => {
    const t = at.div(radius).clamp(-1, 1)
    const reach = t.abs()
    return t.sub(t.mul(reach).mul(reach)).add(t.mul(reach).mul(reach).mul(reach).mul(0.5))
  }
  const at = distance.sub(offset)
  return area(at.add(width.mul(0.5))).sub(area(at.sub(width.mul(0.5)))).mul(radius).div(width)
}

/** Cream plaster floated by hand, a double reed drawn round its field, which turns back in a quadrant at every corner. Its geometry colors the profiles by the attribute `pigment`. */
export default class PlasterMaterial extends Finish {
  constructor() {
    super('Floated plaster')
    const {rag, sand, wash} = grain()
    const p = positionGeometry.xz
    const pixel = p.fwidth()
    const edges = vec2(ceiling.halfX, ceiling.halfZ).sub(p.abs())
    const border = edges.x.min(edges.y)
    const from = edges.sub(0.94)
    const quadrant = from.length().sub(0.42)
    const straight = from.x.min(from.y)
    const reed = straight.min(quadrant)
    // The footprint of a pixel across the reed, which runs along either wall and round the corners.
    const width = quadrant.lessThan(straight).select(from.normalize().abs().dot(pixel), from.x.lessThan(from.y).select(pixel.x, pixel.y)).max(0.0005).toVar()
    const ridge = bead(reed, width, 0, 0.024).add(bead(reed, width, 0.054, 0.012).mul(0.74))
    const recess = bead(reed, width, -0.027, 0.021).add(bead(reed, width, 0.037, 0.017)).add(bead(reed, width, 0.07, 0.013))
    const [, middle, last] = panes
    const pitch = last.z - middle.z
    const nearest = p.y.div(pitch).round().clamp(-1, 1).mul(pitch)
    const rim = p.sub(vec2(middle.x, nearest)).abs().sub(vec2(middle.halfX, middle.halfZ))
    const distance = rim.x.max(rim.y)
    const occlusion = border.sub(shoulder).min(distance.sub(0.2)).smoothstep(0, 0.15)
    const flat = float(positionGeometry.y.greaterThan(banquetCeilingUnderside - 0.001)).mul(border.smoothstep(0.68, shoulder))
    const contact = mix(distance.smoothstep(0, 0.115).mul(0.39).add(0.61), occlusion.mul(0.36).add(0.64), flat)
    // The steps of the profiles are finer than a pixel from afar, where they would break into dashes, so they blend into the slope and the color they average to.
    const size = positionView.z.mul(-2).div(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y))
    const profiled = positionGeometry.y.lessThan(banquetCeilingUnderside - 0.0001).or(border.lessThan(shoulder - 0.0001))
    const far = size.smoothstep(0.004, 0.015).mul(0.85).mul(float(profiled))
    const inward = edges.x.lessThan(edges.y).select(vec2(p.x.sign(), 0), vec2(0, p.y.sign())).mul(border.lessThan(shoulder).select(float(-profileSlope), float(0)))
    const pigment = mix(attribute<'vec3'>('pigment', 'vec3'), vec3(...profileColor), far)
    const mottling = wash.mul(0.145).add(rag.b.mul(0.06)).add(sand.mul(0.11))
    const tint = pigment.mul(contact).mul(ridge.mul(0.25).sub(recess.mul(0.19)).add(mottling).add(1))
    this.colorNode = tint
    this.emissiveNode = tint.mul(0.026)
    this.roughnessNode = float(0.77).sub(wash.mul(0.11)).add(sand.mul(0.14))
    const surface = heightNormal(ridge.mul(0.005).add(sand.mul(0.00032)).add(wash.mul(0.0012)))
    this.normalNode = mix(surface, transformNormalToView(vec3(inward.x, -1, inward.y).normalize()), far).normalize()
  }
}
