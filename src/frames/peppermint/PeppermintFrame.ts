import hsl from 'okhsl'
import {atan, color, float, mix, mx_noise_float, normalView, vec2} from 'three/tsl'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'

import {christmasColors} from '#src/lib/materials/christmasColors.ts'
import {heightNormal, insideBy, visibleDetail} from '#src/lib/materials/filters.ts'

import PortraitFrame, {frameBack, frameDetail, frameTriangleBudget} from '../base/PortraitFrame.ts'
import {assembleFrame, corners, place, sweepProfile} from '../lib/frameGeometry.ts'
import FrameProfile from '../lib/FrameProfile.ts'
import {footprintOf} from '../lib/materials/carving.ts'
import {fittedPeriod, frameSurface} from '../lib/materials/frameAttributes.ts'
import frameStudio from '../lib/materials/frameStudio.ts'
import GiltMaterial from '../lib/materials/GiltMaterial.ts'
import {turned} from '../lib/ornaments.ts'

const candy = 0
const silver = 1
const imageDepth = -0.061
const face = -0.05
const center = 0.057
const radius = 0.04
const profile = FrameProfile.from([-0.004, imageDepth], silver)
  .line(-0.004, face)
  .arc(0.001, face, 0.5)
  .arc(0.013, face, 0.5, {material: candy})
  .line(0.017, face, {material: silver})
  .arc(0.097, face, 0.5, {
    material: candy,
    steps: 32,
  })
  .line(0.101, face, {material: silver})
  .arc(0.113, face, 0.5, {material: candy})
  .arc(0.118, face, 0.5, {material: silver})
  .line(0.118, frameBack, {material: candy})
  .line(-0.004, frameBack)
const mintRadius = 0.063
const mintBase = face + 0.034
const mintHeight = 0.029

/** A stick of pulled sugar on each side, capped at the miters with pinwheel mints. */
export default class PeppermintFrame extends PortraitFrame {
  override readonly description = 'Four glossy candy sticks twisted in scarlet and milk white, with a pair of fine red threads between the broad stripes. Green barley sugar and silver line the edges. A round peppermint pinwheel seals each corner.'
  override readonly front = mintBase + mintHeight
  override readonly imageDepth = imageDepth
  override readonly reach = center + mintRadius
  override readonly tint = christmasColors.red
  override readonly title = 'Peppermint twist'

  override createGeometry(width: number, height: number, budget = frameTriangleBudget) {
    const mint = turned([[0, 0], [0.058, 0], [0.061, 0.002], [mintRadius, 0.006], [mintRadius, 0.018], [0.061, 0.022], [0.057, 0.025], [0.046, 0.027], [0.025, 0.0285], [0, mintHeight]], 48 * frameDetail(budget))
    return assembleFrame([...sweepProfile(profile, width / 2, height / 2), [candy, place(mint, corners(width / 2, height / 2, center, mintBase))]])
  }

  protected override createMaterials() {
    return [new PulledSugar, new GiltMaterial({
      leafColor: [0.84, 0.86, 0.91],
      crackle: false,
    })]
  }
}

/** The striping follows the arc of the cane, not its projection. The same threads of stretched sugar curl into a spiral on the mints. */
class PulledSugar extends MeshPhysicalNodeMaterial {
  constructor() {
    super({
      envMap: frameStudio,
      envMapIntensity: 0.63,
      roughness: 0.28,
      clearcoat: 0.8,
      clearcoatRoughness: 0.14,
    })
    const surface = frameSurface()
    const footprint = footprintOf(surface)
    const mint = surface.isOrnament.greaterThan(0.5)
    const offset = surface.reach.sub(center)
    const trim = offset.abs().greaterThan(radius + 0.001)
    const pitch = fittedPeriod(surface.openingHalf, 0.105, center)
    const twist = surface.along.div(pitch).add(surface.across.mul(7.5))
    const cord = surface.along.mul(34).sub(surface.across.mul(31))
    const p = surface.plane
    const r = p.length()
    const spiral = atan(p.y, p.x).mul(8 / (2 * Math.PI)).sub(r.mul(22))
    const phase = mint.select(spiral, trim.select(cord, twist))
    const scale = mint.select(r.mul(2 * Math.PI / 8).max(0.0001), trim.select(float(0.022), pitch))
    const edge = footprint.div(scale)
    const t = phase.fract().sub(0.5).abs()
    const broad = insideBy(t.sub(0.175), edge)
    const fine = insideBy(t.sub(0.355).abs().sub(0.022), edge)
    const stripe = mint.select(insideBy(t.sub(0.235), edge), broad.max(fine))
    const parallel = mx_noise_float(vec2(phase.mul(94), surface.position.z.mul(40))).mul(visibleDetail(footprint, 0.001))
    const red = color(hsl.integer(24, 97, 49))
    const dye = trim.and(mint.not()).select(color(hsl.integer(154, 89, 39)), red)
    const white = color(hsl.integer(89, 45, 94))
    const milk = mix(white, dye, mix(float(0.45), stripe, visibleDetail(footprint, scale)))
    const gloss = normalView.z.abs().smoothstep(0.3, 0.98)
    this.colorNode = milk.mul(parallel.mul(0.065).add(0.93)).mul(gloss.mul(0.17).add(0.83))
    this.normalNode = heightNormal(phase.mul(2 * Math.PI).cos().mul(0.00063).mul(visibleDetail(footprint, scale)).add(parallel.mul(0.00003)))
  }
}
