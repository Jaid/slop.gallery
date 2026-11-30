import type {CanvasSurface} from '../lib/canvasSurface.ts'
import type {Influence} from '../lib/influence.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {Fn, luminance, mix, mx_noise_float, uv, vec2, vec3} from 'three/tsl'

import {heightNormal, insideBy} from '#src/lib/materials/filters.ts'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {fades, millimeters} from '../lib/influence.ts'
import sampleCanvas from '../lib/sampleCanvas.ts'

const tiers = 6
const traceSpan = 0.013
const jointHalfWidth = 0.00038
const growthPitch = 0.011
const porePitch = 0.0024
/** Grain and open pores on one veneer. Turning the piece, rather than warping the grain along the cut, leaves the ends of the fibers showing at the joints. */
const figure = Fn(([position, piece]: [Node<'vec2'>, Node<'float'>]) => {
  const angle = piece.mul(2.399963).add(0.38)
  const u = position.dot(vec2(angle.cos(), angle.sin())).toVar()
  const v = position.dot(vec2(angle.sin().negate(), angle.cos())).toVar()
  const curl = mx_noise_float(vec2(u.mul(3), v.mul(7)).add(piece.mul(6))).toVar()
  const fiber = mx_noise_float(vec2(u.mul(8), v.mul(74)).add(14))
  const growth = v.div(growthPitch).add(curl.mul(4.2)).add(fiber.mul(0.29)).fract()
  const latewood = growth.smoothstep(0.48, 0.84).mul(growth.smoothstep(0.85, 1).oneMinus())
  const ring = fiber.mul(0.8).sub(latewood)
  const pores = mx_noise_float(vec2(u.mul(64), v.div(porePitch).add(curl.mul(12)))).negate().smoothstep(0.1, 0.57)
  return vec2(ring, pores)
}, {
  position: 'vec2',
  piece: 'float',
  return: 'vec2',
})

/** A picture assembled from differently stained veneers, oiled after inlaying so that the joints and pores remain visible. */
export default class MarquetryCanvasMaterial extends CanvasMaterial {
  override readonly description = 'Marquetry: warm, oiled veneers cut to the shapes in the picture, with grain running in different directions on either side of each joint.'
  override readonly strength = 0.85
  override readonly title = 'Marquetry'

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'distance',
        description: `the joints are filtered over a pixel, crowded cuts disappear and the finest pores fade out at ${fades(porePitch, this.scale)}`,
      },
      {
        base: 'light',
        description: 'a low polish on the figured wood, with recessed hairline joints and open pores',
      },
      {
        base: 'texture',
        description: `tone averaged over ${millimeters(traceSpan)} picks one of six veneers, from ebonized wood to maple; RGB stains the wood and preserves fine image detail`,
      },
    ]
  }

  protected override paint(material: MeshPhysicalNodeMaterial, surface: CanvasSurface) {
    const {fine, footprint, image, position} = surface
    // Keep the endpoints between cuts, not on a seam on pure black or white.
    const tone = luminance(sampleCanvas(surface, uv(), traceSpan)).clamp().pow(0.64)
      .mul(tiers - 1.1).add(0.55).toVar('veneerTone')
    const toneWidth = tone.fwidth().toVar('veneerToneWidth')
    const resolved = toneWidth.smoothstep(0.27, 0.72).oneMinus()
    const cut = tone.round().toVar('veneerCut')
    const edge = tone.sub(cut).toVar('veneerEdge')
    // Evaluate both adjacent veneers when a pixel straddles a joint. Blending the angle would bend the grain into the cut.
    const upper = insideBy(edge.negate(), toneWidth).toVar('veneerUpper')
    const lowerPiece = cut.sub(1)
    const tier = mix(tone.sub(0.5), mix(lowerPiece, cut, upper), resolved).div(tiers - 1).toVar('veneerTier')
    const grain = mix(figure(position, lowerPiece), figure(position, cut), upper).mul(resolved).toVar('veneerGrain')
    const ring = grain.x.mul(fine(growthPitch)).toVar('veneerRing')
    const pores = grain.y.mul(fine(porePitch)).toVar('veneerPores')
    // Approximate a joint of fixed width in meters using the local tone slope. The difference of the two edges preserves coverage, even when the whole joint is smaller than a pixel (or there is no slope).
    const halfWidth = toneWidth.div(footprint.max(0.00001)).mul(jointHalfWidth * this.scale).min(0.13)
    const joint = insideBy(edge.negate().sub(halfWidth), toneWidth).sub(insideBy(edge.negate().add(halfWidth), toneWidth))
      .mul(resolved).toVar('veneerJoint')
    const wood = mix(vec3(0.018, 0.007, 0.003), vec3(0.92, 0.66, 0.34), tier.pow(1.44))
      .mul(vec3(0.19, 0.25, 0.34).mul(ring).sub(pores.mul(0.14)).add(1))
    material.colorNode = mix(wood, image, 0.32).mul(joint.mul(-0.37).add(1))
    material.normalNode = heightNormal(ring.mul(0.00007).sub(pores.mul(0.000047)).sub(joint.mul(0.000067)).mul(this.scale))
    material.roughnessNode = pores.mul(0.4).add(joint.mul(0.24)).add(0.47)
    material.specularIntensity = 0.27
    material.clearcoat = 0.12
    material.clearcoatRoughness = 0.38
  }
}
