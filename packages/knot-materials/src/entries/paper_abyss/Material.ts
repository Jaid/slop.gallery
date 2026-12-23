import type {Node, Texture} from 'three/webgpu'

import {array, Break, float, Fn, If, Loop, mix, mx_noise_float, positionGeometry, struct, time, vec3} from 'three/tsl'

import {chartAtDepth, knotChart, refractedView} from '../../candidates/claude_opus/lib/knotChart.ts'
import {pigment} from '../../candidates/claude_opus/lib/pigment.ts'
import KnotMaterial from '../../lib/KnotMaterial.ts'
import {proceduralNormal} from '../../lib/proceduralNormal.ts'
import knotData from './data.ts'

/** From the outermost sheet to the last one before the lamp. */
const sheets = [
  pigment(85, 45, 93),
  pigment(66, 85, 84),
  pigment(48, 95, 73),
  pigment(34, 95, 61),
  pigment(18, 92, 50),
  pigment(356, 88, 39),
  pigment(326, 82, 29),
  pigment(296, 82, 20),
  pigment(272, 85, 12),
]
/** Distance between two sheets. The whole stack stays within the third of the radius that every refracted ray can reach. */
const spacing = 0.0047
/** Height of an imaginary landscape. Every sheet is cut along one of its contours. Folded noise gives the edges their scalloped, cloudlike swing. */
const landscape = Fn(([point]: [Node<'vec3'>]) => {
  const broad = mx_noise_float(point.mul(3.3).add(vec3(1.7, time.mul(0.013), 4.1)))
  const scallops = mx_noise_float(point.mul(8.5).add(vec3(9.2, 3.3, time.mul(-0.017)))).abs()
  return broad.add(scallops.mul(0.42))
}).setLayout({
  name: 'paperLandscape',
  type: 'float',
  inputs: [{
    type: 'vec3',
    name: 'point',
  }],
})
const Paper = struct({
  albedo: 'vec3',
  foil: 'float',
  glow: 'vec3',
  height: 'float',
}, 'Paper')
/** Nine sheets of cut paper with real distance between them and a lamp at the bottom. Each sheet is intersected separately, so edges slide over each other, hide and reveal the depths and throw soft shadows on the paper below. The cut slowly opens for a viewer who comes close. */
export default class extends KnotMaterial {
  constructor(environment: Texture) {
    super(environment, 0.55)
    this.name = knotData.id
    const knot = knotChart()
    const {along, around, normal, near, pixel} = knot
    const inward = refractedView(knot)
    const amber = pigment(58, 100, 70)
    const flame = pigment(84, 100, 91)
    // Walks down the stack and stops at the first opaque sheet. A loop instead of one branch per sheet keeps the shader small, and blending by coverage keeps the cuts smooth.
    const paper = Fn(() => {
      const ray = along.mul(inward.x).add(around.mul(inward.y)).sub(normal.mul(inward.z)).toVar()
      const opening = near.mul(0.07).add(time.mul(0.21).sin().mul(0.025)).toVar()
      const contour = (index: Node<'float'>) => index.mul(-0.052).add(0.2).add(opening)
      const lamp = vec3(-0.5, 0.75, 0.42).normalize()
      const lateral = lamp.sub(normal.mul(lamp.dot(normal))).toVar()
      const flicker = mx_noise_float(vec3(time.mul(1.9), 3, 7)).mul(0.1).add(1).toVar()
      /** Half a pixel, measured in landscape height. */
      const blur = pixel.mul(3.2).toVar()
      const fiberVisible = pixel.smoothstep(0.0012, 0.004).oneMinus().toVar()
      const palette = array([...sheets, vec3(0)] as Array<Node<'vec3'>>)
      const albedo = vec3(0).toVar()
      const glow = vec3(0).toVar()
      const foil = float(0).toVar()
      const height = float(0).toVar()
      const open = float(1).toVar()
      Loop(sheets.length + 1, ({i}) => {
        const index = float(i).toVar()
        const isLamp = index.step(sheets.length - 0.5).toVar()
        const {travel} = chartAtDepth(knot, inward, index.mul(spacing))
        const point = positionGeometry.add(ray.mul(travel)).toVar()
        const margin = landscape(point).sub(contour(index)).toVar()
        const coverage = margin.smoothstep(blur.negate(), blur).max(isLamp).mul(open).toVar()
        If(coverage.greaterThan(0.003), () => {
          // Shadows of the next sheet above and of the whole stack further up.
          const shadowOf = (levels: number, softness: number) => {
            const blocker = landscape(point.add(lateral.mul(levels * spacing * 2.6)).add(normal.mul(levels * spacing))).sub(contour(index.sub(levels)))
            return blocker.smoothstep(-softness, softness).mul(index.step(levels - 0.5))
          }
          const contact = shadowOf(1, 0.022).toVar()
          const shadow = contact.mul(0.52).oneMinus().mul(shadowOf(3, 0.07).mul(0.45).oneMinus()).toVar()
          const sheet = palette.element(i) as unknown as Node<'vec3'>
          const depthRatio = index.div(sheets.length)
          // Cotton fibers and a gentle tooth, only while they are larger than a pixel.
          const fibers = mx_noise_float(point.mul(vec3(120, 260, 150))).mul(fiberVisible).toVar()
          const tooth = mx_noise_float(point.mul(70)).toVar()
          // The bright core of the paper shows along the cut, and the first sheets carry a gilded line beside it.
          const edge = margin.smoothstep(blur.add(0.004), blur.mul(2).add(0.012)).oneMinus()
          const gilded = margin.sub(0.05).abs().smoothstep(blur.add(0.0024), blur.mul(2).add(0.004)).oneMinus().mul(index.step(2.5).oneMinus()).toVar()
          const cotton = mix(sheet.mul(fibers.mul(0.11).add(1)).mul(tooth.mul(0.05).add(1)), pigment(82, 40, 97), edge.mul(0.42))
          const leak = margin.max(0).mul(-24).exp().mul(depthRatio.mul(1.15).add(0.1)).mul(flicker)
          const paperGlow = amber.mul(leak).mul(sheet.mul(0.75).add(0.25)).mul(0.85).add(sheet.mul(shadow).mul(depthRatio).mul(0.34))
          const drift = mx_noise_float(point.mul(7).add(vec3(0, time.mul(0.14), 0))).mul(0.5).add(0.5)
          const lampGlow = mix(amber, flame, drift.smoothstep(0.25, 0.8)).mul(drift.mul(0.9).add(1)).mul(flicker).mul(contact.mul(0.4).oneMinus())
          albedo.addAssign(mix(cotton, pigment(74, 95, 72), gilded).mul(shadow).mul(isLamp.oneMinus()).mul(coverage))
          glow.addAssign(mix(paperGlow, lampGlow, isLamp).mul(coverage))
          foil.addAssign(gilded.mul(isLamp.oneMinus()).mul(coverage))
          height.addAssign(fibers.mul(0.0006).add(tooth.mul(0.0004)).mul(coverage))
          open.subAssign(coverage)
          If(open.lessThan(0.01), () => {
            Break()
          })
        })
      })
      return Paper(albedo, foil, glow, height)
    })()
    const foil = paper.get('foil') as Node<'float'>
    this.colorNode = paper.get('albedo') as Node<'vec3'>
    this.metalnessNode = foil
    this.roughnessNode = mix(float(0.88), float(0.24), foil)
    this.specularIntensityNode = foil.mul(0.7).add(0.3)
    this.normalNode = proceduralNormal(paper.get('height') as Node<'float'>, 1)
    this.emissiveNode = paper.get('glow')
  }
}
