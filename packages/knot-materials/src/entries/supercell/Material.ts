import type {Node, Texture} from 'three/webgpu'

import {float, Fn, interleavedGradientNoise, Loop, mix, mx_noise_float, normalLocal, normalViewGeometry, positionGeometry, screenCoordinate, texture3DLevel, time, vec2, vec3, vec4} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {knotChart} from '../../candidates/claude_opus/lib/knotChart.ts'
import {noiseVolume} from '../../candidates/claude_opus/lib/noiseVolume.ts'
import {pigment} from '../../candidates/claude_opus/lib/pigment.ts'
import {knotTubeRadius} from '../../candidates/claude_opus/lib/tubeMetric.ts'
import {cellNoiseVec3} from '../../lib/cellNoiseVec3.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import knotData from './data.ts'

/** How far the cloud tops may rise above the bare tube. */
const stormHeight = 0.035
const outerRadius = knotTubeRadius + stormHeight
const steps = 26
/** Cells of the storm along one lap. Each one discharges at its own pace. */
const stormCells = 9
const sunDirection = vec3(-0.62, 0.55, 0.56).normalize()
const cloudNoise = (point: Node<'vec3'>) => texture3DLevel(noiseVolume(), point, 0) as unknown as Node<'vec4'>
/** Brightness of the discharge in a storm cell: a few irregular strokes within a short window, then silence. */
const discharge = (cell: Node<'float'>, eagerness: Node<'float'>) => {
  const wrapped = cell.mod(stormCells)
  const personality = cellNoiseVec3(vec3(wrapped.add(0.5), 3.5, 1.5))
  const clock = time.mul(personality.x.mul(0.25).add(0.42)).add(personality.y.mul(7))
  const age = clock.fract()
  const chance = cellNoiseVec3(vec3(wrapped.add(0.5), clock.floor().mod(97).add(0.5), 5.5))
  const strokes = age.mul(-17).exp().add(age.sub(0.13).max(0).mul(-24).exp().mul(age.step(0.13)).mul(0.8)).add(age.sub(0.21).max(0).mul(-9).exp().mul(age.step(0.21)).mul(chance.y))
  return {
    power: strokes.mul(chance.x.step(eagerness.oneMinus())),
    seed: chance.z.mul(60).add(clock.floor().mod(97)),
  }
}
/** How much of a discharge arrives at a distance along the lap, in storm cells. */
const reach = (distance: Node<'float'>) => distance.mul(distance).mul(-7).exp()
/** Marches from the viewer’s `eye` through the whole tube and returns the light of the storm in `rgb` (not premultiplied) and its coverage in `a`. */
const storm = Fn(([eye]: [Node<'vec3'>]) => {
  const {along, around, normal, chart, size, eyeDistance} = knotChart()
  const entry = positionGeometry.add(normal.mul(stormHeight)).toVar()
  const ray = entry.sub(eye).normalize().toVar()
  const local = vec3(ray.dot(along), ray.dot(around), ray.dot(normal).negate().max(0.02)).toVar()
  const spread = local.y.mul(local.y).add(local.z.mul(local.z)).max(0.001)
  const chord = local.z.mul(outerRadius * 2).div(spread).min(0.42).toVar()
  const stride = chord.div(steps).toVar()
  const jitter = interleavedGradientNoise(screenCoordinate.xy)
  const wind = vec3(time.mul(0.011), time.mul(-0.007), time.mul(0.009))
  const sunLocal = vec2(sunDirection.dot(around), sunDirection.dot(normal)).toVar()
  // The core is dense, the outside is carved away by billows. Everything is measured from the centerline of the tube.
  const densityAt = (point: Node<'vec3'>, offset: Node<'vec2'>, detailed: boolean) => {
    const radius = offset.length().div(outerRadius)
    const billow = cloudNoise(point.mul(2.1).add(wind))
    let body: Node<'float'> = billow.x.mul(1.15)
    if (detailed) {
      const erosion = cloudNoise(point.mul(6.7).sub(wind.mul(2.6)))
      body = body.add(erosion.y.sub(0.5).mul(0.34)).add(erosion.w.sub(0.5).mul(0.12))
    }
    return body.sub(radius.mul(radius).mul(0.78).add(0.03)).mul(5.2).clamp(0, 1)
  }
  const eagerness = eyeDistance.smoothstep(1, 3.8).oneMinus().mul(0.3).add(0.52)
  const cellPosition = chart.x.mul(stormCells).add(local.x.mul(chord).mul(0.5).div(size.x).mul(stormCells))
  const cell = cellPosition.floor()
  const here = discharge(cell, eagerness)
  const previous = discharge(cell.sub(1).add(stormCells), eagerness)
  const next = discharge(cell.add(1), eagerness)
  const within = cellPosition.fract().sub(0.5)
  const flash = here.power.mul(reach(within)).add(previous.power.mul(reach(within.add(1)))).add(next.power.mul(reach(within.sub(1)))).toVar()
  // The bolt itself wriggles along the axis of the tube. Its closest approach to the sight line is found analytically.
  const boltPosition = cellPosition.mul(4.3)
  const wriggle = (scale: number, seed: number) => mx_noise_float(vec3(boltPosition.mul(scale), here.seed, seed))
  const bolt = vec2(wriggle(1, 1).mul(0.075).add(wriggle(4.1, 2).mul(0.026)).add(wriggle(13, 3).mul(0.009)), wriggle(1.2, 4).mul(0.06).add(wriggle(4.6, 5).mul(0.024)))
  const towardBolt = vec2(bolt.x, float(outerRadius).sub(bolt.y))
  const boltTravel = towardBolt.dot(local.yz).div(spread)
  const boltDistance = towardBolt.sub(local.yz.mul(boltTravel)).length()
  const transmittance = float(1).toVar()
  const light = vec3(0).toVar()
  const boltVisible = float(1).toVar()
  const sunlight = pigment(44, 100, 70)
  const skylight = pigment(262, 55, 52)
  const groundlight = pigment(300, 45, 26)
  const forward = ray.dot(sunDirection).mul(0.5).add(0.5)
  const silver = forward.pow(6).mul(1.6).add(0.95)
  Loop(steps, ({i}) => {
    const travel = float(i).add(jitter).mul(stride).toVar()
    const point = entry.add(ray.mul(travel)).toVar()
    const offset = vec2(local.y.mul(travel), float(outerRadius).sub(local.z.mul(travel))).toVar()
    const density = densityAt(point, offset, true).toVar()
    const shade = (distance: number) => densityAt(point.add(sunDirection.mul(distance)), offset.add(sunLocal.mul(distance)), false)
    const depth = shade(0.022).mul(0.9).add(shade(0.055).mul(1.6)).toVar()
    // Beer–Lambert plus a slower second lobe, so shaded folds keep some warm light.
    const direct = depth.mul(-2.3).exp().add(depth.mul(-0.65).exp().mul(0.16)).mul(density.mul(-6).exp().mul(-0.45).add(1))
    const height = point.y.mul(0.9).add(0.5).clamp(0, 1)
    const ambient = mix(groundlight, skylight, height).mul(offset.length().div(outerRadius).smoothstep(0.15, 1).mul(0.34).add(0.05))
    const electric = flash.mul(offset.length().mul(-13).exp()).mul(12)
    const radiance = sunlight.mul(direct).mul(silver).mul(0.55).add(ambient).add(pigment(290, 100, 82).mul(electric))
    const absorbed = density.mul(stride).mul(-68).exp().toVar()
    light.addAssign(radiance.mul(transmittance).mul(absorbed.oneMinus()))
    transmittance.mulAssign(absorbed)
    boltVisible.assign(travel.lessThan(boltTravel).select(transmittance, boltVisible))
  })
  const boltGlow = boltDistance.div(0.0022).pow(2).add(1).reciprocal().add(boltDistance.mul(-70).exp().mul(0.12)).mul(here.power).mul(boltVisible.mul(0.92).add(0.08)).mul(within.abs().smoothstep(0.5, 0.36))
  light.addAssign(pigment(275, 90, 92).mul(boltGlow).mul(11))
  const coverage = transmittance.oneMinus().smoothstep(0.01, 0.97).max(boltGlow.clamp(0, 1)).toVar()
  return vec4(light.div(transmittance.oneMinus().max(0.04)), coverage)
})
const setup = (material: MeshPhysicalNodeMaterial) => {
  const cloud = storm(knotChart().eye)
  material.positionNode = positionGeometry.add(normalLocal.mul(stormHeight))
  // The shell is raised evenly, so its normals stay those of the tube.
  material.normalNode = normalViewGeometry
  material.colorNode = vec3(0)
  material.roughness = 1
  material.specularIntensity = 0
  material.envMapIntensity = 0
  material.emissiveNode = cloud.xyz
  return cloud.w
}
/** A thunderhead at sunset, marched as a real volume through the whole tube. The opaque interior is drawn first and writes depth, the shell then adds the soft, half transparent edges, so strands of the knot still cover each other correctly. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0)
    this.name = knotData.id
    const coverage = setup(this)
    // The empty air around the cloud must not hide what is behind it.
    this.maskNode = coverage.greaterThan(0.01)
    this.opacityNode = coverage
    this.transparent = true
    const core = new MeshPhysicalNodeMaterial
    core.name = `${knotData.id}_core`
    core.maskNode = setup(core).greaterThan(0.985)
    this.coreMaterial = core
  }
}
