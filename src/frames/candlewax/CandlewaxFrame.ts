import type {Metal} from '../lib/materials/FrameMetalMaterial.ts'
import type {PlanePoint, RestingSurface} from '../lib/ornaments.ts'
import type {BufferGeometry, Node} from 'three/webgpu'

import hsl from 'okhsl'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {attribute, color, float, Fn, hash, mix, mx_noise_float, normalView, positionGeometry, positionLocal, positionViewDirection, select, time, uv, vec2, vec3} from 'three/tsl'
import {LatheGeometry, MeshPhysicalNodeMaterial, Vector2} from 'three/webgpu'
import {oak} from 'wood-materials/timbers.ts'

import {heightNormal, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {frameShapeAttribute, joinFrame, ornament, ornamentMember, sweepProfile, unburied} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {footprintOf} from '../lib/materials/carving.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import FrameMetalMaterial from '../lib/materials/FrameMetalMaterial.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import FrameWoodMaterial from '../lib/materials/FrameWoodMaterial.ts'
import {block, relief, tube} from '../lib/ornaments.ts'

type Float = Node<'float'>

const imageDepth = -0.054
const wood = 0
const brass = 1
const wax = 2
const flame = 3
/** a bead at the sight edge, a cove rising to a broad round and a cove falling to the wall, in dark oak */
const profile = FrameProfile.from([-0.004, imageDepth], wood)
  .line(-0.004, -0.046)
  .arc(0.008, -0.046, 0.45, {steps: 8})
  .line(0.011, -0.05)
  .arc(0.05, -0.036, -0.25, {steps: 10})
  .line(0.053, -0.035)
  .arc(0.092, -0.035, 0.24, {steps: 12})
  .line(0.095, -0.04)
  .arc(0.116, -0.062, -0.2, {steps: 8})
  .line(0.116, frameBack)
  .line(-0.004, frameBack)
/** the sconce on every corner’s vertical member: its back plate, the shelf projecting from it toward the viewer and how far in front of the frame’s middle the candles’ axes stand */
const sconce = {
  plate: [0.074, 0.034],
  shelf: [0.084, 0.0035, 0.042],
  axis: -0.004,
}
/** the candles on every sconce, out past the opening, their radius and their height, the top corners’ taller than the bottom ones’ */
const candles = [{
  reach: 0.037,
  radius: 0.0148,
  height: [0.098, 0.052],
}, {
  reach: 0.08,
  radius: 0.0128,
  height: [0.068, 0.038],
}] as const
/** the flames: how tall, how wide, and the wick they burn on */
const fire = {
  height: 0.031,
  radius: 0.0055,
  wick: 0.0065,
}
/** where the shelves stand along the vertical members: the top ones below the top corners, the bottom ones below the bottom corners, and how long the drips under them hang at most, which the frame’s reach cuts short under the bottom ones */
const shelfAt = [-0.03, -0.095] as const
const dripLength = [0.028, 0.012] as const
/** old brass, its lacquer gone, dark with soot */
const sootyBrass: Metal = {
  bright: hsl.integer(80, 48, 62),
  dull: hsl.integer(70, 40, 28),
  roughness: 0.35,
  patina: {
    amount: 0.55,
    color: hsl.integer(60, 20, 10),
  },
}
/** deterministic fractions from 0 to 1 */
const scatter = (index: number, stream: number) => {
  const value = Math.sin(index * 127.1 + stream * 311.7) * 43_758.5453
  return value - Math.floor(value)
}
/** A shape turned round y, standing up from its foot at the origin: the outline as radius and height. */
function upright(outline: ReadonlyArray<readonly [number, number]>, segments: number, kind: number) {
  return ornament(new LatheGeometry(outline.map(([radius, height]) => new Vector2(radius, height)), segments), {
    kind,
    ownUv: true,
  })
}
/** Moves a part into place and tells every one of its points where the wick it belongs to ends, in the `frameShape` of an ornament, whose y and w are free. */
function seat(part: BufferGeometry, x: number, y: number, z: number, wick?: PlanePoint) {
  const copy = part.clone()
  copy.translate(x, y, z)
  if (wick) {
    const shape = copy.getAttribute(frameShapeAttribute)
    for (let index = 0; index < shape.count; index++) {
      shape.setY(index, wick[0])
      shape.setW(index, wick[1])
    }
  }
  return copy
}
function merge(parts: ReadonlyArray<BufferGeometry>) {
  const merged = mergeGeometries([...parts])
  for (const part of parts) {
    part.dispose()
  }
  return merged
}
/** The kinds of the ornaments: the candles, the wax pooled and hanging, the flames and the wicks. */
const kinds = {
  candle: 1,
  wax: 2,
  flame: 3,
  wick: 4,
  sconce: 5,
} as const
/** The flames flickering, a vertex stage: each flame stretches and shrinks and its tip sways at a pace of its own, round the end of its wick. */
function flickering() {
  return Fn(() => {
    const shape = attribute<'vec4'>(frameShapeAttribute, 'vec4')
    const wick = vec2(shape.y, shape.w)
    const seed = hash(wick.x.mul(97.3).add(wick.y.mul(41.7)).abs().mul(1000).floor())
    const local = positionLocal.xy.sub(wick)
    const up = local.y.div(fire.height).clamp(0, 1.2)
    const stretch = mx_noise_float(vec3(time.mul(6.5), seed.mul(40), 0.5)).mul(0.16).add(1)
    const sway = mx_noise_float(vec3(time.mul(2.7), seed.mul(40), 3.5)).mul(0.0024).add(mx_noise_float(vec3(time.mul(11), seed.mul(40), 7.5)).mul(0.0006))
    const isFlame = shape.x.sub(ornamentMember).round().equal(kinds.flame)
    const moved = vec3(wick.x.add(local.x).add(sway.mul(up.mul(up))), wick.y.add(local.y.mul(stretch)), positionLocal.z.add(sway.mul(0.5).mul(up.mul(up))))
    return select(isFlame, moved, positionLocal)
  })()
}
/** How brightly a flame burns now, by the end of its wick, flickering like the flame itself. */
function brightness(wick: Node<'vec2'>): Float {
  const seed = hash(wick.x.mul(97.3).add(wick.y.mul(41.7)).abs().mul(1000).floor())
  return mx_noise_float(vec3(time.mul(6.5), seed.mul(40), 0.5)).mul(0.25).add(0.9)
}
/** A rectangle `width` × `height` round the origin, its corners rounded off by `radius`, counterclockwise. */
function roundedRectangle(width: number, height: number, radius: number): Array<PlanePoint> {
  const [x, y] = [width / 2 - radius, height / 2 - radius]
  return [[x, y, 0], [-x, y, Math.PI / 2], [-x, -y, Math.PI], [x, -y, Math.PI * 1.5]].flatMap(([cx, cy, from]) => Array.from({length: 4}, (_, step): PlanePoint => {
    const angle = from + step / 3 * Math.PI / 2
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]
  }))
}
/** A frame of dark oak carrying a brass sconce on every corner, two candles burning on each, their wax run down over the brass and the wood. */
export default class CandlewaxFrame extends PortraitFrame {
  override readonly description = 'Low light and long nights: a moulding of dark oak, sooty and waxed, a sconce of old brass screwed to every corner with two tallow candles burning on its shelf, the top ones tall and the bottom ones burned down, their flames flickering each to its own draft and lighting the wax round their tops from within. Wax has run down the candles, pooled round their feet, hardened into drips hanging from the shelves and run down the oak below them.'
  override readonly front = sconce.axis + sconce.shelf[2] / 2 + 0.002
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(55, 30, 18)
  override readonly title = 'Candlewax'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const halfWidth = width / 2
    const halfHeight = height / 2
    const detail = frameDetail(budget)
    const segments = 12 * detail
    const surfaceAt: RestingSurface = (x, y) => profile.heightAt(Math.max(Math.abs(x) - halfWidth, Math.abs(y) - halfHeight))
    const metal: Array<BufferGeometry> = []
    const tallow: Array<BufferGeometry> = []
    const fires: Array<BufferGeometry> = []
    const runs: Array<BufferGeometry> = []
    const flameShape = upright(Array.from({length: 7}, (_, index) => {
      const t = index / 6
      // a teardrop, widest a third of the way up
      return [index === 0 || index === 6 ? 0 : fire.radius * Math.sin(Math.PI * t ** 0.8) * (1 - 0.25 * t), t * fire.height] as const
    }), 10 * detail, kinds.flame)
    const wickShape = upright([[0.0008, 0], [0.0008, fire.wick], [0, fire.wick + 0.0004]], 6, kinds.wick)
    for (const [index, [sx, sy]] of ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).entries()) {
      const top = sy > 0
      const shelfY = sy * halfHeight + shelfAt[top ? 0 : 1]
      const plateX = sx * (halfWidth + (candles[0].reach + candles[1].reach) / 2)
      const plateZ = surfaceAt(plateX, shelfY)
      // The back plate screwed to the oak, the shelf projecting from it toward the viewer.
      const backPlate = relief(roundedRectangle(sconce.plate[0], sconce.plate[1], 0.006), 0.0025, {
        bevel: 0.001,
        kind: kinds.sconce,
      })
      metal.push(seat(backPlate, plateX, shelfY + sconce.plate[1] / 2 - 0.004, profile.front - 0.004))
      backPlate.dispose()
      const [shelfWidth, shelfThickness, shelfDepth] = sconce.shelf
      const shelf = block(shelfWidth, shelfThickness, shelfDepth, {kind: kinds.sconce})
      metal.push(seat(shelf, plateX, shelfY - shelfThickness / 2, Math.min(plateZ, profile.front - 0.004)))
      shelf.dispose()
      for (const [which, {height: heights, radius, reach}] of candles.entries()) {
        const candleHeight = heights[top ? 0 : 1] * (0.92 + scatter(index * 2 + which, 1) * 0.16)
        const x = sx * (halfWidth + reach)
        // The wick stands up out of the crater, the flame burning from its tip.
        const wickFoot = shelfY + candleHeight - 0.005
        const wick = [x, wickFoot + fire.wick + 0.0004] as const
        // The candle, its top melted into a crater round the wick.
        const candle = upright([[radius, 0], [radius, candleHeight - 0.0035], [radius * 0.97, candleHeight - 0.0006], [radius * 0.82, candleHeight - 0.0012], [radius * 0.5, candleHeight - 0.0042], [0, candleHeight - 0.005]], segments, kinds.candle)
        tallow.push(seat(candle, x, shelfY, sconce.axis, wick))
        candle.dispose()
        // Wax pooled round its foot on the shelf.
        const pool = upright([[radius + 0.0065, 0], [radius + 0.005, 0.0012], [radius + 0.0015, 0.0026], [radius * 0.9, 0.003]], segments, kinds.wax)
        tallow.push(seat(pool, x, shelfY, sconce.axis))
        pool.dispose()
        fires.push(seat(wickShape, x, wickFoot, sconce.axis, wick), seat(flameShape, ...wick, sconce.axis, wick))
        // Drips hanging under the shelf’s front edge, where the pool ran over it, turned from their tips up.
        for (let drop = 0; drop < 2; drop++) {
          const length = dripLength[top ? 0 : 1] * (0.3 + scatter(index * 4 + which * 2 + drop, 3) * 0.7)
          const hanging = upright([[0, -length], [0.0016, -length * 0.95], [0.0014, -length * 0.85], [0.0022, -length * 0.4], [0.0028, 0]], 6 * detail, kinds.wax)
          tallow.push(seat(hanging, x + (drop - 0.5) * radius * 1.3, shelfY - shelfThickness + 0.0004, sconce.axis + sconce.shelf[2] / 2 - 0.004 - drop * 0.008))
          hanging.dispose()
        }
      }
      // Wax run down the oak from the top sconces’ back plates, each run ending in a bead; under the bottom ones the frame ends.
      for (let run = 0; run < (top ? 5 : 0); run++) {
        const x = plateX + (run - 2) * 0.014 + (scatter(index * 5 + run, 5) - 0.5) * 0.006
        const length = 0.025 + scatter(index * 5 + run, 6) * 0.06
        const path = Array.from({length: 8}, (_, step): PlanePoint => [x + Math.sin(step * 1.3 + run) * 0.0012, shelfY - step / 7 * length])
        runs.push(tube(path, t => 0.0022 * (0.75 + 0.25 * Math.sin(t * 9 + run)) * (t > 0.85 ? 1 + (t - 0.85) * 4 : 1) * Math.min(1, Math.sqrt((1 - t) / 0.03)), surfaceAt, {
          sides: 4 * detail,
          flatten: 0.6,
          kind: kinds.wax,
        }))
      }
    }
    flameShape.dispose()
    wickShape.dispose()
    const moulding = sweepProfile(profile, halfWidth, halfHeight)
    // The flames move, so nothing of them is left out.
    return joinFrame([
      ...moulding,
      [brass, unburied(merge(metal), moulding.values())],
      [wax, unburied(merge([...tallow, ...runs]), moulding.values())],
      [flame, merge(fires)],
    ])
  }

  protected override createMaterials() {
    return [
      new FrameWoodMaterial({
        timber: oak,
        stain: hsl.integer(50, 40, 34),
        gloss: 0.3,
        glossRoughness: 0.25,
        roughness: 0.45,
        grime: 0.85,
      }),
      new FrameMetalMaterial({metal: sootyBrass}),
      new WaxMaterial,
      new FlameMaterial,
    ]
  }
}

/** Candle wax: ivory tallow, a little translucent, lit warm from within near the flame it feeds, runnels and drips standing on the candles’ sides. */
class WaxMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 0.42,
      envMap: frameStudio,
      envMapIntensity: 0.5,
      sheen: 0.5,
      sheenRoughness: 0.5,
      sheenColor: hsl.integer(80, 30, 90),
    })
    const shape = attribute<'vec4'>(frameShapeAttribute, 'vec4')
    const isCandle = shape.x.sub(ornamentMember).round().equal(kinds.candle)
    const wick = vec2(shape.y, shape.w)
    const p = positionGeometry
    const footprint = footprintOf(frameSurface())
    // Runnels of wax down the candles, round their sides.
    const around = uv().x
    const runnels = mx_noise_float(vec3(around.mul(9), p.y.mul(30), 2.2)).mul(0.5).add(0.5).smoothstep(0.55, 0.8).mul(visibleDetail(footprint, 0.002))
    const lumps = mx_noise_float(p.mul(400)).mul(0.5).add(0.5)
    // The flame lights the wax round its top from within.
    const nearFlame = select(isCandle, p.xy.sub(wick).length().div(-0.014).exp(), float(0))
    const glow = nearFlame.mul(brightness(wick))
    this.colorNode = mix(color(hsl.integer(88, 34, 86)), color(hsl.integer(82, 40, 76)), lumps.mul(0.35).add(runnels.mul(0.4)))
    this.emissiveNode = color(hsl.integer(60, 100, 62)).mul(glow.mul(0.9))
    this.normalNode = heightNormal(runnels.mul(0.0004).add(lumps.mul(0.00004)))
  }
}
/** The flames: a blue root, a white-hot core and a yellow body fading orange to its tip, its edge soft; the wicks black, their tips glowing. */
class FlameMaterial extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      roughness: 1,
      alphaTest: 0.5,
    })
    this.alphaToCoverage = true
    this.positionNode = flickering()
    const shape = attribute<'vec4'>(frameShapeAttribute, 'vec4')
    const isWick = shape.x.sub(ornamentMember).round().equal(kinds.wick)
    const wick = vec2(shape.y, shape.w)
    const up = positionGeometry.y.sub(wick.y).div(fire.height).clamp(0, 1)
    const facing = normalView.dot(positionViewDirection).abs().clamp(0, 1)
    const body = mix(mix(color(hsl.integer(255, 90, 45)), color(hsl.integer(90, 90, 96)), up.smoothstep(0.02, 0.18)), color(hsl.integer(55, 100, 62)), up.smoothstep(0.45, 0.95))
    const glow = body.mul(facing.pow(1.5).mul(1.4).add(0.3)).mul(brightness(wick)).mul(up.smoothstep(0, 0.12).mul(0.85).add(0.15)).mul(7)
    const ember = positionGeometry.y.sub(wick.y).smoothstep(-0.0015, 0).mul(isWick.select(float(1), float(0)))
    this.colorNode = select(isWick, color(hsl.integer(40, 10, 4)), color(0x00_00_00))
    this.emissiveNode = select(isWick, color(hsl.integer(45, 100, 55)).mul(ember.mul(4)), glow)
    this.opacityNode = select(isWick, float(1), facing.smoothstep(0.05, 0.45).mul(up.smoothstep(1, 0.85).mul(0.5).add(0.5)))
  }
}
