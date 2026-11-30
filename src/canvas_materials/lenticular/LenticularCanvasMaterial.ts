import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {Fn, mix, step, vec2, vec3} from 'three/tsl'

import {slopeNormal} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'

const pitch = 0.0038
const flipStart = 0.27
const flipSpan = 0.2
const tau = 2 * Math.PI
// The integral of a repeating stripe of width `exposed`, from 0 to `at`.
const stripeIntegral = Fn(([at, exposed]: [Node<'float'>, Node<'float'>]) => at.floor().mul(exposed).add(at.fract().min(exposed)), {
  at: 'float',
  exposed: 'float',
  return: 'float',
})

/** Three registered ink passes seen through vertical cylindrical lenses. Only lateral motion picks another exposure. */
export default class LenticularCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Lenticular flip: a ribbed lens sheet reveals the original colors head-on, an amber print to its left and a violet print to its right.'
  override readonly strength = 0.93
  override readonly title = 'Lenticular flip'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: 'the color passes flip between about 15° and 25° to either side; vertical tilt does not change which pass is visible',
      },
      {
        base: 'distance',
        description: `ribs and fine lines of crossover fade at ${fades(pitch, this.scale)}; the angle still picks the color pass`,
      },
      {
        base: 'light',
        description: `vertical lenses ${millimeters(pitch * this.scale)} apart catch reflections in narrow highlights`,
      },
      {
        base: 'texture',
        description: 'RGB head-on, contrasted duotones from either side; the colors of the print are interlaced, not displaced',
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, {fine, image, luminance, position, view}: CanvasSurface) {
    const tilt = view.x.div(view.z.max(0.001)).toVar('lenticularTilt')
    const exposed = tilt.abs().sub(flipStart).div(flipSpan).clamp().toVar('lenticularExposed')
    const rib = position.x.div(pitch).add(0.5).fract().toVar('lenticularRib')
    // During the flip the second exposure sweeps across every lens, mirrored on the other side. Once the lenses are too small to resolve, the area fraction gives the same average exposure.
    const right = step(0, tilt)
    const stripe = mix(rib, rib.oneMinus(), right)
    const detail = fine(pitch)
    const pixel = position.x.fwidth().div(pitch).max(0.0001).toVar('lenticularPixel')
    const halfPixel = pixel.mul(0.5)
    const slit = stripeIntegral(stripe.add(halfPixel), exposed).sub(stripeIntegral(stripe.sub(halfPixel), exposed)).div(pixel).clamp()
    const flip = mix(exposed, slit, detail)
    const tone = luminance.clamp().sqrt().toVar('lenticularTone')
    const amber = mix(vec3(0.052, 0.01, 0.003), vec3(1, 0.8, 0.45), tone.pow(1.55))
    const violet = mix(vec3(0.036, 0.005, 0.092), vec3(0.87, 0.78, 1), tone.pow(1.9))
    material.colorNode = mix(image, mix(amber, violet, right), flip)
    material.roughness = 0.58
    material.specularIntensity = 0.5
    material.clearcoat = 0.62
    material.clearcoatRoughnessNode = detail.mul(-0.11).add(0.3)
    material.clearcoatNormalNode = slopeNormal(vec2(rib.sub(0.5).mul(tau).sin().mul(detail).mul(-0.175), 0))
  }
}
