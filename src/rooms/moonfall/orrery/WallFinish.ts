import type {Wall} from '#src/lib/placement/wallGeometry.ts'
import type {Node, NodeFrame} from 'three/webgpu'

import {atan, cameraViewMatrix, color, float, normalView, normalWorldGeometry, positionLocal, positionWorld, select, texture, uniform, varying, vec2, vec3, vec4} from 'three/tsl'
import {MeshStandardNodeMaterial, Vector4} from 'three/webgpu'

import {defaultBaseboardHeight, wallFace, wallOpeningTrim} from '#src/lib/gallery/architectureDimensions.ts'
import lowerGallery from '#src/lib/gallery/lowerGallery.ts'
import moonfallWallLeds, {wallLedHousing} from '#src/lib/gallery/moonfall/fixtures.ts'
import {moonfallTheme as theme} from '#src/lib/gallery/moonfall/palette.ts'
import {stairTurn} from '#src/lib/gallery/staircase.ts'
import {lightIndoors} from '#src/lib/materials/lights/index.ts'
import pixelField from '#src/lib/materials/pixelFields/index.ts'
import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {size} from './tooth.ts'

export type Float = Node<'float'>
export type Point = Node<'vec2'>

/** Unroll a whole side of the stairway into one sheet, from the top flight through its half turn to the foot. The middle of the turn is its origin. */
function layout(wall: Wall) {
  const radius = wall.curveRadius ?? 0
  const stairs = wall.id.startsWith('moonfall-stairs_')
  const outer = radius > 0 || wall.id.endsWith('upper_north') || wall.id.endsWith('lower_south')
  const bend = outer ? stairTurn.outerRadius - wallFace : stairTurn.innerRadius + wallFace
  const offset = stairs && !radius ? -Math.cos(wall.rotation) * (wall.width + Math.PI * bend) / 2 : 0
  const seed = stairs ? (outer ? 17 : 39) : wall.rotation * 3.7
  return new Vector4(radius, offset, seed, stairs ? (outer ? -2 : -1) : wall.holes?.[0]?.width ?? 0)
}
const layouts = new WeakMap<Wall, Vector4>
const lamp = moonfallWallLeds[0].position
function sheetFor({object}: NodeFrame) {
  const wall = object?.userData.wall as Wall | undefined
  return wall && layouts.getOrInsertComputed(wall, layout)
}

/** Common metric coordinates, surface grain and soft contact shading. One instance for all ten walls including the curves. No displacement in front of pictures or placards. */
export default abstract class WallFinish extends MeshStandardNodeMaterial {
  protected readonly contact: Float
  private readonly sheet = uniform(new Vector4).onObjectUpdate(sheetFor)
  protected readonly doorway = this.sheet.w.greaterThan(0)

  protected readonly field: Point
  protected readonly outside = this.sheet.w.equal(-2)
  protected readonly p: Point
  protected readonly pixel: Float
  protected readonly seed = this.sheet.z
  protected readonly stairs = this.sheet.w.lessThan(0)
  private readonly shade: Float
  private readonly tooth = pixelField('tooth', {
    anisotropy: graphicsProfile.surfaceAnisotropy,
    blank: [128, 128, 128, 128],
    height: size,
    width: size,
  })

  constructor(name: string, plateWidth = wallLedHousing.width) {
    super({
      name,
      envMapIntensity: 0.1,
    })
    lightIndoors(this)
    const radius = this.sheet.x
    const sign = select(radius.lessThan(0), float(-1), float(1))
    const angle = atan(positionLocal.x.mul(sign), radius.sub(positionLocal.z).mul(sign).max(0.00001))
    const u = select(radius.equal(0), positionLocal.x, angle.mul(radius.sub(wallFace)))
    this.p = varying(vec2(u.add(this.sheet.y), positionWorld.y.sub(lowerGallery.floorY))).toVar()
    this.field = this.p.add(vec2(this.seed, this.seed.mul(0.39))).toVar()
    const {x, y} = this.p
    const width = this.p.fwidth()
    this.pixel = width.x.max(width.y).max(0.00001).toVar()
    // The four lamps aren’t shadow casters for their own lights. Keep a little contact under their backs, especially without AO in Fast.
    const lampDelta = vec2(x.abs().sub(Math.abs(lamp[2])), y.sub(lamp[1])).abs().sub(vec2(plateWidth, wallLedHousing.height).mul(0.5))
    const casing = x.abs().sub(this.sheet.w.mul(0.5)).max(y.sub(lowerGallery.tunnel.height)).sub(wallOpeningTrim)
    this.contact = select(this.doorway, lampDelta.max(0).length().min(casing), float(1))
    const edge = select(this.stairs, float(1), y.sub(defaultBaseboardHeight).min(float(6.32).sub(y)))
    const d = edge.min(this.contact).max(0)
    this.shade = d.smoothstep(0, 0.075).mul(0.37).add(d.smoothstep(0, 0.24).mul(0.17)).add(0.46).toVar()
  }

  protected finish(albedo: Node<'vec3'>, slope: Point, emission: Node<'vec3'> = vec3(0)) {
    this.colorNode = albedo.mul(this.shade)
    // Just enough bounce to let the eye follow the wall on the unlit side of the bend.
    this.emissiveNode = albedo.mul(color(theme.wallLed)).mul(0.055).add(emission).mul(this.shade)
    const n = normalWorldGeometry
    const gradient = vec3(n.z.mul(slope.x), slope.y, n.x.mul(slope.x).negate())
    this.normalNode = normalView.sub(cameraViewMatrix.mul(vec4(gradient, 0)).xyz).normalize()
  }

  protected sample(at: Point) {
    return texture(this.tooth, at).toVar()
  }
}
