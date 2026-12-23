import type {Sign} from '../lib/materials/lettering.ts'
import type {OrnamentPoint} from '../lib/ornaments.ts'
import type {BufferGeometry, Node} from 'three/webgpu'

import hsl from 'okhsl'
import {cameraPosition, color, float, hash, mix, modelWorldMatrixInverse, mx_noise_float, normalView, positionViewDirection, time, vec2, vec3, vec4} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'
import {ghostColors, ghostShape} from '#src/lib/materials/ghost.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {ball, creased, numbered} from '../lib/bodies.ts'
import {assembleFrame, corners, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import leanNormals from '../lib/leanNormals.ts'
import {footprintOf} from '../lib/materials/carving.ts'
import {fittedPeriod, frameSurface} from '../lib/materials/frameAttributes.ts'
import {satinSteel} from '../lib/materials/FrameMetalMaterial.ts'
import FramePaintMaterial from '../lib/materials/FramePaintMaterial.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import {ring, signs} from '../lib/materials/lettering.ts'
import SatinMetalMaterial from '../lib/materials/SatinMetalMaterial.ts'
import {pipe, turned} from '../lib/ornaments.ts'

type Float = Node<'float'>

const ebony = 0
const obsidian = 1
const silver = 2
const crystal = 3
const imageDepth = -0.06
/** the band of black glass the signs are written in */
const band = {
  from: 0.0195,
  to: 0.0835,
  z: -0.0495,
}
const middle = (band.from + band.to) / 2
const profile = FrameProfile.from([-0.005, imageDepth], ebony)
  .line(-0.005, -0.0505)
  .arc(0.0055, -0.0475, 0.45, {steps: 7})
  .line(0.008, -0.0515)
  .arc(0.0155, -0.0455, 0.24, {steps: 5})
  .line(0.0165, -0.0445, {material: silver})
  .line(0.0185, -0.0445)
  .line(band.from, band.z)
  .line(band.to, band.z, {material: obsidian})
  .line(0.0845, -0.0445, {material: silver})
  .line(0.0865, -0.0445)
  .line(0.0885, -0.0435, {material: ebony})
  .arc(0.1085, -0.0295, 0.24, {steps: 9})
  .arc(0.1245, -0.0635, -0.19, {steps: 7})
  .line(0.1265, -0.0665)
  .line(0.1265, frameBack)
  .line(-0.005, frameBack)
const orb = {
  radius: 0.0335,
  z: -0.0055,
}
const line = (...points: ReadonlyArray<readonly [number, number]>) => points
/** The seven planets and what an alchemist writes on his jars. */
const sigils: ReadonlyArray<Sign> = [
  // Saturn
  [line([0.4, 1], [0.4, 0.1]), line([0.2, 0.82], [0.62, 0.82]), [...ring(0.56, 0.42, 0.17, 170, -40), [0.6, 0.12], [0.74, 0]]],
  // Jupiter
  [[...ring(0.36, 0.78, 0.2, 150, -60), [0.2, 0.3], [0.86, 0.3]], line([0.68, 0.86], [0.68, 0])],
  // Mars
  [ring(0.42, 0.36, 0.3), line([0.64, 0.58], [0.92, 0.9]), line([0.62, 0.92], [0.94, 0.92], [0.94, 0.6])],
  // the Sun
  [ring(0.5, 0.5, 0.42), ring(0.5, 0.5, 0.05)],
  // Venus
  [ring(0.5, 0.68, 0.28), line([0.5, 0.4], [0.5, 0]), line([0.28, 0.2], [0.72, 0.2])],
  // Mercury
  [ring(0.5, 0.58, 0.22), ring(0.5, 1, 0.2, 200, 340), line([0.5, 0.36], [0.5, 0]), line([0.3, 0.18], [0.7, 0.18])],
  // the Moon
  [ring(0.42, 0.5, 0.44, 70, 290), ring(0.66, 0.5, 0.42, 103, 257)],
  // sulfur
  [line([0.5, 1], [0.16, 0.44], [0.84, 0.44], [0.5, 1]), line([0.5, 0.44], [0.5, 0]), line([0.28, 0.22], [0.72, 0.22])],
  // salt
  [ring(0.5, 0.5, 0.42), line([0.08, 0.5], [0.92, 0.5])],
  // antimony
  [ring(0.5, 0.34, 0.3), line([0.5, 0.64], [0.5, 1]), line([0.3, 0.84], [0.7, 0.84])],
  // earth
  [line([0.5, 0.02], [0.02, 0.88], [0.98, 0.88], [0.5, 0.02]), line([0.2, 0.34], [0.8, 0.34])],
  // air
  [line([0.5, 0.98], [0.02, 0.12], [0.98, 0.12], [0.5, 0.98]), line([0.2, 0.66], [0.8, 0.66])],
  // the seal of Solomon
  [line([0.5, 1], [0.07, 0.25], [0.93, 0.25], [0.5, 1]), line([0.5, 0], [0.07, 0.75], [0.93, 0.75], [0.5, 0])],
  // an eye
  [[...ring(0.5, 0.16, 0.55, 143, 37), ...ring(0.5, 0.84, 0.55, -37, -143), [0.06, 0.49]], ring(0.5, 0.5, 0.13)],
]
/** How bright the light that runs round the frame is at a share of the way, clockwise. */
function wandering(share: Float) {
  const trip = share.sub(time.div(17)).fract()
  // A sharp front and a long tail.
  return trip.smoothstep(0, 0.012).mul(trip.oneMinus().pow(9)).mul(1.6)
}
/** A séance, held by a medium who knows her trade. */
export default class ConjurationFrame extends PortraitFrame {
  override readonly description = 'A séance at the best address in town. The signs are real ones, the seven planets and an alchemist’s labels, drawn in light on black glass between lines of silver. They wake one after another, as if a finger ran along them. A crystal ball stands in silver claws on every corner. Smoke turns inside, and sometimes a face comes up in it, looks at you, and sinks.'
  override readonly front = 0.0285
  override readonly imageDepth = imageDepth
  override readonly impactSound = 'hardwood'
  override readonly reach = 0.1285
  override readonly tint = hsl.integer(168, 38, 16)
  override readonly title = 'Conjuration'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const x = width / 2
    const y = height / 2
    const detail = frameDetail(budget, 3)
    const spots = corners(x, y, middle + 0.004, orb.z).map(({position}) => ({position}))
    const globe = ball([orb.radius, orb.radius, orb.radius], 22 * detail, 14 * detail)
    const base = turned([[0.0305, band.z - orb.z - 0.003], [0.0305, band.z - orb.z + 0.0025], [0.0275, band.z - orb.z + 0.0055], [0.0225, band.z - orb.z + 0.0065], [0.0245, band.z - orb.z + 0.0105], [0.0265, band.z - orb.z + 0.0125], [0.0215, band.z - orb.z + 0.0135], [0, band.z - orb.z + 0.0115]], 20 * detail)
    const parts: Array<[number, BufferGeometry | null]> = [
      ...sweepProfile(profile, x, y),
      [silver, place(creased(base), spots)],
    ]
    // Four claws hold the ball, each with three joints and a talon.
    for (let i = 0; i < 4; i++) {
      const a = (i + 0.5) / 4 * Math.PI * 2
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const at = (r: number, z: number): OrnamentPoint => [r * c, r * s, z]
      const claw = pipe([at(0.0225, band.z - orb.z + 0.0085), at(0.0325, -0.0215), at(0.0372, -0.0085), at(0.0362, 0.0065), at(0.0315, 0.0165), at(0.0262, 0.0222)], t => 0.0046 * (1 + 0.24 * Math.cos(t * Math.PI * 6)) * (1 - 0.35 * t) * Math.min(1, (1 - t) / 0.24) ** 0.7 + 0.0001, 6 * detail)
      parts.push([silver, place(leanNormals(claw), spots)])
    }
    parts.push([crystal, numbered(place(globe, spots), 4, i => [spots[i].position[0], spots[i].position[1], i])])
    return assembleFrame(parts)
  }

  protected override createMaterials() {
    return [new FramePaintMaterial({
      color: hsl.integer(20, 24, 7),
      clearcoat: 0.8,
      grime: 0.2,
      roughness: 0.3,
    }), new BlackGlass, new SatinMetalMaterial({
      ...satinSteel,
      dull: hsl.integer(248, 6, 38),
      roughness: 0.3,
    }), new CrystalBall]
  }
}
class BlackGlass extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.9,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      roughness: 0.3,
    })
    const surface = frameSurface()
    const {along, member, openingHalf, position: p, reach} = surface
    const pixel = footprintOf(surface)
    const pitch = fittedPeriod(openingHalf, 0.0605, middle).toVar('sigilPitch')
    const steps = along.div(pitch)
    const slot = steps.floor().toVar('sigilSlot')
    const id = slot.add(member.round().mul(53)).add(200).toVar('sigilId')
    const pick = hash(id.mul(11.7)).mul(sigils.length).floor()
    // Written to be read from outside the circle: every sign stands with its head up.
    const local = vec2(along.sub(slot.add(0.5).mul(pitch)), reach.sub(middle))
    const angle = member.mul(-Math.PI / 2)
    const upright = vec2(local.x.mul(angle.cos()).sub(local.y.mul(angle.sin())), local.x.mul(angle.sin()).add(local.y.mul(angle.cos())))
    const size = 0.0335
    const sheet = signs(sigils, 0.034)
    const px = pixel.div(size)
    const d = sheet.distance(pick, upright.div(size), px).toVar('sigilD')
    const share = member.add(along.div(openingHalf.add(middle)).mul(0.5).add(0.5)).div(4)
    const wake = wandering(share).toVar('sigilWake')
    const smolder = mx_noise_float(vec3(id, time.mul(0.7), 2)).mul(0.5).add(0.5).mul(0.16).add(0.1)
    const light = wake.mul(1.5).add(smolder)
    const corner = along.abs().smoothstep(openingHalf.add(0.004), openingHalf.sub(0.01))
    const drawn = insideBy(d, px).mul(corner).toVar('sigilDrawn')
    // It has faded where the distances to the lines end, and glows on round the middle.
    const halo = d.smoothstep(0.235, 0).pow2().mul(0.8).add(local.length().div(-0.0125).exp().mul(0.32)).mul(corner)
    // Two fine circles run along the edges with a tick at every sign.
    const rails = insideBy(reach.sub(band.from + 0.0048).abs().sub(0.00035), pixel).max(insideBy(reach.sub(band.to - 0.0048).abs().sub(0.00035), pixel))
    const ticks = insideBy(steps.fract().sub(0.5).abs().sub(0.5).abs().mul(pitch).sub(0.0004), pixel).mul(reach.sub(middle).abs().smoothstep(0.0205, 0.0215)).mul(reach.sub(middle).abs().smoothstep(0.0275, 0.0265))
    const chalk = mx_noise_float(p.mul(900)).mul(0.5).add(0.75).mul(visibleDetail(pixel, 0.0015).mul(0.6).add(0.4))
    const veil = mx_noise_float(vec3(p.xy.mul(13), time.mul(0.09))).mul(0.5).add(0.5)
    const glow = color(ghostColors.glow)
    this.colorNode = mix(color(hsl.integer(180, 40, 4)), color(hsl.integer(160, 30, 80)), drawn.mul(0.5).add(rails.max(ticks).mul(0.35)))
    this.emissiveNode = glow.mul(drawn.mul(light).mul(chalk).mul(2.5).add(halo.mul(light).mul(0.42)).add(rails.max(ticks).mul(wake.mul(0.7).add(0.09))).add(veil.mul(0.011)))
    this.normalNode = heightNormal(drawn.mul(-0.00012))
  }
}
/** Glass with a depth: the ray runs through the ball and gathers smoke on its way, and once in a while a face. */
class CrystalBall extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 1.7,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      roughness: 0.04,
      ior: 1.52,
    })
    const {cavity: cy, openingHalf: number, position: p, reach: cx} = frameSurface()
    const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz
    const ray = p.sub(eye).normalize().toVar('ballRay')
    // In radii from the middle of the ball. The glass bends the ray toward the middle, which makes everything inside look larger.
    const from = p.sub(vec3(cx, cy, orb.z)).div(orb.radius).toVar('ballFrom')
    const inward = ray.sub(from.mul(0.42)).normalize().toVar('ballInward')
    const through = from.dot(inward).mul(-2).max(0).toVar('ballThrough')
    let smoke: Float = float(0)
    const seed = number.mul(9.1)
    for (const share of [0.12, 0.3, 0.48, 0.66, 0.84]) {
      const at = from.add(inward.mul(through.mul(share))).toVar()
      const turn = time.mul(0.23).add(at.length().mul(1.7)).add(seed)
      const spun = vec3(at.x.mul(turn.cos()).sub(at.z.mul(turn.sin())), at.y, at.x.mul(turn.sin()).add(at.z.mul(turn.cos())))
      const thick = mx_noise_float(spun.mul(1.9).add(vec3(0, time.mul(-0.11), seed))).add(mx_noise_float(spun.mul(4.6).add(vec3(3, time.mul(-0.2), seed))).mul(0.5))
      smoke = smoke.add(thick.smoothstep(-0.05, 0.75).mul(at.length().smoothstep(1, 0.72)).mul(0.3))
    }
    smoke = smoke.toVar('ballSmoke')
    // The face: on a disk through the middle that turns to whoever looks.
    const t = from.dot(eye.sub(vec3(cx, cy, orb.z)).normalize()).negate().div(inward.dot(eye.sub(vec3(cx, cy, orb.z)).normalize()).min(-0.1)).toVar('ballT')
    const hit = from.add(inward.mul(t))
    const clock = time.div(11).add(number.mul(0.31))
    const shown = clock.fract().smoothstep(0.3, 0.5).mul(clock.fract().smoothstep(0.86, 0.68)).toVar('ballShown')
    const side = vec2(hit.x, hit.y)
    const wander = vec2(time.mul(0.6).add(seed).sin().mul(0.06), shown.oneMinus().mul(-0.5).add(time.mul(0.9).add(seed).sin().mul(0.03)))
    const ghost = ghostShape(side.sub(wander).mul(0.94).add(vec2(0, 0.06)), seed, {
      blink: clock.mul(5).fract().smoothstep(0.93, 0.96).mul(clock.mul(5).fract().smoothstep(1, 0.97)),
      glance: vec2(time.mul(0.7).add(seed).sin().mul(0.02), 0),
      startle: float(0.1),
    })
    const pale = ghost.body.smoothstep(-0.05, 0.09).mul(ghost.face.smoothstep(-0.005, 0.018).oneMinus()).mul(shown)
    const facing = normalView.dot(positionViewDirection).abs()
    const rim = facing.oneMinus().pow3()
    const share = vec2(cx.sign(), cy.sign())
    const corner = share.x.greaterThan(0).select(share.y.greaterThan(0).select(float(0.25), float(0.5)), share.y.greaterThan(0).select(float(0.999), float(0.75)))
    const flare = wandering(corner).toVar('ballFlare')
    const glow = color(ghostColors.glow)
    const breath = time.mul(0.9).add(seed).sin().mul(0.14).add(1)
    const [deep, bright] = [color(hsl.integer(168, 80, 12)), color(hsl.integer(152, 78, 62))]
    this.colorNode = mix(color(hsl.integer(180, 50, 3)), deep, smoke)
    this.emissiveNode = mix(deep, bright, smoke.clamp()).mul(smoke).mul(breath.mul(0.62).add(flare.mul(1.5))).add(glow.mul(pale.mul(0.95))).add(bright.mul(rim.mul(0.24)))
  }
}
