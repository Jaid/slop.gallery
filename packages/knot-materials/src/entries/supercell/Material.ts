import type {Node, Texture} from 'three/webgpu'

import {bool, Break, float, Fn, If, instanceIndex, int, interleavedGradientNoise, Loop, mix, mx_noise_float, normalLocal, normalViewGeometry, positionGeometry, screenCoordinate, texture3DLevel, time, uv, vec2, vec3, vec4} from 'three/tsl'
import {LessDepth, MeshPhysicalNodeMaterial} from 'three/webgpu'

import {knotChart, uvToChart} from '../../candidates/claude_opus/lib/knotChart.ts'
import {noiseVolume} from '../../candidates/claude_opus/lib/noiseVolume.ts'
import {pigment} from '../../candidates/claude_opus/lib/pigment.ts'
import {knotLength, knotTubeRadius} from '../../candidates/claude_opus/lib/tubeMetric.ts'
import {cellNoiseVec3} from '../../lib/cellNoiseVec3.ts'
import {knotCurve} from '../../lib/knotCurve.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {TAU} from '../../lib/TAU.ts'
import knotData from './data.ts'

/** How far the cloud tops may rise above the bare tube. */
const stormHeight = 0.035
const outerRadius = knotTubeRadius + stormHeight
/** Distance of the outermost cloud tops from the center of the knot. */
const knotReach = 0.675 + outerRadius
const steps = 64
/** Usual distance between the first samples. */
const pace = 0.0085
/** What every step is longer than the one before, so the longest way along a bend is covered as well. */
const paceGrowth = 1.02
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
/** Position along the lap in storm cells at an angle of the knot’s curve. */
const cellAt = (angle: Node<'float'>) => uvToChart(vec2(angle.div(TAU * 2), 0)).x.mul(stormCells)
/** Where a point lies beside the centerline, given roughly at which angle of the knot’s curve. */
const besideCurve = (point: Node<'vec3'>, guess: Node<'float'>) => {
  const center = knotCurve(guess).toVar()
  // The derivative of the curve.
  const phase = guess.mul(1.5)
  const widening = phase.sin().mul(-0.3375)
  const velocity = vec3(guess.cos().mul(widening).sub(center.y), guess.sin().mul(widening).add(center.x), phase.cos().mul(0.3375)).toVar()
  const speed = velocity.length().toVar()
  const along = velocity.div(speed).toVar()
  const fromCenter = point.sub(center).toVar()
  const ahead = fromCenter.dot(along).toVar()
  return {
    along,
    /** A closer guess. */
    angle: guess.add(ahead.div(speed)),
    center,
    /** From the centerline to the point, perpendicular to it. */
    offset: fromCenter.sub(along.mul(ahead)),
  }
}
/** Marches from the viewer’s `eye` through the whole tube and returns the light of the storm in `rgb` (not premultiplied) and its coverage in `a`. Every sample looks for its own place beside the centerline: with the tube taken as straight from the entry point on, sight lines along a bend would leave it far too early and open holes. Fragments that aren’t `needed` skip the march. */
const storm = Fn(([eye, needed]: [Node<'vec3'>, Node<'bool'>]) => {
  const {along, normal, eyeDistance} = knotChart()
  const entry = positionGeometry.add(normal.mul(stormHeight)).toVar()
  const entryAngle = uv().x.mul(TAU * 2).toVar()
  const ray = entry.sub(eye).normalize().toVar()
  const forth = ray.dot(along).toVar()
  // The way through the tube if it were straight.
  const chord = ray.dot(normal).negate().max(0.02).mul(outerRadius * 2).div(forth.mul(forth).oneMinus().max(0.001)).min(0.42).toVar()
  const jitter = interleavedGradientNoise(screenCoordinate.xy)
  const wind = vec3(time.mul(0.011), time.mul(-0.007), time.mul(0.009))
  // The core is dense, the outside is carved away by billows. Everything is measured from the centerline of the tube.
  const densityAt = (point: Node<'vec3'>, offset: Node<'vec3'>, detailed: boolean) => {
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
  // A sight line gets two cells further at most, and the one behind it still shines in.
  const entryCell = cellAt(entryAngle).floor().toVar()
  const heading = forth.greaterThan(0).select(float(1), float(-1)).toVar()
  const cells = [-1, 0, 1, 2].map(ahead => {
    const cell = entryCell.add(heading.mul(ahead)).toVar()
    return {
      middle: cell.add(0.5),
      power: discharge(cell.add(stormCells), eagerness).power.toVar(),
    }
  })
  const flashAt = (position: Node<'float'>) => {
    let flash: Node<'float'> = float(0)
    for (const {middle, power} of cells) {
      flash = flash.add(power.mul(reach(position.sub(middle))))
    }
    return flash
  }
  // The bolt itself wriggles along the axis of the tube. Its closest approach to the sight line is found analytically.
  const halfway = chord.mul(0.5).toVar()
  const passing = entry.add(ray.mul(halfway)).toVar()
  const {angle: passingAngle} = besideCurve(passing, entryAngle.add(halfway.mul(forth).mul(TAU * 2 / knotLength)))
  const axis = besideCurve(passing, passingAngle.toVar())
  const cellPosition = cellAt(axis.angle).mod(stormCells).toVar()
  const here = discharge(cellPosition.floor(), eagerness)
  const within = cellPosition.fract().sub(0.5)
  const boltPosition = cellPosition.mul(4.3)
  const wriggle = (scale: number, seed: number) => mx_noise_float(vec3(boltPosition.mul(scale), here.seed, seed))
  const binormal = axis.along.cross(axis.center).normalize().toVar()
  const bolt = binormal.mul(wriggle(1, 1).mul(0.075).add(wriggle(4.1, 2).mul(0.026)).add(wriggle(13, 3).mul(0.009)))
    .add(binormal.cross(axis.along).mul(wriggle(1.2, 4).mul(0.06).add(wriggle(4.6, 5).mul(0.024))))
  const towardBolt = bolt.sub(axis.offset).toVar()
  const across = ray.sub(axis.along.mul(ray.dot(axis.along))).toVar()
  const pastHalfway = towardBolt.dot(across).div(across.dot(across).max(0.001)).toVar()
  const boltTravel = halfway.add(pastHalfway).toVar()
  const boltDistance = towardBolt.sub(across.mul(pastHalfway)).length()
  const transmittance = float(1).toVar()
  const light = vec3(0).toVar()
  const boltVisible = float(1).toVar()
  const sunlight = pigment(44, 100, 70)
  const skylight = pigment(262, 55, 52)
  const groundlight = pigment(300, 45, 26)
  const forward = ray.dot(sunDirection).mul(0.5).add(0.5)
  const silver = forward.pow(6).mul(1.6).add(0.95)
  const angle = entryAngle.toVar()
  const start = float(0).toVar()
  const longestStride = float(pace).toVar()
  // Where the sight line only grazes the tube, the first steps are shorter.
  const stride = chord.div(26).clamp(0.001, pace).toVar()
  Loop(needed.select(int(steps), int(0)), () => {
    const travel = start.add(jitter.mul(stride)).toVar()
    const point = entry.add(ray.mul(travel)).toVar()
    const beside = besideCurve(point, angle)
    const offset = beside.offset.toVar()
    angle.assign(beside.angle)
    If(offset.length().greaterThan(outerRadius * 1.01), () => {
      Break()
    })
    const density = densityAt(point, offset, true).toVar()
    const sunAcross = sunDirection.sub(beside.along.mul(sunDirection.dot(beside.along))).toVar()
    const shade = (distance: number) => densityAt(point.add(sunDirection.mul(distance)), offset.add(sunAcross.mul(distance)), false)
    const depth = shade(0.022).mul(0.9).add(shade(0.055).mul(1.6)).toVar()
    // Beer–Lambert plus a slower second lobe, so shaded folds keep some warm light.
    const direct = depth.mul(-2.3).exp().add(depth.mul(-0.65).exp().mul(0.16)).mul(density.mul(-6).exp().mul(-0.45).add(1))
    const height = point.y.mul(0.9).add(0.5).clamp(0, 1)
    const ambient = mix(groundlight, skylight, height).mul(offset.length().div(outerRadius).smoothstep(0.15, 1).mul(0.34).add(0.05))
    const electric = flashAt(cellAt(angle)).mul(offset.length().mul(-13).exp()).mul(12)
    const radiance = sunlight.mul(direct).mul(silver).mul(0.55).add(ambient).add(pigment(290, 100, 82).mul(electric))
    const absorbed = density.mul(stride).mul(-68).exp().toVar()
    light.addAssign(radiance.mul(transmittance).mul(absorbed.oneMinus()))
    transmittance.mulAssign(absorbed)
    boltVisible.assign(travel.lessThan(boltTravel).select(transmittance, boltVisible))
    If(transmittance.lessThan(0.004), () => {
      Break()
    })
    start.addAssign(stride)
    longestStride.mulAssign(paceGrowth)
    stride.assign(stride.mul(1.15).min(longestStride))
  })
  // Seen from its end, the bolt would smear along the bend.
  const boltGlow = boltDistance.div(0.0022).pow(2).add(1).reciprocal().add(boltDistance.mul(-70).exp().mul(0.12)).mul(here.power).mul(boltVisible.mul(0.92).add(0.08)).mul(within.abs().smoothstep(0.5, 0.36)).mul(across.length().smoothstep(0.3, 0.6))
  light.addAssign(pigment(275, 90, 92).mul(boltGlow).mul(11))
  const coverage = transmittance.oneMinus().smoothstep(0.01, 0.97).max(boltGlow.clamp(0, 1)).toVar()
  return vec4(light.div(transmittance.oneMinus().max(0.04)), coverage)
})
/** Whether the sight line passes through another strand of the knot, or another part of the same one, before it gets to this fragment. */
const isBehindStrand = Fn(([eye]: [Node<'vec3'>]) => {
  const target = positionGeometry.add(knotChart().normal.mul(stormHeight)).toVar()
  const way = target.sub(eye).length().toVar()
  const ray = target.sub(eye).div(way).toVar()
  // Nothing is outside the sphere around the knot.
  const travel = eye.dot(ray).negate().sub(knotReach).max(0).toVar()
  const isBehind = bool(false).toVar()
  Loop(24, () => {
    const point = eye.add(ray.mul(travel)).toVar()
    const lap = point.y.atan(point.x).toVar()
    const gapTo = (guess: Node<'float'>) => {
      const closer = besideCurve(point, guess).angle.toVar()
      return besideCurve(point, besideCurve(point, closer).angle.toVar()).offset.length()
    }
    // The knot goes around twice.
    const gap = gapTo(lap).min(gapTo(lap.add(TAU))).sub(outerRadius).toVar()
    travel.addAssign(gap.clamp(0.012, 0.13))
    // The mesh lies a little within the round tube.
    isBehind.assign(gap.lessThan(outerRadius * -0.003))
    If(isBehind.or(travel.greaterThan(way.sub(0.01))), () => {
      Break()
    })
  })
  return isBehind
})
const setup = (material: MeshPhysicalNodeMaterial, needed: Node<'bool'>) => {
  const cloud = storm(knotChart().eye, needed)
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
/** A thunderhead at sunset, marched as a real volume through the whole tube. The opaque interior is drawn first and writes depth, the shell then only adds the soft, half transparent edges: those behind another strand in its first pass, the others over them in its second one. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0)
    this.name = knotData.id
    // Between fewer segments around the tube, the mesh would lie deeper within the round one than `isBehindStrand` allows for.
    this.segments = {
      along: 256,
      around: 64,
    }
    const isFirstPass = instanceIndex.equal(0)
    const isDue = isBehindStrand(knotChart().eye).select(isFirstPass, isFirstPass.not()).toVar()
    const coverage = setup(this, isDue)
    // The empty air around the cloud must neither hide what is behind it nor cast a shadow.
    this.maskNode = isDue.and(coverage.greaterThan(0.01))
    this.passes = 2
    this.opacityNode = coverage
    this.transparent = true
    // Skips what the interior shows already.
    this.depthFunc = LessDepth
    const core = new MeshPhysicalNodeMaterial
    core.name = `${knotData.id}_core`
    core.maskNode = setup(core, bool(true)).greaterThan(0.985)
    this.coreMaterial = core
  }
}
