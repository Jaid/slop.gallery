import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {color, float, mix, mx_noise_vec3, vec2} from 'three/tsl'

import {insideBy, slopeNormal, textureSlope} from '#src/lib/materials/filters.ts'
import {frostColors} from '#src/lib/materials/frostColors.ts'

import grainCell from '../lib/grainCell.ts'
import imagePatch from '../lib/imagePatch.ts'

/** how far apart the ice plates can grow and how far the whitest snow stands off the paper, in meters at scale 1 */
export const crystalPitch = 0.0028
export const snowHeight = 0.0028
/** the span of ink over which the snowbanks roll off into the unraised print, in meters */
const shoulder = 0.0035
/** spacing of the soft grains the loose snow packs into */
const powderPitch = 0.006
const cos30 = Math.cos(Math.PI / 6)

export type SnowCrustKnobs = {
  /** share of possible crystal sites filled on the whitest snow */
  density: Amount
  /** depth of the snow embossing relative to its full height */
  relief: Amount
  scale: Amount
}

/** Snow reflects both green and blue, even in blue shade. Take the fainter of the two in perceptual space, favoring blue over warm ink so shaded rime still catches and bright ochre doesn’t. */
const snowAt = (ink: Node<'vec3'>) => ink.g.min(ink.b).sqrt().mul(ink.b.sub(ink.r).add(1)).smoothstep(0.2, 0.7)

/** A snow relief registered to the printed highlights, scattered with hexagonal plates of surface hoar. The powder is matte; a plate’s clear face and its six beveled edges reflect the room at different angles. */
export default function paintSnowCrust(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, {density, relief, scale}: SnowCrustKnobs) {
  const {fine, footprint, image, position, uvPerMeter} = surface
  const snow = snowAt(image).toVar('snowDeposit')
  // Slope in print space, not screen space: the scene’s lamps rake across the actual snowy marks, including the thin pale branches in a Blizzard print.
  const span = float(shoulder).mul(scale)
  const sample = imagePatch(surface, span)
  const rise = float(snowHeight).mul(scale).mul(relief)
  const bank = textureSlope(at => snowAt(sample(at)), uvPerMeter.mul(span)).mul(uvPerMeter).mul(rise)
  // In the loose snow the grain leans in soft clumps. That tilt disappears into matte white when it falls below a pixel.
  const grain = mx_noise_vec3(position.div(powderPitch)).mul(fine(powderPitch))
  const powderSlope = grain.xy.mul(snow).mul(0.3)
  const pixel = footprint.div(scale)
  const {size, local, level, random} = grainCell(position, pixel, crystalPitch)
  const place = random(0)
  const cut = random(3)
  // Leave room to jitter the center without cutting a corner off at the cell boundary.
  const radius = place.z.mul(0.27).add(0.15)
  const offset = local.sub(place.xy.sub(0.5).mul(radius.mul(2).oneMinus()))
  const turn = cut.x.mul(2 * Math.PI)
  const axis = vec2(turn.cos(), turn.sin())
  const across = vec2(axis.y.negate(), axis.x)
  const p = vec2(offset.dot(axis), offset.dot(across))
  const folded = p.abs()
  const diagonal = folded.dot(vec2(cos30, 0.5))
  const side = folded.y.max(diagonal).sub(radius.mul(cos30))
  const grown = snow.mul(density).mul(grain.z.mul(0.32).add(0.9)).sub(cut.z).smoothstep(0, 0.08)
  const plate = insideBy(side.mul(size), pixel).mul(grown).toVar('snowPlate')
  // The face lies nearly flat on the bank, like loose surface hoar. At its rim it falls away along the outward normal of the nearest side; unresolved rims give way to the face’s broader sheen.
  const outward = folded.y.greaterThan(diagonal).select(vec2(0, 1), vec2(cos30, 0.5)).mul(p.sign())
  const bevel = side.div(radius).smoothstep(-0.3, -0.07).mul(fine(crystalPitch * 0.25))
  const slope = axis.mul(cut.y.sqrt().mul(0.24)).sub(axis.mul(outward.x).add(across.mul(outward.y)).mul(bevel).mul(0.72))
  material.colorNode = mix(image, color(frostColors.snow), snow.mul(plate.mul(0.09).add(0.07)))
  // Loose snow is matte and grained; under a plate the bed is pressed smooth.
  material.normalNode = slopeNormal(bank.add(powderSlope.mul(plate.oneMinus())))
  material.roughnessNode = mix(float(0.81), float(0.3), plate)
  material.ior = 1.31
  // Ice over powder, not cuts in it. A tilted crystal reflects a different lamp without tipping the diffuse snow underneath into shadow.
  material.clearcoatNode = plate
  material.clearcoatNormalNode = slopeNormal(bank.add(slope))
  material.clearcoatRoughnessNode = level.mul(0.045).add(0.155).min(0.48)
}
