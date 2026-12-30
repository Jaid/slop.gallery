import type {IronTable} from '#src/lib/gallery/ironTable.ts'
import type {Frame} from './frame.ts'
import type {Node, Object3D} from 'three/webgpu'

import {attribute, color, float, max, mix, normalGeometry, positionGeometry, roughness, screenCoordinate, uniform, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial, Vector2, Vector3} from 'three/webgpu'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'
import {studioEnvironment} from '#src/lib/materials/studio.ts'
import MaterialOutputsNode from '#src/lib/rendering/MaterialOutputsNode.ts'

import {marks, noise} from './patina.ts'

/** what sets a table apart from the others, which its meshes carry as `userData.cut`, so all of them share their materials */
export type Cut = {
  /** where in the block its slab was cut and how its enamel is mottled, as an offset into the noise */
  offset: Vector2
  /** the slab’s length, height over the floor and depth */
  size: Vector3
}

/** Broad softboxes in the enamel and turned edges. Leave the nearby artwork out of these scuffed surfaces. */
export function satin(name: string, reflection: number) {
  const material = new MeshStandardNodeMaterial({
    name,
    envMap: studioEnvironment,
    envMapIntensity: reflection,
  })
  material.mrtNode = new MaterialOutputsNode({metalrough: vec2(0, roughness)})
  // Share the PCF coverage of neighboring pixels on broad, nearly flat surfaces. The four-sample penumbra otherwise leaves a visible screen pattern over the hone.
  const direction = screenCoordinate.xy.floor().mod(2).negate().add(0.5)
  // TSL’s dFdy is upward whereas screen coordinates count from the top.
  material.receivedShadowNode = (shadow = float(1)) => shadow.add(shadow.dFdx().mul(direction.x).sub(shadow.dFdy().mul(direction.y)).mul(0.64)).clamp(0, 1)
  return material
}
export const cutOf = ({depth, height, length}: IronTable, seed: number): Cut => ({
  offset: new Vector2(seed * 0.4167 % 1, seed * 0.6471 % 1),
  size: new Vector3(length, height, depth),
})
const uncut: Cut = {
  offset: new Vector2,
  size: new Vector3(1, 1, 1),
}
const cutIn = (object: Object3D | null) => (object?.userData.cut as Cut | undefined) ?? uncut
const offset = uniform(uncut.offset).onObjectUpdate(({object}) => cutIn(object).offset)
const size = uniform(uncut.size).onObjectUpdate(({object}) => cutIn(object).size)

export type Surface = ReturnType<typeof surface>

export function enamel({alloy, paint}: Frame) {
  const material = satin('Enameled cast iron', 0.35)
  const {x: metal, y: corner} = attribute('hardware', 'vec2')
  const p = positionGeometry
  const metric = vec2(p.x.add(p.z.mul(0.73)), p.y.sub(p.z.mul(0.8))).add(offset)
  const scale = noise(metric.mul(4.9))
  const tooth = noise(metric.mul(65))
  const scuff = scale.b.add(tooth.b.mul(0.65))
  const chips = scuff.add(corner.mul(0.29)).smoothstep(0.5, 0.67)
  const steel = mix(color(0x74_4A_2D), color(0x94_8E_81), corner.mul(0.83))
  const iron = mix(color(paint), steel, chips)
  const bronze = mix(color(alloy), color(0x49_36_20), scale.g.smoothstep(0.09, 0.4).mul(0.83))
  const exposed = max(chips, metal)
  // Darken the smooth fillet in the shadow of the slab, also in fast mode without AO.
  const occlusion = p.y.smoothstep(1, 1.16).mul(-0.28).add(1).mul(p.y.smoothstep(0, 0.09).mul(0.42).add(0.58))
  material.colorNode = mix(iron, bronze, metal).mul(scale.g.mul(0.37).add(tooth.g.mul(0.31)).add(1)).mul(occlusion)
  material.roughnessNode = float(0.39).add(scuff.mul(0.23)).sub(metal.mul(0.11))
  material.metalnessNode = exposed.mul(0.41).add(0.24)
  material.normalNode = heightNormal(tooth.g.mul(0.00014).sub(chips.mul(0.00015)))
  return material
}

/** Metric coordinates in the *body*, including the blank area under the sink. Unfold the vertical edge onto the texture so even a nick at the arris continues down the side. */
export function surface(radius: number) {
  const p = positionGeometry
  const drop = size.y.sub(p.y)
  const sides = size.xz.div(2).sub(p.xz.abs())
  const corner = vec2(radius).sub(sides).max(0)
  const edge = sides.x.min(sides.y).max(radius).sub(corner.length())
  const out = corner.div(corner.length().max(0.0001)).mul(p.xz.sign())
  const face = normalGeometry.y.smoothstep(0.15, 0.93)
  const flat = p.xz.add(out.mul(drop).mul(normalGeometry.y.smoothstep(-1, -0.5)))
  const shift = offset
  const cut = flat.add(shift.mul(6.7))
  const pixel = max(p.x.fwidth(), p.y.fwidth(), p.z.fwidth())
  const age = noise(cut.mul(2.6))
  const pore = noise(cut.mul(41.8))
  const grit = pore.a.add(pore.b)
  // Turn the cut end for end across tables. The swatch is larger than a top, even down over both edges.
  const orientation = shift.step(0.35).mul(-2).add(1)
  const raw = marks(flat.mul(orientation).mul(vec2(0.1875, 0.375)).add(shift))
  const broken = pore.g.add(age.b.mul(0.56)).mul(1.7).add(0.91).clamp(0, 1.35)
  const scars = raw.rgb.mul(broken)
  const rubbed = age.g.mul(0.86).add(age.b.mul(0.45)).add(pore.g.mul(0.23)).smoothstep(-0.22, 0.24)
  const nick = grit.mul(0.6).add(pore.g).add(age.b.mul(0.6)).smoothstep(0.43, 0.69).mul(edge.smoothstep(0.003, 0.023).oneMinus())
  const surfaceNormal = (height: Node<'float'>) => heightNormal(height.add(grit.mul(0.000045)).sub(nick.mul(0.00046)).sub(scars.r.mul(0.00027)).sub(scars.b.mul(0.00046)).mul(visibleDetail(pixel, 0.035)))
  return {
    age,
    cut,
    drop,
    edge,
    face,
    grit,
    nick,
    p,
    pixel,
    pore,
    rubbed,
    scars,
    shift,
    sides,
    surfaceNormal,
  }
}
