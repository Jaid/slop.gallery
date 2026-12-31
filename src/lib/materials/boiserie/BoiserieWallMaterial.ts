import type {WallRectangle} from '#src/lib/gallery/banquet.ts'
import type {Node} from 'three/webgpu'

import {materialList, materialProperty} from 'material-graph-kit'
import {abs, color, float, Fn, Loop, max, mix, normalGeometry, positionLocal, select, vec2, vec3} from 'three/tsl'
import {MeshStandardNodeMaterial, Vector3, Vector4} from 'three/webgpu'

import {banquetBoiserie} from '#src/lib/gallery/banquet.ts'

import {heightNormal, inside, line, visibleDetail} from '../filters.ts'
import {calacatta, marble} from '../marble/marble.ts'
import {gilt, paintedPlaster, slateBoiserie as palette} from './paint.ts'

export type BoiserieWallOptions = {
  /** rectangles framed by a gilt molding */
  panels: ReadonlyArray<WallRectangle>
  /** gilt chair rail bands; the wall below them is painted a shade deeper */
  rails?: ReadonlyArray<WallRectangle>
  seed?: number
}

const {moldingDepth, moldingHalfWidth} = banquetBoiserie
/** depth of the chair rail, in meters, for shading only */
const railDepth = 0.012
/** distance of the inner fillet from the panel outline, and its half-width, in meters */
const innerFilletInset = 0.085
const innerFilletHalfWidth = 0.004
/** room for the panels and rails of one wall */
const maxPanels = 8
const maxRails = 4
/** A rectangle as its center and half-size, packed for the shader. */
const packRectangle = ({u, v}: WallRectangle) => new Vector4((u[0] + u[1]) / 2, (v[0] + v[1]) / 2, (u[1] - u[0]) / 2, (v[1] - v[0]) / 2)
/** Signed distance from a wall point to the outline of a packed rectangle, negative inside. */
const rectangleDistance = (point: Node<'vec2'>, rectangle: Node<'vec4'>) => {
  const q = point.sub(rectangle.xy).abs().sub(rectangle.zw)
  return q.max(0).length().add(q.x.max(q.y).min(0))
}
/** The boiserie every wall shares, whatever its layout, which it reads from the material. */
function boiserie() {
  const panels = materialList('panels', 'vec4', maxPanels)
  const rails = materialList('rails', 'vec4', maxRails)
  const layout = materialProperty('layout', 'vec3')
  const u = positionLocal.x.toVar('boiserieU')
  const v = positionLocal.y.toVar('boiserieV')
  const point = vec2(u, v)
  const footprint = max(u.fwidth(), v.fwidth()).toVar('boiserieFootprint')
  const front = normalGeometry.z.greaterThan(0.5)
  const plaster = paintedPlaster({
    footprint,
    seed: layout.z,
    u,
    v,
  })
  // Distance to the nearest panel outline, where the molding is a band around it, and the signed distance into the nearest panel and rail.
  const fields = Fn(() => {
    const outline = float(1e3).toVar()
    const panelField = float(1e3).toVar()
    const railField = float(1e3).toVar()
    Loop(panels.count, ({i}) => {
      const distance = rectangleDistance(point, panels.element(i))
      outline.assign(outline.min(distance.abs()))
      panelField.assign(panelField.min(distance))
    })
    Loop(rails.count, ({i}) => {
      railField.assign(railField.min(rectangleDistance(point, rails.element(i))))
    })
    return vec3(outline, panelField, railField)
  })().toVar('boiserieFields')
  const outlineDistance = fields.x
  const panelField = fields.y
  // A slim gilt fillet runs around the inside of each panel, a hand’s width in from its molding.
  const fillet = line(panelField.add(innerFilletInset), innerFilletHalfWidth).toVar('boiserieFillet')
  const molding = line(outlineDistance, moldingHalfWidth).toVar('boiserieMolding')
  // A rounded ovolo, with a fine quirk cut along its crown.
  const across = outlineDistance.div(moldingHalfWidth).clamp(0, 1)
  const quirk = line(outlineDistance.sub(moldingHalfWidth * 0.35), 0.0015)
  const moldingHeight = across.smoothstep(0, 1).oneMinus().mul(moldingDepth).sub(quirk.mul(moldingDepth * 0.25)).add(fillet.mul(0.002))
  // Baked light on the profile: the upper slopes and the crown catch the lamps, the hollows toward the wall fall into shade.
  const towardRoom = across.oneMinus()
  const profileShade = towardRoom.smoothstep(0, 0.6).mul(0.5).add(0.5).add(quirk.mul(-0.25))
  // The plaster beside a molding lies in its soft shadow.
  const shadow = outlineDistance.smoothstep(moldingHalfWidth, moldingHalfWidth + 0.035).oneMinus().mul(molding.oneMinus())
  // The chair rail: a gilt bullnose, lit from above like the moldings, over a dado painted a shade deeper.
  const railBottom = layout.x
  const railDistance = fields.z
  const rail = inside(railDistance)
  // 0 at the rail’s foot, 1 at its top edge.
  const railAcross = v.sub(railBottom).div(layout.y).clamp(0, 1)
  const railShade = railAcross.smoothstep(0.1, 0.75).mul(0.55).add(0.45).sub(line(railAcross.sub(0.3), 0.04).mul(0.2))
  // Without rails, there is no dado.
  const dado = inside(v.sub(railBottom)).mul(rail.oneMinus()).mul(rails.count.greaterThan(0).select(float(1), float(0)))
  const railHeight = railDistance.negate().smoothstep(0, 0.014).mul(railDepth)
  // The rail casts a soft shadow on the dado below it.
  const railShadow = railBottom.sub(v).smoothstep(0, 0.04).oneMinus().mul(dado)
  const relief = visibleDetail(footprint, 0.02)
  const isFront = front.select(float(1), float(0))
  const giltShare = molding.max(rail).max(fillet).mul(isFront).toVar('boiserieGilt')
  const paint = mix(color(palette.paint), color(palette.paintDeep), dado.mul(isFront).mul(0.55)).mul(plaster.shade)
  const occlusion = shadow.mul(0.16).max(railShadow.mul(0.3)).mul(isFront).oneMinus()
  const giltShade = mix(mix(float(1), profileShade, molding), railShade, rail)
  const albedo = mix(paint.mul(occlusion), gilt({
    palette,
    u,
    v,
  }).mul(mix(float(1), giltShade, relief)), giltShare)
  // Faces that look along the wall or up and down are the reveals of its doorways: they continue the marble of the surrounds.
  // Blended by a 0/1 factor rather than picked with `select`, whose branches cannot share shader variables.
  const reveal = abs(normalGeometry.z).step(0.5).oneMinus()
  const revealStone = marble({
    footprint: max(footprint, positionLocal.z.fwidth()),
    name: 'revealMarble',
    seed: 17,
    style: calacatta,
    u: select(abs(normalGeometry.x).greaterThan(0.5), positionLocal.z, u),
    v: select(abs(normalGeometry.y).greaterThan(0.5), positionLocal.z, v),
  }).color
  const height = front.select(moldingHeight.mul(molding).max(railHeight).mul(relief), float(0)).add(plaster.height)
  return {
    color: mix(albedo, revealStone, reveal),
    metalness: giltShare.mul(0.55),
    normal: heightNormal(height),
    roughness: mix(mix(float(0.8), float(0.28), giltShare), float(0.22), reveal),
  }
}
let shared: ReturnType<typeof boiserie> | undefined

/**
 * Painted plaster with gilt boiserie: picture-frame moldings and a painted chair rail, drawn in the shader instead of modeled.
 *
 * Meant for one wall’s surface mesh, whose local coordinates have x along the wall from its center, y up from its floor and +z facing into the room; panels and rails are given in those coordinates. Only the room-facing side is decorated; the reveals of its openings are lined with marble. The moldings are shaded with a rounded profile and darken the plaster right beside them a little, as their shadow would; far away they fade to their average instead of shimmering. The walls only differ in their layouts, so all of them share one shader.
 */
export default class BoiserieWallMaterial extends MeshStandardNodeMaterial {
  /** the bottom and the height of the chair rail and the seed of the plaster */
  readonly layout: Vector3
  /** the center and half-size of every panel and rail */
  readonly panels: ReadonlyArray<Vector4>
  readonly rails: ReadonlyArray<Vector4>

  constructor({panels, rails = [], seed = 0}: BoiserieWallOptions) {
    super({
      roughness: 0.8,
      metalness: 0,
      envMapIntensity: 1,
    })
    if (panels.length > maxPanels || rails.length > maxRails) {
      throw new RangeError(`Boiserie walls hold up to ${maxPanels} panels and ${maxRails} rails.`)
    }
    for (const {u, v} of Iterator.concat(panels, rails)) {
      if (!(u[1] > u[0] && v[1] > v[0])) {
        throw new RangeError('Boiserie rectangles need a positive size.')
      }
    }
    const railBottom = rails.length ? Math.min(...rails.map(rail => rail.v[0])) : 0
    const railTop = rails.length ? Math.max(...rails.map(rail => rail.v[1])) : 0
    this.layout = new Vector3(railBottom, Math.max(railTop - railBottom, 1e-3), seed)
    this.panels = panels.map(packRectangle)
    this.rails = rails.map(packRectangle)
    shared ??= boiserie()
    this.colorNode = shared.color
    this.metalnessNode = shared.metalness
    this.normalNode = shared.normal
    this.roughnessNode = shared.roughness
  }
}
