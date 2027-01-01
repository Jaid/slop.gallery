import type {Node} from 'three/webgpu'

import {attribute, cameraPosition, cameraProjectionMatrix, color, mix, modelWorldMatrix, normalWorldGeometry, positionGeometry, screenSize, uv, varying, vec3, vec4} from 'three/tsl'

import {visibleDetail, worldNormalToView} from '#src/lib/materials/filters.ts'

import WoolMaterial from './WoolMaterial.ts'

/** What a carpet’s wool looks like at a point of its face. */
export type Weave = {
  color: Node<'vec3'>
  /** how strongly the loose fibers on its face glow against the light */
  fuzz: number
  /** how steeply its face leans along x and z, in meters per meter */
  slope: Node<'vec2'>
}

/** the cords of the fringe */
export type Cords = {
  color: number
  spacing: number
}
type Float = Node<'float'>

/** the boards that show between the cords of a fringe */
const betweenCords = vec3(0.13, 0.06, 0.025)

/** Wool on a `ClothGeometry`. */
export default abstract class ClothMaterial extends WoolMaterial {
  /** the longer side of a pixel on the carpet, in meters */
  protected readonly pixel: Float = (fwidth => fwidth.x.max(fwidth.y))(uv().fwidth()).toVar('clothPixel')
  /** where the point lies on the loom, in meters from the middle of the carpet */
  protected readonly place: Node<'vec2'> = uv()

  /** Lays the weave over the face of the cloth, darker where its edges turn away from the light, and twists the fringe. */
  protected weave({color: face, fuzz, slope}: Weave, cords?: Cords) {
    const yarn = attribute<'vec4'>('yarn', 'vec4')
    const lit = face.mul(yarn.x)
    if (!cords) {
      this.dye(lit, fuzz)
      this.normalNode = worldNormalToView(normalWorldGeometry.add(vec3(slope.x, 0, slope.y)).normalize())
      return
    }
    const loose = yarn.y
    const across = uv().x
    // Once a bundle only spans a few pixels, its cords close up, so no sliver of the boards between them flickers without temporal antialiasing. They lie side by side along z, which a low view from there foreshortens.
    const eye = cameraPosition.sub(modelWorldMatrix.mul(positionGeometry).xyz)
    const foreshortening = eye.y.abs().div(eye.yz.length().max(0.001))
    const pixelsPerMeter = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y).mul(0.5).div(eye.length().max(0.01))
    const closed = varying(pixelsPerMeter.mul(foreshortening).mul(cords.spacing).smoothstep(6, 14).oneMinus().mul(loose))
    this.positionNode = vec3(positionGeometry.xy, positionGeometry.z.add(yarn.z.mul(closed)))
    // Two plies wind round each other along every cord.
    const close = closed.oneMinus()
    const ply = uv().y.mul(Math.PI * 2 / 0.009).add(across.mul(2.2)).sin().mul(visibleDetail(uv().y.fwidth(), 0.006)).mul(close)
    const round = across.mul(across).mul(-0.6).mul(close).add(1)
    // Closed up, the bundles still part from each other for as long as the pixels can tell.
    const parting = yarn.w.abs().smoothstep(0.45, 1).mul(visibleDetail(yarn.w.fwidth().mul(cords.spacing / 2), cords.spacing)).mul(closed)
    const cord = mix(color(cords.color), betweenCords, closed.mul(0.12).add(parting.mul(0.6))).mul(round).mul(ply.mul(0.24).add(1))
    this.dye(mix(lit, cord.mul(mix(yarn.x, 0.9, closed)), loose), fuzz)
    const lean = mix(vec3(slope.x, 0, slope.y), vec3(ply.mul(0.16), 0, across.mul(0.6)).mul(close), loose)
    this.normalNode = worldNormalToView(normalWorldGeometry.add(lean).normalize())
  }
}
