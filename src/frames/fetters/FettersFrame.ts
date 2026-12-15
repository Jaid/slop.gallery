import type {PlanePoint} from '../lib/ornaments.ts'
import type {BufferGeometry} from 'three/webgpu'

import hsl from 'okhsl'
import {color, float, mix, mx_noise_float, normalLocal, time, vec2, vec3} from 'three/tsl'
import {MeshPhysicalNodeMaterial, TorusGeometry} from 'three/webgpu'

import {heightNormal, inside, line} from '#src/lib/materials/filters.ts'
import {ghostBlink, ghostColors} from '#src/lib/materials/ghost.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, ornament, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {frameSurface} from '../lib/materials/frameAttributes.ts'
import FrameMetalMaterial, {blackIron, brass, satinSteel} from '../lib/materials/FrameMetalMaterial.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {dome, fitRepeats, pipe, relief} from '../lib/ornaments.ts'

const iron = 0
const links = 1
const channel = 2
const lock = 3
const pins = 4
const center = 0.064
const face = -0.058
const imageDepth = -0.067
const profile = FrameProfile.from([-0.005, imageDepth], iron)
  .line(-0.005, -0.032)
  .line(0, -0.027)
  .line(0.008, -0.027)
  .arc(0.014, -0.027, 0.48, {material: pins})
  .line(0.02, -0.035, {material: iron})
  .line(0.02, face)
  .line(0.108, face, {material: channel})
  .line(0.108, -0.035, {material: iron})
  .line(0.114, -0.027)
  .arc(0.12, -0.027, 0.48, {material: pins})
  .line(0.13, -0.027, {material: iron})
  .line(0.135, -0.032)
  .line(0.135, -0.051)
  .line(0.128, -0.058)
  .line(0.128, frameBack)
  .line(-0.005, frameBack)
const padlock: Array<PlanePoint> = [[-0.037, -0.055], [0.037, -0.055], [0.049, -0.043], [0.049, 0.011], [0.039, 0.02], [0.021, 0.02], [0.009, 0.026], [-0.009, 0.026], [-0.021, 0.02], [-0.039, 0.02], [-0.049, 0.011], [-0.049, -0.043]]
/** Straighten the two sides of a torus, keeping the iron just as thick on long links. Adjacent links cross at right angles. */
function link(pitch: number, detail: number) {
  const radius = Math.min(0.025, pitch * 0.36)
  const wire = radius * 0.29
  // An odd number of segments per half turn puts the straight sections between vertices, never through one.
  const ring = new TorusGeometry(radius, wire, 5 * detail, 12 * detail + 2)
  const p = ring.getAttribute('position')
  const length = pitch / 2 + wire * 1.1 - radius
  for (let i = 0; i < p.count; i++) {
    p.setX(i, p.getX(i) + Math.sign(p.getX(i)) * length)
  }
  return ornament(ring)
}

/** A locked coffer with something still awake inside. */
export default class FettersFrame extends PortraitFrame {
  override readonly description = 'A heavy chain runs between four padlocks on black iron. A cold light leaks out between the links. Look closely at the keyholes – something is looking back.'
  override readonly front = 0.025
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'heavy'
  override readonly reach = profile.reach
  override readonly tint = hsl.integer(205, 18, 30)
  override readonly title = 'Ghost chains'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    const detail = frameDetail(budget, 3)
    const parts: Array<[number, BufferGeometry]> = []
    const counts = fitRepeats(width + 0.064, height + 0.064, 0.096, 23)
    for (const [member, half] of [x, y, x, y].entries()) {
      const count = counts[member % 2]
      const pitch = (half * 2 + 0.064) / count
      const angle = -member * Math.PI / 2
      const across = (member % 2 ? x : y) + center
      parts.push([links, place(link(pitch, detail), Array.from({length: count}, (_, i) => {
        const offset = (i - (count - 1) / 2) * pitch
        const sag = member % 2 ? 0 : 0.013 * (1 - (2 * offset / (count * pitch)) ** 2)
        return {
          angle,
          tilt: i % 2 ? 1.08 : 1.08 - Math.PI / 2,
          position: [offset * Math.cos(angle) - across * Math.sin(angle), offset * Math.sin(angle) + across * Math.cos(angle) - sag, -0.016],
        }
      }))])
    }
    const spots = corners(x, y, center, face).map(({position}) => ({position}))
    const bolts = spots.flatMap(({position: [px, py]}) => [-1, 1].flatMap(sx => [-1, 1].map(sy => ({position: [px + sx * 0.038, py - 0.017 + sy * 0.024, 0.02] as const}))))
    const bow = Array.from({length: 11 * detail + 1}, (_, i) => {
      const theta = i / (11 * detail) * Math.PI
      return [0.03 * Math.cos(theta), 0.031 + 0.03 * Math.sin(theta), 0.049] as const
    })
    parts.push([links, place(pipe([[0.03, 0.012, 0.049], ...bow, [-0.03, 0.012, 0.049]], 0.0085, 6 * detail), spots)])
    parts.push([lock, place(relief(padlock, 0.075, {
      bevel: 0.003,
      bevelSegments: detail,
    }), spots)])
    parts.push([pins, place(dome(0.005, 0.005, {
      segments: 7 * detail,
      rings: 2 * detail,
    }), bolts)])
    return assembleFrame([...sweepProfile(profile, x, y), ...parts])
  }

  protected override createMaterials() {
    return [new FrameMetalMaterial({metal: blackIron}), new FrameMetalMaterial({metal: {
      ...satinSteel,
      bright: hsl.integer(216, 9, 61),
      dull: hsl.integer(208, 12, 21),
      texture: 0.00014,
    }}), new Vapor, new Keyhole, new FrameMetalMaterial({metal: brass})]
  }
}

class Vapor extends MeshPhysicalNodeMaterial {
  constructor() {
    super({roughness: 0.56})
    const {position, reach} = frameSurface()
    const p = position.xy.mul(17)
    const mist = mx_noise_float(vec3(p, time.mul(0.42)))
    const vapor = mx_noise_float(vec3(p.mul(1.7).add(mist), time.mul(0.69))).mul(0.5).add(0.5)
    const glow = reach.sub(center).abs().smoothstep(0.043, 0.002).mul(vapor.pow(2))
    this.colorNode = color(hsl.integer(175, 70, 7))
    this.emissiveNode = color(hsl.integer(164, 98, 70)).mul(glow.mul(1.8))
  }
}
class Keyhole extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      roughness: 0.34,
    })
    const {position, plane} = frameSurface()
    const p = plane.add(vec2(0, 0.007))
    const hole = p.length().sub(0.015).min(p.x.abs().add(p.y.mul(0.16)).sub(0.005).max(p.y).max(float(-0.032).sub(p.y)))
    const front = normalLocal.z.smoothstep(0.7, 0.97)
    const cut = inside(hole).mul(front)
    const lip = line(hole.sub(0.005), 0.0014).mul(front)
    const phase = position.x.sign().add(position.y.sign().mul(2)).add(4)
    const blink = ghostBlink(phase, 3.8)
    const x = p.x.sub(phase.add(time.mul(1.5)).sin().mul(0.002))
    const eyes = vec2(x.abs().sub(0.0065), p.y.sub(0.001).mul(float(0.7).add(blink.mul(7))))
    const light = inside(eyes.length().sub(0.0032)).mul(blink.oneMinus()).mul(cut)
    const pits = mx_noise_float(position.mul(290))
    const tarnish = mix(color(hsl.integer(62, 70, 32)), color(hsl.integer(86, 85, 74)), mx_noise_float(position.mul(19)).mul(0.55).add(0.51).max(lip))
    this.colorNode = mix(tarnish, color(ghostColors.hole), cut)
    this.metalnessNode = cut.oneMinus()
    this.normalNode = heightNormal(cut.mul(-0.002).add(lip.mul(0.001)).add(pits.mul(0.00013)))
    this.emissiveNode = color(ghostColors.glow).mul(light.mul(3.2).add(lip.mul(0.14)))
  }
}
