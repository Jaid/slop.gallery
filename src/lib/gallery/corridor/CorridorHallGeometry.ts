import type {GrainMapping} from '../woodGrain.ts'
import type {BufferGeometry} from 'three/webgpu'

import {BoxGeometry, Color, CubicBezierCurve, CylinderGeometry, Float32BufferAttribute, Matrix4, Vector2, Vector3} from 'three/webgpu'

import {mergeParts} from '../../geometry.ts'
import corridor, {corridorHall, corridorHallRadius, corridorPassage} from '../corridor.ts'
import {cutTimber, timberBoarding, timberProfile} from '../passages/TimberGeometry.ts'
import {withWoodGrain} from '../woodGrain.ts'
import {seatDepth, terminalDepth} from './hallFraming.ts'
import milledTimber from './milledTimber.ts'

const {height} = corridorPassage
const radius = corridorHallRadius
const postX = radius - 0.065
const shaftFace = radius - 0.123
const jowlFace = radius - 0.265
const {north, south} = corridorHall
// x and y measured from the axis and floor; z is the gallery’s z so joints, lights and inlays use the same stations.
const place = new Matrix4
place.makeTranslation(corridor.center[0], corridor.floorY, 0)
const alongX: GrainMapping = (x, y, z) => [x, z + y * 0.6]
const alongZ: GrainMapping = (x, y, z) => [z, y + x * 0.6]
/** A crook cut in a vertical plane through its two seats. Grain follows arc length, including on the eased arrises, rather than swimming across the bend. */
function crook(x: number, heel: number, toeX: number, toeZ: number, breadth: number, seed: number) {
  const dx = toeX - x
  const dz = toeZ - heel
  const run = Math.hypot(dx, dz)
  const curve = new CubicBezierCurve(new Vector2(0, 1.82), new Vector2(run * 0.045, 2.36), new Vector2(run * 0.49, height - 0.39), new Vector2(run, height - 0.13))
  const sections = curve.getPoints(18).map((point, i, points) => {
    const t = i / (points.length - 1)
    const tangent = curve.getTangent(t)
    return {
      center: new Vector3(point.x, point.y, 0),
      normal: new Vector2(-tangent.y, tangent.x),
      halfDepth: 0.115 - 0.038 * t,
      halfBreadth: breadth / 2,
      bevel: 0.013,
    }
  })
  return milledTimber(sections, seed).rotateY(-Math.atan2(dz, dx)).translate(x, 0, heel)
}
/** A jowled post: the head flares to receive two heels while the foot and shoulders stop the broad chamfer of the shaft. End posts flare toward the hall, clear of the elbows. */
function post(side: number, z: number, depth: number, jowlShift: number, seed: number) {
  const jowl = jowlShift ? depth / 2 + Math.abs(jowlShift) - 0.004 : 0.25
  const section = (y: number, inner: number, breadth: number, bevel: number, shift = 0) => ({
    center: new Vector3(side * (radius + inner) / 2, y, z + shift),
    normal: new Vector2(-1, 0),
    halfDepth: (radius - inner) / 2,
    halfBreadth: breadth,
    bevel,
  })
  return milledTimber([
    section(0, shaftFace, depth / 2, 0.009),
    section(0.26, shaftFace, depth / 2, 0.009),
    section(0.35, shaftFace, depth / 2, 0.036),
    section(1.51, shaftFace, depth / 2, 0.036),
    section(1.6, shaftFace, depth / 2, 0.009),
    section(1.8, jowlFace, jowl, 0.024, jowlShift),
    section(1.95, jowlFace, jowl, 0.024, jowlShift),
    section(1.97, jowlFace + 0.015, jowl - 0.014, 0.024, jowlShift),
  ], seed)
}
/** The shaft’s continuous faceted boarding, just in front of the structural walls and cut around the scribed Lodge reveal. */
function boarding() {
  const inner = timberProfile(radius, height, 0)
  const outer = timberProfile(radius, height, -0.18)
  const parts = timberBoarding(inner, outer, north, south, place, true, true)
  return cutTimber(mergeParts(parts), corridorPassage.cutouts)
}

/** The long hall only. Each bay has four bent timbers: two spring from each wall to a single keyed joint under the ridge. */
export default class CorridorHallGeometry {
  readonly ribs: BufferGeometry
  readonly shell = boarding()

  constructor() {
    const parts: Array<BufferGeometry> = []
    const {posts, bays} = corridorHall
    const seed = () => parts.length * 0.618034 % 1
    // Different cuts of the same oiled wood. Vertex tints keep the whole frame, pegs and all, one draw.
    const honey = new Color(1, 0.91, 0.78)
    const smoked = new Color(0.37, 0.28, 0.22)
    const chestnut = new Color(0.69, 0.49, 0.35)
    const endGrain = new Color(0.47, 0.34, 0.25)
    const add = (part: BufferGeometry, tint: Color) => {
      const colors = new Float32Array(part.getAttribute('position').count * 3)
      for (let i = 0; i < colors.length; i += 3) {
        tint.toArray(colors, i)
      }
      part.setAttribute('color', new Float32BufferAttribute(colors, 3))
      part.deleteAttribute('uv')
      parts.push(part)
    }
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, grain: GrainMapping, tint: Color) => add(withWoodGrain(new BoxGeometry(w, h, d), grain, seed()).translate(x, y, z), tint)
    const key = (z: number, terminal: boolean) => {
      const base = height - seatDepth
      // A clipped lozenge in plan accepts the four tenons. At the ends the lozenge is cut short of the elbows.
      const hub = new CylinderGeometry(0.25, 0.19, seatDepth, 8)
      hub.scale(1, 1, terminal ? (terminalDepth - 0.012) / 0.5 : 1.35)
      add(withWoodGrain(hub, alongX, seed()).translate(0, base + seatDepth / 2, z), chestnut)
    }
    for (const [i, z] of posts.entries()) {
      const terminal = i === 0 || i === posts.length - 1
      const depth = terminal ? terminalDepth : 0.32
      const jowlShift = terminal ? (i === 0 ? 0.062 : -0.062) : 0
      for (const side of [-1, 1]) {
        const x = side * postX
        add(post(side, z, depth, jowlShift, seed()), chestnut)
        // Drawbore pins under the two heels.
        for (const offset of [-0.082, 0.082]) {
          const pin = new CylinderGeometry(0.021, 0.022, 0.01, 10)
          pin.rotateZ(Math.PI / 2)
          add(withWoodGrain(pin, alongX, seed()).translate(side * jowlFace, 1.87, z + jowlShift + offset), endGrain)
        }
        if (terminal) {
          add(crook(x, z, side * 0.13, z, depth * 0.84, seed()), honey)
        }
      }
      if (terminal) {
        key(z, true)
      }
    }
    for (const {north: a, south: b, ridgeZ: center, window} of bays) {
      const length = b - a
      box(0, height - 0.068, center, 0.23, 0.136, length, alongZ, smoked)
      key(center, false)
      for (const side of [-1, 1]) {
        for (const end of [-1, 1]) {
          // Separated heels land within the jowl, separated toes within the key: no two crooks occupy the same plane.
          add(crook(side * postX, center + end * (length / 2 - 0.088), side * 0.13, center + end * 0.075, 0.15, seed()), honey)
        }
        // Leave the entire window field, down to its sill, free of projecting rails.
        if (side > 0 && window) {
          continue
        }
        // Sleepers and a two-piece chair rail stop at each post, just inside its mortise.
        const sillX = side * (radius - 0.02)
        const clear = length - terminalDepth + 0.02
        box(sillX, 0.11, center, 0.105, 0.22, clear, alongZ, smoked)
        box(sillX, 0.97, center, 0.075, 0.105, clear, alongZ, chestnut)
        box(sillX, 1.036, center, 0.096, 0.027, clear, alongZ, honey)
      }
    }
    this.ribs = mergeParts(parts).applyMatrix4(place)
  }

  dispose() {
    this.ribs.dispose()
    this.shell.dispose()
  }
}
