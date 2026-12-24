import type {Node, Texture} from 'three/webgpu'

import hsl from 'okhsl'
import {atan, cameraPosition, color, float, mix, modelWorldMatrixInverse, mx_fractal_noise_float, mx_noise_float, normalLocal, positionGeometry, positionLocal, time, transformNormalToView, uv, vec2, vec3, vec4} from 'three/tsl'

import {heightGradient} from '../../candidates/claude_opus/lib/heightGradient.ts'
import {tubeFrame} from '../../candidates/claude_opus/lib/tubeFrame.ts'
import {knotCircumference, knotLength, tubeFromMetric, tubeMetric} from '../../candidates/claude_opus/lib/tubeMetric.ts'
import {cellNoiseVec3} from '../../lib/cellNoiseVec3.ts'
import {glints} from '../../lib/glints.ts'
import {knotFrame} from '../../lib/knotFrame.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {TAU} from '../../lib/TAU.ts'
import {wrapCell} from '../../lib/wrapCell.ts'
import knotData from './data.ts'

const eyesAlong = 26
// The brick layout shifts every second row, so the row count must stay even to close around the tube.
const eyesAround = 4
const cellLength = knotLength / eyesAlong
const cellWidth = knotCircumference / eyesAround
/** Half length of the lid opening, corner to corner. */
const lidLength = 0.093
const upperLid = 0.06
const lowerLid = 0.038
/** Everything that is constant across one eye. Safe in the vertex stage. */
function eyeSocket(metric: Node<'vec2'>) {
  const grid = metric.div(vec2(cellLength, cellWidth))
  const row = grid.y.floor()
  const shift = row.mod(2).mul(0.5)
  const column = grid.x.add(shift).floor()
  const random = cellNoiseVec3(vec3(wrapCell(vec2(column, row), vec2(eyesAlong, eyesAround)).add(0.5), 7.5)).toVar()
  const metricCenter = vec2(column.add(0.5).sub(shift).mul(cellLength), row.add(0.5).mul(cellWidth))
  const {normal, position, tangent} = knotFrame(tubeFromMetric(metricCenter))
  const camera = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz
  const toCamera = camera.sub(position)
  const distance = toCamera.length().toVar()
  // Every eye has its own patience: some watch you from across the hall, others wake only when you come close.
  const threshold = random.x.mul(4.6).add(1.7)
  const awake = distance.smoothstep(threshold.sub(0.35), threshold.add(0.35)).oneMinus()
  const blink = time.div(random.y.mul(4).add(4.5)).add(random.z).fract().sub(0.5).abs().smoothstep(0.004, 0.02)
  const alarm = distance.smoothstep(1.1, 3).oneMinus()
  const open = awake.mul(blink).mul(alarm.mul(0.22).add(0.78)).toVar()
  return {
    alarm,
    distance,
    local: metric.sub(metricCenter).toVar(),
    normal: normal.normalize().toVar(),
    open,
    position: position.toVar(),
    random,
    tangent: tangent.normalize().toVar(),
    toCamera: toCamera.normalize().toVar(),
  }
}
/** Approximate signed distance to the almond between both lids: negative inside. A closing upper lid travels down to the lower one. */
function lidDistance(local: Node<'vec2'>, open: Node<'float'>) {
  const x = local.x.div(lidLength)
  const arch = x.mul(x).oneMinus()
  const upper = open.mul(upperLid + lowerLid * 0.8).sub(lowerLid * 0.8)
  const slopeOf = (height: Node<'float'> | number) => x.mul(-2 / lidLength).mul(height).pow2().add(1).sqrt()
  return local.y.sub(arch.mul(upper)).div(slopeOf(upper)).max(arch.mul(-lowerLid).sub(local.y).div(slopeOf(lowerLid)))
}
/** Swelling of the lids over the eyeball, coarse enough for the mesh. */
function lidDome(local: Node<'vec2'>) {
  return local.div(vec2(0.128, 0.094)).length().smoothstep(0.35, 1).oneMinus().mul(0.024)
}
const ballRadius = 0.115
const irisRadius = 0.041
const beadCount = 36
const rayCount = 72
/** Angle around the almond, evened out so that beads and rays keep a similar spacing along the lids. */
const contourAngle = (local: Node<'vec2'>) => atan(local.y.mul(1.55), local.x)
/** A gilded idol with living eyes. The lids are relief, but behind each opening sits a real ray-traced eyeball: a sphere that rolls toward the viewer, with an iris recessed behind a refracting cornea. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 1.15)
    this.name = knotData.id
    this.segments = {
      along: 256,
      around: 64,
    }
    // The vertex stage only sees the soft swelling. Lids, beads and rays are finer than the mesh.
    const vertexSocket = eyeSocket(tubeMetric(uv()))
    this.positionNode = positionGeometry.add(normalLocal.mul(lidDome(vertexSocket.local)))
    const {bend, facing, metric} = tubeFrame()
    const {alarm, distance, local, normal: socketNormal, open, position: socketPosition, random, tangent, toCamera} = eyeSocket(metric)
    const lid = lidDistance(local, open).toVar()
    const footprint = metric.fwidth().length().max(0.00002)
    const cover = (field: Node<'float'>) => field.smoothstep(footprint.negate(), footprint).oneMinus()
    const opening = cover(lid).toVar()
    // Relief of the metalwork. Beads and rays flatten before they get finer than a pixel.
    const crisp = footprint.smoothstep(0.0013, 0.0048).oneMinus().toVar()
    const relief = (q: Node<'vec2'>) => {
      const d = lidDistance(q, open)
      const angle = contourAngle(q)
      const rim = d.sub(0.0045).div(0.0055).pow2().negate().exp().mul(0.005)
      const crease = d.sub(0.0195).div(0.0022).pow2().negate().exp().mul(-0.0022)
      const beadAlong = angle.mul(beadCount / TAU).fract().sub(0.5).mul(0.011)
      const bead = vec2(beadAlong, d.sub(0.031)).length().div(0.0047).pow2().oneMinus().max(0).sqrt().mul(0.0042).mul(crisp)
      const rays = angle.mul(rayCount).cos().mul(0.00055).mul(crisp).mul(d.smoothstep(0.036, 0.042)).mul(d.smoothstep(0.075, 0.115).oneMinus())
      return lidDome(q).mul(0.6).add(rim).add(crease).add(bead).add(rays)
    }
    const hammered = mx_noise_float(positionGeometry.mul(46))
    const metalNormal = bend(heightGradient(relief, local).add(vec2(hammered, mx_noise_float(positionGeometry.mul(46).add(9.7))).mul(crisp.mul(0.035).add(0.01))))
    // Eyeball: intersect the actual view ray with the sphere behind the lids.
    const camera = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz
    const surface = positionLocal
    const direction = surface.sub(camera).normalize().toVar()
    const ballCenter = socketPosition.sub(socketNormal.mul(ballRadius - 0.013))
    const toBall = ballCenter.sub(surface).toVar()
    const along = toBall.dot(direction)
    const chord = along.mul(along).sub(toBall.dot(toBall)).add(ballRadius * ballRadius)
    const hit = direction.mul(along.sub(chord.max(0).sqrt())).sub(toBall).div(ballRadius).toVar()
    const ballNormal = hit.normalize().toVar()
    // Gaze: follow the camera as far as the lids allow, with the tiny restless jumps of a living eye.
    const across = socketNormal.cross(tangent)
    const saccade = cellNoiseVec3(vec3(time.mul(random.y.add(0.7)).add(random.z.mul(9)).floor().add(0.5), random.x.mul(97), random.y.mul(53))).sub(0.5).mul(0.075)
    const wanted = vec2(toCamera.dot(tangent), toCamera.dot(across)).mul(0.62).add(saccade.xy)
    const gazeOffset = wanted.clamp(vec2(-0.4, -0.17), vec2(0.4, 0.2)).mul(open.smoothstep(0.1, 0.6))
    const gaze = socketNormal.add(tangent.mul(gazeOffset.x)).add(across.mul(gazeOffset.y)).normalize().toVar()
    const gazeX = tangent.sub(gaze.mul(tangent.dot(gaze))).normalize().toVar()
    const gazeY = gaze.cross(gazeX).toVar()
    const onIris = ballNormal.sub(gaze.mul(ballNormal.dot(gaze)))
    const limbus = onIris.length().mul(ballRadius / irisRadius).toVar()
    const irisMask = limbus.smoothstep(0.93, 1.03).oneMinus().mul(ballNormal.dot(gaze).step(0)).toVar()
    // The iris is a flat disc deep behind the cornea, so its pattern slides against the limbus as you move.
    const refracted = direction.refract(ballNormal, float(1 / 1.36))
    const planeDepth = ballNormal.dot(gaze).mul(ballRadius).sub(ballRadius * 0.875)
    const onPlane = ballNormal.mul(ballRadius).add(refracted.mul(planeDepth.div(refracted.dot(gaze).negate().max(0.25))))
    const iris = vec2(onPlane.dot(gazeX), onPlane.dot(gazeY)).div(irisRadius).toVar()
    const rho = iris.length().max(0.0001).toVar()
    const spoke = iris.div(rho)
    const seed = random.x.mul(61)
    const fiberWarp = mx_noise_float(vec3(spoke.mul(3), rho.mul(3).add(seed))).mul(0.5)
    const fibers = mx_noise_float(vec3(spoke.mul(15), rho.mul(1.6).add(seed).add(fiberWarp))).abs().oneMinus().pow(3).toVar()
    const fineFibers = mx_noise_float(vec3(spoke.mul(38), rho.mul(2.4).sub(seed))).mul(0.5).add(0.5)
    const crypts = mx_noise_float(vec3(spoke.mul(5), rho.mul(4.5).add(seed))).smoothstep(0.12, 0.42).mul(rho.smoothstep(0.42, 0.6)).mul(rho.smoothstep(0.7, 0.95).oneMinus())
    // Pupils widen when they recognize someone.
    const hippus = time.mul(random.z.mul(0.9).add(0.7)).add(random.x.mul(TAU)).sin().mul(0.025)
    const pupilRadius = alarm.mul(0.2).add(0.27).add(hippus)
    const feline = random.z.step(0.66)
    const pupilField = mix(rho, vec2(iris.x.mul(3), iris.y.mul(0.62)).length(), feline)
    const pupil = pupilField.smoothstep(pupilRadius.sub(0.035), pupilRadius.add(0.035)).oneMinus().toVar()
    const collarette = rho.sub(mx_noise_float(vec3(spoke.mul(6), seed)).mul(0.07).add(0.52)).abs().smoothstep(0.02, 0.1).oneMinus()
    // Four gemstones share the idol: topaz, emerald, sapphire and amethyst.
    const pickA = random.y.step(0.32)
    const pickB = random.y.step(0.58)
    const pickC = random.y.step(0.8)
    const jewel = mix(color(hsl.integer(62, 100, 62)), mix(color(hsl.integer(158, 95, 58)), mix(color(hsl.integer(245, 95, 58)), color(hsl.integer(300, 90, 60)), pickC), pickB), pickA)
    const ember = mix(color(hsl.integer(78, 100, 78)), color(hsl.integer(48, 100, 60)), fineFibers)
    const irisDepth = rho.smoothstep(0.72, 1.05)
    const irisColor = mix(jewel, ember, rho.smoothstep(0.34, 0.68).oneMinus().mul(0.85))
      .mul(fibers.mul(0.95).add(fineFibers.mul(0.35)).add(0.12))
      .mul(crypts.mul(0.75).oneMinus())
      .add(ember.mul(collarette).mul(0.28))
      .mul(irisDepth.mul(0.93).oneMinus())
      .mul(pupil.oneMinus())
      .toVar()
    // Sclera: old ivory, veined with gold instead of blood
    const veinField = mx_fractal_noise_float(ballNormal.mul(17).add(seed), 3, 2.1, 0.55)
    const veins = veinField.abs().smoothstep(0.008, 0.035).oneMinus().mul(limbus.smoothstep(1.15, 2)).toVar()
    const sclera = mix(color(hsl.integer(82, 38, 89)), color(hsl.integer(48, 46, 62)), limbus.smoothstep(1.3, 2.5))
    const eyeColor = mix(mix(sclera, color(hsl.integer(76, 95, 58)), veins.mul(0.8)), irisColor, irisMask)
    // The lids shade the ball, the upper one more than the lower.
    const lidShade = lid.negate().smoothstep(-0.002, 0.021).mul(local.y.smoothstep(-0.012, 0.052).oneMinus().mul(0.45).add(0.55)).mul(0.92).add(0.08).toVar()
    // Metalwork: gold lids and granulation over a peacock patina
    const beadRing = cover(lid.sub(0.031).abs().sub(0.0045))
    const rimGold = cover(lid.sub(0.0115))
    const angle = contourAngle(local)
    const rayField = angle.mul(rayCount).cos()
    const rayVisible = angle.mul(rayCount).fwidth().smoothstep(0.8, 2.8).oneMinus()
    const rayGold = mix(float(0.4), rayField.smoothstep(0.35, 0.75), rayVisible).mul(cover(lid.sub(0.068).sub(angle.mul(rayCount / 2).cos().mul(0.012)))).mul(lid.smoothstep(0.036, 0.039))
    const gilding = rimGold.max(beadRing).max(rayGold).toVar()
    const ocellus = mix(mix(color(hsl.integer(262, 96, 24)), color(hsl.integer(205, 100, 34)), lid.smoothstep(0.012, 0.05)), color(hsl.integer(165, 96, 24)), lid.smoothstep(0.055, 0.1))
    const patina = mix(ocellus, color(hsl.integer(296, 80, 20)), facing.oneMinus().smoothstep(0.45, 0.95).mul(0.7)).mul(hammered.mul(0.35).add(1))
    const gold = mix(color(hsl.integer(80, 96, 76)), color(hsl.integer(62, 92, 60)), hammered.mul(0.5).add(0.5))
    const metalColor = mix(patina, gold, gilding)
    this.colorNode = mix(metalColor, eyeColor.mul(lidShade), opening)
    this.metalnessNode = opening.oneMinus()
    this.roughnessNode = mix(mix(float(0.34), float(0.2), gilding), float(0.32), opening)
    // The wet cornea bulges out of the ball, which gives every eye its own moving reflection.
    const cornea = ballNormal.add(onIris.mul(irisMask).mul(0.55)).normalize()
    const wetNormal = transformNormalToView(cornea).toVar()
    this.normalNode = mix(metalNormal, transformNormalToView(ballNormal), opening).normalize()
    this.clearcoatNode = opening
    this.clearcoatRoughness = 0.02
    this.clearcoatNormalNode = wetNormal
    this.iridescenceNode = gilding.oneMinus().mul(opening.oneMinus()).mul(0.8)
    this.iridescenceIOR = 1.7
    this.iridescenceThicknessNode = lid.mul(3600).add(230)
    const engraved = lid.sub(0.0195).abs().smoothstep(0.001, 0.004)
    this.aoNode = mix(engraved.mul(0.55).add(0.45), lidShade, opening)
    // Light pools in the iris opposite the lamp, and a sleeper across the hall keeps the glow of an animal in the dark.
    const pool = iris.dot(vec2(0.35, -0.94)).mul(0.5).add(0.5)
    const shine = distance.smoothstep(2.4, 4.4)
    this.emissiveNode = irisColor.mul(irisMask).mul(pool.mul(0.9).add(0.35)).mul(lidShade)
      .add(mix(jewel, color(hsl.integer(95, 100, 85)), 0.35).mul(pupil).mul(irisMask).mul(shine).mul(0.9))
      .add(vec3(1, 0.97, 0.9).mul(glints(wetNormal, 900)).mul(1.4))
      .mul(opening)
      .add(gold.mul(gilding).mul(opening.oneMinus()).mul(glints(metalNormal, 60)).mul(0.28))
      .add(patina.mul(opening.oneMinus()).mul(gilding.oneMinus()).mul(0.12))
  }
}
