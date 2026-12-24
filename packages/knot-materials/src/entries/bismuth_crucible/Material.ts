import type {Node, Texture} from 'three/webgpu'

import hsl from 'okhsl'
import {color, cos, float, Fn, mix, negateOnBackSide, sin, step, time, transformNormalToView, uv, varying, vec2, vec3} from 'three/tsl'

import {knotFrame} from '../../lib/knotFrame.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {TAU} from '../../lib/TAU.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import knotData from './data.ts'

/** Hopper crystals grow along their edges, leaving square terraces around a recessed center. */
const bismuthHopperShape = Fn(([tube]: [Node<'vec2'>]) => {
  const {position: p, normal} = knotFrame(tube)
  const theta = tube.y.mul(TAU)
  const cosT = cos(theta).abs()
  const sinT = sin(theta).abs()
  const squareMetric = cosT.max(sinT).max(0.15)
  // Map the circular cross section toward a square before cutting the terraces.
  const squareExpansion = squareMetric.reciprocal().sub(1).mul(0.055)
  const uTiers = tube.x.mul(32)
  const uLocal = uTiers.fract().sub(0.5).abs().mul(2)
  const vTiers = tube.y.mul(8)
  const vLocal = vTiers.fract().sub(0.5).abs().mul(2)
  const hopperDist = uLocal.max(vLocal)
  const steps = 6
  const steppedLedge = hopperDist.mul(steps).floor().div(steps).mul(0.035)
  const planeA = tube.x.mul(16).add(tube.y.mul(8)).fract().sub(0.5).abs()
  const planeB = tube.x.mul(16).sub(tube.y.mul(8)).fract().sub(0.5).abs()
  const cleavagePlane = planeA.min(planeB)
  const deepChasm = cleavagePlane.smoothstep(0.015, 0.08).oneMinus().mul(-0.048)
  const totalDisplacement = squareExpansion.add(steppedLedge).add(deepChasm)
  return p.add(normal.mul(totalDisplacement))
})

export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 1.3)
    this.name = knotData.id
    this.segments = {
      along: 256,
      around: 64,
    }
    const tube = uv()
    const {p, facing, grazing, near, intimate} = viewerFrame()
    this.positionNode = bismuthHopperShape(tube)
    const eps = 0.0003
    const du = bismuthHopperShape(tube.add(vec2(eps, 0))).sub(bismuthHopperShape(tube.sub(vec2(eps, 0))))
    const dv = bismuthHopperShape(tube.add(vec2(0, eps))).sub(bismuthHopperShape(tube.sub(vec2(0, eps))))
    const displacedNormal = varying(transformNormalToView(du.cross(dv).normalize())).normalize()
    this.normalNode = negateOnBackSide(displacedNormal)
    const uTiers = tube.x.mul(32)
    const uLocal = uTiers.fract().sub(0.5).abs().mul(2)
    const vTiers = tube.y.mul(8)
    const vLocal = vTiers.fract().sub(0.5).abs().mul(2)
    const hopperDist = uLocal.max(vLocal)
    const steps = 6
    const terraceIndex = hopperDist.mul(steps).floor().div(steps)
    const terraceRamp = hopperDist.mul(steps).fract()
    const riserWall = terraceRamp.smoothstep(0.75, 0.98)
    // The oxide film thickens toward the recesses. Thickness and RGB wavelengths below are in nanometers.
    const filmThickness = float(1).sub(terraceIndex).mul(240).add(70)
    // approximate refractive index of bismuth oxide: 2.6
    const cosThetaT = float(1).sub(grazing.pow(2).div(2.6 * 2.6)).max(0.1).sqrt()
    const pathDiff = filmThickness.mul(cosThetaT).mul(2 * 2.6)
    const phaseR = pathDiff.div(650).mul(TAU)
    const phaseG = pathDiff.div(530).mul(TAU)
    const phaseB = pathDiff.div(450).mul(TAU)
    const refR = phaseR.cos().mul(0.48).add(0.52)
    const refG = phaseG.cos().mul(0.48).add(0.52)
    const refB = phaseB.cos().mul(0.48).add(0.52)
    const goldYellow = color(hsl.integer(85, 100, 81.6))
    const hotMagenta = color(hsl.integer(4, 100, 53))
    const royalBlue = color(hsl.integer(264.06, 100, 41.4))
    const emeraldGreen = color(hsl.integer(149.4, 100, 78))
    const thinFilm = mix(
      mix(goldYellow, hotMagenta, refR.smoothstep(0.35, 0.85)),
      mix(royalBlue, emeraldGreen, refB.smoothstep(0.35, 0.85)),
      refG.mul(0.6).add(0.2),
    ).mul(vec3(refR, refG, refB).mul(0.6).add(0.4))
    const planeA = tube.x.mul(16).add(tube.y.mul(8)).fract().sub(0.5).abs()
    const planeB = tube.x.mul(16).sub(tube.y.mul(8)).fract().sub(0.5).abs()
    const cleavagePlane = planeA.min(planeB)
    const chasmMask = cleavagePlane.smoothstep(0.015, 0.08).oneMinus()
    const chasmDepth = cleavagePlane.smoothstep(0.005, 0.045).oneMinus()
    const chasmSteps = cleavagePlane.mul(60).fract().smoothstep(0.1, 0.9)
    const deepCrimson = color(hsl.integer(30, 100, 18))
    const moltenOrange = color(hsl.integer(34, 100, 59.5))
    const radiantAmber = color(hsl.integer(65, 100, 73.4))
    const hotGold = color(hsl.integer(101.3, 100, 93))
    const heatPulse = time.mul(0.8).add(p.x.mul(8)).sin().mul(0.15).add(0.85)
    const chasmTemp = chasmDepth.mul(heatPulse)
    const chasmGlow = mix(
      deepCrimson,
      mix(moltenOrange, mix(radiantAmber, hotGold, chasmTemp.smoothstep(0.7, 1)), chasmTemp.smoothstep(0.3, 0.7)),
      chasmTemp.smoothstep(0.05, 0.3),
    )
    this.colorNode = mix(
      mix(thinFilm, color(hsl.integer(304, 21, 5)), riserWall.mul(0.8)),
      color(hsl.integer(38, 58, 6)),
      chasmMask,
    )
    this.metalnessNode = mix(float(1), float(0.02), chasmMask)
    this.roughnessNode = mix(
      mix(float(0.09), float(0.38), riserWall),
      float(0.32),
      chasmMask,
    )
    // Align the anisotropy with the local square facet.
    const theta = tube.y.mul(TAU)
    const isVertical = step(cos(theta).abs(), sin(theta).abs())
    const growthTangent = mix(vec2(1, 0), vec2(0, 1), isVertical)
    this.anisotropy = 0.8
    this.anisotropyNode = growthTangent.mul(0.8).mul(float(1).sub(chasmMask))
    this.clearcoat = 0
    this.aoNode = mix(float(1), float(0.35), riserWall)
    this.emissiveNode = chasmGlow
      .mul(chasmMask)
      .mul(facing.mul(0.5).add(0.5))
      .mul(chasmSteps.mul(0.3).add(0.7))
      .mul(chasmDepth.mul(2.2).add(0.4))
      .mul(near.mul(0.4).add(0.7))
      .add(radiantAmber.mul(chasmDepth.pow(2)).mul(intimate).mul(0.8))
  }
}
