import type {Node, Texture} from 'three/webgpu'

import {cameraPosition, float, Fn, mix, modelWorldMatrixInverse, negateOnBackSide, normalLocal, normalWorld, positionGeometry, positionViewDirection, positionWorld, time, transformNormalToView, uv, varying, vec2, vec3, vec4} from 'three/tsl'
import {DoubleSide} from 'three/webgpu'

import {knotChart} from '../../candidates/gpt_astra/lib/knotCanvas.ts'
import {filteredRibbon} from '../../lib/filteredRibbon.ts'
import {knotFrame} from '../../lib/knotFrame.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {opticalBands} from '../../lib/opticalBands.ts'
import {spectralColor} from '../../lib/spectralColor.ts'
import {TAU} from '../../lib/TAU.ts'
import {viewerFrame} from '../../lib/viewerFrame.ts'
import knotData from './data.ts'

/** A pulse lifts the vanes and opens the spaces between them. The phase closes exactly in both directions. */
function score(tube: Node<'vec2'>) {
  const chart = knotChart(tube)
  const camera = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz
  const close = camera.length().smoothstep(1.16, 4.1).oneMinus()
  const wave = chart.dot(vec2(5, 1)).mul(TAU).sub(time.mul(0.94))
  const overtone = chart.dot(vec2(3, -1)).mul(TAU).add(time.mul(0.61))
  const crest = wave.sin().mul(0.36).add(overtone.sin().mul(0.14)).add(0.5)
  const phase = chart.dot(vec2(18, -6)).mul(TAU).add(time.mul(0.81))
    .add(overtone.sin().mul(1.85)).add(wave.cos().mul(0.93))
  const swell = crest.mul(0.61).add(close.mul(0.39))
  const blade = phase.cos().mul(0.5).add(0.5)
  const gap = swell.mul(0.47).add(0.046)
  const height = blade.mul(swell.mul(0.031).add(0.026)).add(phase.sin().mul(0.004))
  return {
    phase,
    swell,
    height,
    margin: blade.sub(gap),
  }
}
const shell = Fn(([tube]: [Node<'vec2'>]) => {
  const {position, normal} = knotFrame(tube)
  return position.add(normal.mul(score(tube).height))
})
// A real second surface: its counterwound streaks can pass behind multiple
// vanes as the viewer moves. No blending or draw-order dependence.
class Resonator extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.72)
    this.name = `${knotData.id}_resonator`
    this.positionNode = positionGeometry.sub(normalLocal.mul(0.029))
    const {near, facing} = viewerFrame()
    const chart = knotChart()
    const phase = chart.dot(vec2(23, 9)).mul(TAU).sub(time.mul(2.2))
    const slow = chart.dot(vec2(-6, 2)).mul(TAU).add(time.mul(1.17))
    const chime = opticalBands(slow).pow(2)
    const bands = opticalBands(phase.add(slow.sin().mul(2.2)))
    const pearl = mix(vec3(0.001, 0.008, 0.117), vec3(0.004, 0.6, 1.75), chime)
    const filament = opticalBands(phase.mul(4)).pow(5)
    this.colorNode = pearl.mul(0.38)
    this.metalness = 0.74
    this.roughness = 0.19
    this.emissiveNode = pearl.mul(bands.mul(0.46).add(0.18)).mul(near.mul(0.48).add(0.6))
      .add(vec3(0.39, 1.42, 2).mul(bands.pow(7)).mul(filament.add(0.31)).mul(facing))
  }
}

export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.39)
    this.name = knotData.id
    this.segments = {
      along: 256,
      around: 64,
    }
    this.coreMaterial = new Resonator(environment)
    this.side = DoubleSide
    const tube = uv()
    const {phase, swell, margin} = score(tube)
    this.positionNode = shell(tube)
    this.maskNode = margin.greaterThan(0)
    // Differentiate the smooth *deformed* surface in the vertex stage. Using
    // screen derivatives here would turn the reflected strips into triangles.
    const step = 0.00023
    const u = vec2(step, 0)
    const v = vec2(0, step)
    const du = shell(tube.add(u)).sub(shell(tube.sub(u)))
    const dv = shell(tube.add(v)).sub(shell(tube.sub(v)))
    const normal = negateOnBackSide(varying(transformNormalToView(du.cross(dv).normalize())).normalize())
    this.normalNode = normal
    this.clearcoatNormalNode = normal
    const facing = normal.dot(positionViewDirection).abs().clamp()
    const rim = filteredRibbon(margin.sub(0.049), 0.022)
    const etch = filteredRibbon(margin.sub(0.094), 0.007)
    const bevel = margin.smoothstep(0, 0.14).oneMinus()
    const tint = mix(vec3(0.007, 0.013, 0.037), vec3(0.27, 0.32, 0.39), facing.pow(2))
    this.colorNode = mix(tint, vec3(0.016, 0.026, 0.068), bevel)
    this.metalness = 1
    this.roughnessNode = etch.mul(0.3).add(0.125)
    this.clearcoat = 0.48
    this.clearcoatRoughness = 0.075
    this.iridescenceNode = swell.mul(0.26)
    this.iridescenceThicknessNode = phase.sin().mul(108).add(290)
    // Long slit lights aligned to the gallery rather than the eye. Their
    // dispersed edges break into a moving spectrum at the curling tips.
    const r = positionWorld.sub(cameraPosition).normalize().reflect(normalWorld)
    const plane = r.y.add(r.x.mul(0.34)).add(r.z.mul(r.x).mul(0.43))
    const box = plane.sub(0.46).abs().smoothstep(0.052, 0.164).oneMinus()
    const strip = filteredRibbon(plane.add(0.47), 0.039)
    const frost = box.mul(1.57).add(strip.mul(2.16)).add(plane.smoothstep(0.67, 1).mul(0.19))
    const wavelength = plane.mul(11).add(r.z.mul(2)).add(swell.mul(4.5)).add(time.mul(0.24))
    const spectrum = spectralColor(wavelength).pow(3)
    const fringe = plane.sub(0.15).abs().smoothstep(0.012, 0.241).oneMinus().mul(0.88)
    const glint = rim.mul(1.88).add(etch.mul(0.65)).mul(float(0.46).add(swell))
    this.emissiveNode = vec3(0.75, 0.87, 1).mul(frost).mul(bevel.oneMinus())
      .add(spectrum.mul(fringe)).add(vec3(0.16, 0.68, 1).mul(glint))
  }
}
