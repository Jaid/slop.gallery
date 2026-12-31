import type {WallOpening} from '#src/lib/placement/wallGeometry.ts'
import type {Node} from 'three/webgpu'

import {materialList, materialProperty} from 'material-graph-kit'
import {abs, color, float, Fn, Loop, max, mix, normalGeometry, positionLocal, select, vec2} from 'three/tsl'
import {MeshStandardNodeMaterial, Vector3, Vector4} from 'three/webgpu'

import {baseboardCapHeight as defaultBaseboardCapHeight, defaultBaseboardHeight, wallOpeningTrim} from '#src/lib/gallery/architectureDimensions.ts'

import {inside, line} from '../filters.ts'
import {calacatta, marble} from '../marble/marble.ts'
import {gilt, paintedPlaster, slateBoiserie as palette} from './paint.ts'

export type BoiserieTrimOptions = {
  /** height of the projecting upper cap, 4 cm by default */
  baseboardCapHeight?: number
  /** total height of the baseboard, whose upper cap is gilded */
  baseboardHeight?: number
  /** the wall’s doorways, whose surrounds and plinths are carved from marble */
  holes?: ReadonlyArray<WallOpening>
  /** the wall’s height, which places the cornice */
  wallHeight: number
}

type Float = Node<'float'>

/** height of the plinth blocks at the foot of a classic doorway surround */
const plinthHeight = 0.4
/** how far a plinth block reaches beyond the surround’s outer edge, as `createArchitectureGeometry` builds it */
const plinthOverhang = 0.065
/** width of the gilt bead along a doorway surround’s outer edge */
const surroundBead = 0.028
/** room for the openings of one wall */
const maxHoles = 6
/** An opening as its center along the wall, half-width, height, and 1 for an arch plus 2 for one that cuts through the baseboard, packed for the shader. */
const packHole = (hole: WallOpening) => new Vector4(hole.u, hole.width / 2, hole.height, (hole.profile === 'arch' ? 1 : 0) + (hole.bottom ? 2 : 0))
/** Signed distance from a wall point to the outline of a packed opening, negative inside, as the CSG cutters shape it. */
const openingDistance = (point: Node<'vec2'>, hole: Node<'vec4'>): Float => {
  const radius = hole.y
  const x = point.x.sub(hole.x)
  const spring = hole.z.sub(radius)
  const below = point.y.lessThan(spring)
  const side = x.abs().sub(radius)
  const arc = vec2(x, point.y.sub(spring)).length().sub(radius)
  const q = vec2(x.abs().sub(radius), point.y.sub(hole.z))
  const rectangle = q.max(0).length().add(q.x.max(q.y).min(0))
  return select(hole.w.mod(2).greaterThan(0.5), select(below, side, arc), rectangle)
}
/** The trim every wall shares, whatever its layout, which it reads from the material. */
function boiserieTrim() {
  const holes = materialList('holes', 'vec4', maxHoles)
  const layout = materialProperty('layout', 'vec3')
  const u = positionLocal.x.toVar('trimU')
  const v = positionLocal.y.toVar('trimV')
  const depth = positionLocal.z.toVar('trimDepth')
  const point = vec2(u, v)
  const n = normalGeometry
  const footprint = max(max(u.fwidth(), v.fwidth()), depth.fwidth()).toVar('trimFootprint')
  // The surrounds’ stone is mapped onto whichever plane a face lies in.
  const facingRoom = abs(n.z).greaterThan(0.5)
  const facingAlong = abs(n.x).greaterThan(0.5)
  const stoneU = select(facingRoom, u, select(facingAlong, depth, u))
  const stoneV = select(facingRoom.or(facingAlong), v, depth)
  const trim = Fn(() => {
    const surround = float(0).toVar()
    const bead = float(0).toVar()
    Loop(holes.count, ({i}) => {
      const hole = holes.element(i)
      const distance = openingDistance(point, hole).toVar()
      // The surround runs around the opening; the plinths stand beside its foot, unless it cuts through the baseboard.
      const inSurround = inside(distance.sub(wallOpeningTrim + 0.002))
      const inPlinth = inside(u.sub(hole.x).abs().sub(hole.y.add(wallOpeningTrim + plinthOverhang + 0.002))).mul(inside(v.sub(plinthHeight + 0.002))).mul(hole.w.lessThan(1.5).select(float(1), float(0)))
      surround.assign(surround.max(inSurround.max(inPlinth)))
      bead.assign(bead.max(line(distance.sub(wallOpeningTrim - surroundBead / 2), surroundBead / 2).mul(inPlinth.oneMinus()).mul(v.greaterThan(plinthHeight).select(float(1), float(0)))))
    })
    return vec2(surround, bead)
  })().toVar('trimOpenings')
  const surroundShare = trim.x
  const bead = trim.y
  const stoneColor = marble({
    footprint,
    name: 'surroundMarble',
    seed: 17,
    style: calacatta,
    u: stoneU,
    v: stoneV,
  }).color
  // The gilt cap of the baseboard, and the cornice’s lower band.
  const {x: baseboard, y: capHeight, z: height} = layout
  const cap = inside(baseboard.sub(capHeight).sub(v)).mul(inside(v.sub(baseboard.add(0.001))))
  const corniceBand = inside(height.sub(0.47).sub(v)).mul(inside(v.sub(height.sub(0.37))))
  const giltShare = mix(cap.max(corniceBand), bead, surroundShare).toVar('trimGilt')
  const plaster = paintedPlaster({
    footprint,
    seed: 5,
    u,
    v: v.add(depth),
  })
  // Baseboards are a shade deeper than the wall; the cornice matches the wall paint.
  const paint = mix(color(palette.paintDeep), color(palette.paint), v.step(2)).mul(plaster.shade)
  let albedo = mix(paint, stoneColor, surroundShare)
  albedo = mix(albedo, gilt({
    palette,
    u,
    v,
  }), giltShare)
  return {
    color: albedo,
    metalness: giltShare.mul(0.55),
    roughness: mix(mix(float(0.62), float(0.22), surroundShare), float(0.28), giltShare),
  }
}
let shared: ReturnType<typeof boiserieTrim> | undefined

/**
 * The trim of a painted, gilded wall: deep-painted baseboards with a gilt cap, a cornice whose lower band is gilded, and honed marble doorway surrounds edged by a gilt bead.
 *
 * Meant for the trim and cornice meshes of one wall, in its local coordinates (x along the wall from its center, y up from its floor, +z into the room). The walls only differ in their layouts, so all of them share one shader.
 */
export default class BoiserieTrimMaterial extends MeshStandardNodeMaterial {
  /** the wall’s openings, see `packHole` */
  readonly holes: ReadonlyArray<Vector4>
  /** the heights of the baseboard, its cap and the wall */
  readonly layout: Vector3

  constructor({baseboardCapHeight = defaultBaseboardCapHeight, baseboardHeight = defaultBaseboardHeight, holes = [], wallHeight}: BoiserieTrimOptions) {
    super({
      roughness: 0.6,
      metalness: 0,
      envMapIntensity: 1,
    })
    if (!(wallHeight > 1) || !(baseboardCapHeight > 0) || !(baseboardHeight > baseboardCapHeight)) {
      throw new RangeError(`Boiserie trim needs a wall taller than 1 m and a baseboard taller than its ${baseboardCapHeight * 100} cm cap.`)
    }
    if (holes.length > maxHoles) {
      throw new RangeError(`Boiserie trim holds up to ${maxHoles} openings.`)
    }
    this.holes = holes.map(packHole)
    this.layout = new Vector3(baseboardHeight, baseboardCapHeight, wallHeight)
    shared ??= boiserieTrim()
    this.colorNode = shared.color
    this.metalnessNode = shared.metalness
    this.roughnessNode = shared.roughness
  }
}
