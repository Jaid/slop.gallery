import type {StonePart} from './ashlar.ts'
import type {Node} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, hash, mix, mx_noise_float, positionWorld, texture, vec2} from 'three/tsl'

import {graphicsProfile} from '#src/lib/rendering/graphicsMode.ts'

import {size as trowelSize} from '../antechamber/trowel.ts'
import {insideBy, visibleDetail} from '../filters.ts'
import pixelField from '../pixelFields/index.ts'
import {bandBy} from '../walls/localWallPlane.ts'
import {wallPlane} from '../walls/wallPlane.ts'
import LobbyWallMaterial from './base/LobbyWallMaterial.ts'
import grain from './grain.ts'
import {size as gravelSize, lifts, reach} from './gravel.ts'

type Float = Node<'float'>

/** how high a lift of earth is once it is tamped, in meters, on average */
const lift = 0.132
/** how far the gravel reaches before it repeats, in meters */
const gravelExtent = lifts * lift
/** The earths, by the height their middle lies at, in meters. */
const earths = [
  [0.05, hsl.integer(58, 15, 38)],
  [0.62, hsl.integer(43, 26, 43)],
  [1.15, hsl.integer(37, 41, 49)],
  [1.8, hsl.integer(43, 44, 55)],
  [2.5, hsl.integer(57, 43, 57)],
  [3.3, hsl.integer(73, 37, 70)],
  [4.3, hsl.integer(83, 29, 81)],
  [5.6, hsl.integer(88, 16, 84)],
  [8, hsl.integer(70, 24, 76)],
  [10.5, hsl.integer(80, 25, 84)],
  [13, hsl.integer(88, 24, 91)],
] as const

/**
 * No marble at all: the Lobby rammed from earth, lift upon lift, from peat through red clay and ocher to chalk.
 *
 * The strata are a landscape that runs around the whole room, over its corners and on up the north wall, like the horizon of a desert. Each lift is dense on top, where the tamper fell, and gravelly at its foot.
 */
export default class TampedEarthMaterial extends LobbyWallMaterial {
  constructor(part: StonePart) {
    super('Tamped earth')
    if (part === 'trim') {
      this.trim()
    } else {
      this.strata()
    }
  }

  private strata() {
    const plane = wallPlane()
    const {p} = plane
    const span = p.fwidth().max(0.00001).toVar()
    const pixel = span.x.max(span.y).toVar()
    const {dust, grit, sand} = grain(p)
    // Measured along both axes of the room at once, so the strata meet in its corners.
    const along = positionWorld.x.mul(0.83).add(positionWorld.z.mul(0.61)).toVar()
    const dune = mx_noise_float(vec2(along.mul(0.085), p.y.mul(0.1)))
    const level = p.y.add(dune.mul(0.8)).toVar()
    // Every few lifts the load was larger or smaller, here more than there, so neighbors swell and pinch.
    const swell = mx_noise_float(vec2(along.mul(0.31).add(40), level.mul(2.7)))
    const crumble = grit.b.mul(0.012).add(mx_noise_float(vec2(along.mul(3.1), level.mul(4))).mul(0.011))
    const depth = level.add(swell.mul(0.11)).add(crumble).div(lift).toVar()
    const index = depth.floor()
    const height = depth.fract().toVar()
    const near = depth.round()
    const width = span.y.mul(1.2).max(0.0012)
    const roll = (layer: Float, stream: number) => hash(layer.add(500 + stream * 4001))
    const earthOf = (layer: Float) => {
      const at = layer.add(0.5).mul(lift).add(roll(layer, 0).sub(0.5).mul(0.85)).toVar()
      let earth: Node<'vec3'> = color(earths[0][1]).rgb
      for (const [i, [middle, tone]] of earths.entries()) {
        if (i > 0) {
          earth = mix(earth, color(tone), at.smoothstep(earths[i - 1][0], middle))
        }
      }
      // Now and then a cart came from another pit.
      const stray = mix(color(hsl.integer(60, 44, 60)), color(hsl.integer(37, 37, 54)), roll(layer, 2).step(0.5))
      return mix(earth, stray, roll(layer, 3).step(0.16).oneMinus().mul(0.5)).mul(roll(layer, 1).mul(0.24).add(0.88))
    }
    // Two neighboring lifts share the pixels along the seam between them.
    const earth = mix(earthOf(near.sub(1)), earthOf(near), insideBy(near.sub(depth).mul(lift), width)).toVar()
    const foot = height.oneMinus().mul(height.oneMinus()).toVar()
    // Every lift takes its gravel from another stretch of the field, whose rows lie as the lifts do, so each stone is whole.
    const stones = pixelField('gravel', {
      anisotropy: graphicsProfile.surfaceAnisotropy,
      width: gravelSize,
      height: gravelSize,
      blank: [128, 128, 255, 0],
    })
    const scale = vec2(1 / gravelExtent, 1 / lifts)
    const bed = vec2(p.x, depth)
    const pebbles = texture(stones, bed.mul(scale).add(vec2(roll(index, 4), 0))).grad(bed.dFdx().mul(scale), bed.dFdy().mul(scale)).toVar()
    const texel = gravelExtent / gravelSize
    const share = roll(index, 5).mul(roll(index, 5)).mul(0.42).add(0.04)
    const isThere = pebbles.b.step(share).oneMinus()
    const rim = pebbles.a.mul(2).sub(1).mul(reach * texel).negate()
    const stone = insideBy(rim, pixel.max(0.0007)).mul(isThere).mul(visibleDetail(pixel, 0.035)).toVar()
    const socket = rim.smoothstep(0, reach * texel * 0.7).oneMinus().mul(stone.oneMinus()).mul(isThere).mul(visibleDetail(pixel, 0.02))
    const pits = sand.a.add(grit.a.mul(0.7)).smoothstep(-0.5, -0.26).oneMinus().mul(foot.mul(0.85).add(0.15)).mul(visibleDetail(pixel, 0.007))
    const grains = sand.a.add(grit.a.mul(0.5)).smoothstep(0.24, 0.5).mul(foot.mul(0.6).add(0.4)).mul(visibleDetail(pixel, 0.007))
    const tone = pebbles.b.mul(17).fract()
    const pebble = mix(mix(color(hsl.integer(48, 15, 40)), color(hsl.integer(72, 20, 68)), tone), earth, 0.68)
    // Some seams are deep, most are soft and some can only be told by their color, and all of them come and go.
    const trace = mx_noise_float(vec2(along.mul(0.9), near.mul(7.3))).mul(0.9).add(0.55).clamp()
    const seamDepth = roll(near, 6).mul(roll(near, 6)).mul(0.85).add(0.12).mul(trace).toVar()
    const off = depth.sub(near).mul(lift)
    const seam = bandBy(off.sub(0.0016), 0.0032, width.max(0.0022)).mul(seamDepth)
    // The formwork left a ridge between its boards, each of which drew the damp its own way, and a row of holes where its ties ran through.
    const board = p.x.div(2).sub(0.5)
    const beside = board.sub(board.round()).mul(2)
    const ridge = bandBy(beside, 0.005, span.x.max(0.002)).mul(grit.b.mul(1.6).add(0.7).clamp())
    const panel = hash(board.floor().add(700)).sub(0.5).mul(0.1)
    const tie = vec2(p.x.sub(p.x.round()), p.y.sub(0.5).div(1.1).fract().sub(0.5).mul(1.1)).toVar()
    const isTied = float(p.x.round().mod(2).abs().lessThan(0.5))
    const away = tie.length().add(grit.b.mul(0.006)).sub(0.011).toVar()
    const hole = insideBy(away.sub(0.021), pixel.max(0.002)).mul(isTied)
    const lip = away.smoothstep(0.02, 0.036).oneMinus().mul(isTied)
    // Streaks of damp, drawn out along the lifts.
    const damp = mx_noise_float(vec2(along.mul(1.7), depth.mul(1.3)))
    const body = earth.mul(grit.a.mul(0.14).add(dust.mul(1.5)).add(damp.mul(0.13)).add(foot.mul(-0.13).add(1.05)).add(panel).sub(pits.mul(0.38)).sub(socket.mul(0.34)).add(grains.mul(0.24)))
    const face = mix(body, pebble.mul(dust.mul(1.2).add(1)), stone)
    this.colorNode = face.mul(seam.mul(-0.52).sub(ridge.mul(0.16)).sub(lip.mul(0.14)).add(1)).mul(hole.mul(mix(float(-0.78), float(-0.36), tie.y.smoothstep(-0.026, 0.02).oneMinus())).add(1))
    this.roughnessNode = float(0.95).sub(stone.mul(0.3)).sub(height.smoothstep(0.55, 1).mul(0.08)).add(dust.mul(0.2)).clamp(0.5, 1)
    const relief = pebbles.rg.sub(128 / 255).mul(stone).mul(1.1)
    const rough = grit.rg.add(sand.gr.mul(0.9)).mul(foot.mul(0.24).add(0.13)).mul(stone.mul(-0.8).add(1))
    const ledge = off.smoothstep(0, 0.018).oneMinus().mul(off.smoothstep(-0.003, 0.001)).mul(seamDepth).mul(0.55).mul(visibleDetail(span.y, lift * 0.3))
    const dent = tie.div(away.max(0.001)).mul(lip).mul(0.5)
    this.normalNode = plane.normal(relief.add(rough).mul(visibleDetail(pixel, 0.012)).add(vec2(ridge.mul(beside.sign()).mul(-0.1), ledge.negate())).add(dent))
  }

  /** Waxed clay, troweled until it shines. */
  private trim() {
    const plane = wallPlane()
    const {p} = plane
    const pixel = p.fwidth().x.max(p.fwidth().y).max(0.00001).toVar()
    const {dust, grit} = grain(p)
    const strokes = pixelField('trowel', {
      width: trowelSize,
      height: trowelSize,
      blank: [128, 128, 128, 128],
      anisotropy: graphicsProfile.surfaceAnisotropy,
    })
    const pass = texture(strokes, p.mul(0.52).add(grit.ba.mul(0.01))).sub(0.5)
    const wax = mix(color(hsl.integer(40, 30, 31)), color(hsl.integer(46, 34, 45)), pass.r.mul(1.1).add(grit.b.mul(0.35)).add(0.42).clamp())
    this.colorNode = wax.mul(dust.add(1))
    this.roughnessNode = float(0.38).sub(pass.g.mul(0.3)).add(dust.mul(0.6)).clamp(0.22, 0.7)
    this.normalNode = plane.normal(pass.ba.mul(0.15).mul(visibleDetail(pixel, 0.04)).add(grit.rg.mul(0.04).mul(visibleDetail(pixel, 0.014))))
  }
}
