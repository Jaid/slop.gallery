import type {PlanePoint} from '../lib/ornaments.ts'
import type {RingPoint} from '../lib/ringSweep.ts'

import hsl from 'okhsl'
import {array, color, float, mix, mx_noise_float, mx_worley_noise_float, normalLocal, vec2} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {footprintOf} from '../lib/materials/carving.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {ringPhase} from '../lib/materials/knitting.ts'
import {smoothPath} from '../lib/ornaments.ts'
import {ringSweep} from '../lib/ringSweep.ts'
import scatter from '../lib/scatter.ts'
import CookieMaterial from './CookieMaterial.ts'
import {assorted, bits, fitted, laidOut, piled, strewn, wayRound} from './cookies.ts'
import {designs, icings} from './designs.ts'

const imageDepth = -0.06
const reach = 0.1495
const round = 0.036
const cookies = Object.values(designs)
const back = FrameProfile.from([-0.004, imageDepth])
  .line(-0.004, imageDepth + 0.004)
  .line(0.05, imageDepth + 0.004)
  .line(0.05, frameBack)
  .line(-0.004, frameBack)
/** The plate from the picture outward: a thrown lip, the well the cookies lie in, the rim and the way down behind it. */
const lip: ReadonlyArray<PlanePoint> = [[-0.0035, -0.0565], [0.0005, -0.0495], [0.006, -0.0475], [0.0125, -0.0505], [0.024, -0.0545]]
const rim: ReadonlyArray<PlanePoint> = [[0.108, -0.0545], [0.1255, -0.0485], [0.138, -0.0375], [0.1455, -0.0335], [0.149, -0.0375], [0.1415, -0.0555], [0.131, -0.0775], [0.126, frameBack + 0.001]]
/** How high the plate stands under a cookie, `r` meters out past the picture. */
function glazed(r: number) {
  const line = [...lip, ...rim.slice(0, 4)]
  const next = line.findIndex(([at]) => at > r)
  if (next < 1) {
    return line.at(next === -1 ? -1 : 0)![1]
  }
  const [[ar, az], [br, bz]] = [line[next - 1], line[next]]
  return az + (bz - az) * (r - ar) / (br - ar)
}

/** The good plate, which only comes out once a year. */
export default class CookiePlateFrame extends PortraitFrame {
  override readonly description = 'Cookies on the good plate, a heavy one of white stoneware with a rim that has gone brown where the glaze ran thin. They were iced by somebody with a lot of patience, who still ran out of it in places. There are snowmen with crooked carrots, a stocking with a sugared cuff, and stars that got every sprinkle left in the jar.'
  override readonly front = -0.011
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = reach
  override readonly tint = hsl.integer(88, 16, 90)
  override readonly title = 'The good plate'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    const detail = frameDetail(budget, 3)
    const line = [...smoothPath(lip, detail), ...smoothPath(rim, detail)]
    // Its own coordinate: how far out on its face, and on down its back from there.
    const crest = line.findIndex(([r]) => r >= rim[3][0])
    const runs = line.map(([r], i) => (i <= crest ? r : line.slice(crest + 1, i + 1).reduce((sum, [px, pz], k) => sum + Math.hypot(px - line[crest + k][0], pz - line[crest + k][1]), line[crest][0])))
    const plate = ringSweep(x, y, ({share, turned}): Array<RingPoint> => {
      // Thrown by hand: its rim is never quite level.
      const uneven = 0.0011 * Math.sin(share * Math.PI * 6 + 1) + 0.0006 * Math.sin(share * Math.PI * 22 + turned)
      return line.map(([r, z], i) => [r, z + (r < 0.1 ? 0 : uneven * Math.min(1, Math.max(0, (z + 0.0545) / 0.018))), 0, runs[i]])
    }, {
      corner: 7 * detail,
      crease: 1.4,
      most: 5 * detail,
      piece: 0.2 / detail,
      round,
    })
    const around = 4 * (x + y) + 0.4
    const count = Math.max(6, Math.min(44, Math.round(around / 0.0985)))
    const pitch = around / count
    const size = Math.min(0.15, 0.139 * Math.max(1, pitch / 0.0985) ** 0.4)
    const places = wayRound(x, y, 0.073, 0.05, count, 0.35)
    const order = assorted(cookies, places.map(({position}) => position), 9)
    const spots = places.map(({out: [ox, oy], position: [px, py]}, seed) => {
      const [aside, off] = [(scatter(seed, 1) - 0.5) * 0.04, (scatter(seed, 2) - 0.5) * 0.03]
      return fitted(cookies, {
        angle: (scatter(seed, 4) - 0.5) * 1.7,
        design: order[seed],
        position: [px + ox * off + oy * aside, py + oy * off - ox * aside, 0],
        seed,
        size: size * (0.95 + 0.1 * scatter(seed, 5)),
      }, x, y, 0.002, 0.1415)
    })
    const laid = piled(cookies, spots.toSorted((a, b) => scatter(a.seed, 6) - scatter(b.seed, 6)), (px, py) => glazed(Math.max(Math.abs(px) - x, Math.abs(py) - y)) + 0.0004)
    return assembleFrame([
      ...sweepProfile(back, x, y),
      [0, plate],
      [1, laidOut(cookies, laid, detail > 1 ? 0.002 : 0.09)],
      // What missed the cookies.
      [2, bits(0.0056, 0.0021, strewn(x, y, Math.min(56, Math.round(around * 12)), 0.014, 0.128, r => glazed(r) + 0.0008))],
    ])
  }

  protected override createMaterials() {
    return [new Stoneware, new CookieMaterial(cookies.length), new Spilled] satisfies Array<MeshPhysicalNodeMaterial>
  }
}
/** Cream glaze over brown clay, stamped with cobalt by hand like the pots from Bunzlau, thin on every edge. */
class Stoneware extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.5,
      clearcoat: 0.55,
      clearcoatRoughness: 0.2,
      roughness: 0.46,
    })
    const surface = frameSurface()
    const {across: r, position: p} = surface
    const pixel = footprintOf(surface)
    const run = mx_noise_float(p.mul(60)).toVar('plateRun')
    const wobble = mx_noise_float(p.mul(9)).toVar('plateWobble')
    // The glaze ran off the lip and the rim, where the clay burned brown.
    const edge = r.smoothstep(0.1405, 0.1452).max(r.sub(0.006).abs().smoothstep(0.0062, 0.0015).mul(0.75))
    const thin = edge.mul(run.mul(0.35).add(0.92)).smoothstep(0.3, 0.95)
    const specks = mx_worley_noise_float(p.mul(120)).smoothstep(0.12, 0.05).mul(visibleDetail(pixel, 0.0022)).mul(run.smoothstep(-0.05, 0.3))
    // A row of stamped dots between two brushed lines, none quite like the next.
    const period = 0.0148
    const beat = ringPhase(surface, round + 0.1325, period)
    const own = mx_noise_float(beat.floor().mul(7.31))
    const spot = vec2(beat.fract().sub(0.5).mul(period).add(own.mul(0.0011)), r.sub(0.1322).add(own.mul(0.0009)))
    const dot = insideBy(spot.length().sub(own.mul(0.0006).add(0.0041)), pixel)
    const stroke = (at: number, half: number) => insideBy(r.sub(at).add(wobble.mul(0.0008)).abs().sub(run.mul(0.0004).add(half)), pixel)
    const pale = insideBy(spot.length().sub(0.0013), pixel)
    const cobalt = dot.mul(pale.oneMinus()).max(stroke(0.1254, 0.0009)).max(stroke(0.1386, 0.0007)).mul(run.mul(0.25).add(0.82))
    const glaze = mix(color(hsl.integer(88, 24, 91)), color(hsl.integer(80, 34, 82)), wobble.mul(0.5).add(0.5))
    const clay = mix(color(hsl.integer(50, 56, 34)), color(hsl.integer(60, 54, 50)), run.mul(0.5).add(0.5))
    const painted = mix(glaze, mix(color(hsl.integer(266, 74, 26)), color(hsl.integer(262, 66, 42)), run.mul(0.5).add(0.5)), cobalt)
    this.colorNode = mix(mix(painted, clay, thin.mul(0.92)), color(hsl.integer(50, 45, 30)), specks.mul(0.6)).mul(normalLocal.z.smoothstep(-0.4, 0.5).mul(0.25).add(0.75))
    this.roughnessNode = mix(float(0.4), float(0.66), thin)
    // Rings from the potter’s fingers.
    const thrown = r.mul(Math.PI * 2 / 0.0085).sin().mul(0.00005).mul(visibleDetail(pixel, 0.004))
    this.normalNode = heightNormal(wobble.mul(0.0013).add(run.mul(0.00012)).add(thrown).sub(thin.mul(0.0002)))
  }
}
/** Sprinkles that rolled off. */
class Spilled extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.6,
      roughness: 0.5,
    })
    const {reach: seed} = frameSurface()
    const colors = array([icings.red, icings.green, icings.white, icings.red, icings.green].map(tone => color(tone).rgb))
    this.colorNode = colors.element(seed.round().mod(5).toInt())
  }
}
