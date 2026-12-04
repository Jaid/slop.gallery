import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {color, cos, float, luminance, mix, mx_cell_noise_float, mx_cell_noise_vec3, mx_noise_float, sin, step, uv, vec2, vec3} from 'three/tsl'

import {insideBy, slopeNormal} from '#src/lib/materials/filters.ts'
import {frostColors} from '#src/lib/materials/frostColors.ts'

import {amountNode} from '../lib/canvasSurface.ts'
import imagePatch from '../lib/imagePatch.ts'

/** how the firn settled: the material’s fields, or the proof editor’s sliders */
export type FirnKnobs = {
  /** how much of a clear ice glaze froze over the blue ink the snow left bare, from none at 0 to a sheet of ice at 1 */
  glaze: Amount
  /** how many of the places a crystal could lie hold one where the picture is snowiest, from none at 0 to all at 1 */
  glitter: Amount
  /** how powdery the snow lying on the bright, cold parts of the picture is, from a bare print at 0 to deep powder at 1 */
  powder: Amount
  /** how large the crystals and grains are against the size they were made at, which the position is divided by already */
  scale: Amount
}
type Vec2 = Node<'vec2'>

const tau = 2 * Math.PI
/** how far apart the crystals lie at scale 1, in meters, one at most in each square this wide: the plates of surface hoar, the crystals that glitter on a snowfield, grow a millimeter or two across */
export const crystalPitch = 0.0014
/** how wide a patch of the picture is read at once to tell where its snow lies, in meters: wide enough that a snowfield reads as one, narrow enough that a flake falling through the picture still does */
export const patchSpan = 0.004
/** how far apart the powder’s grains clump, in meters */
export const powderPitch = 0.0028
/** how many pixels a square spans at least, so a crystal is never narrower than a couple of them: one only partly covering a pixel would mix the ice’s facet with the ink into a surface neither has, which flashes as neither does */
const pixelsPerSquare = 2.5
/** how many times the crystals’ squares double at most, the coarsest standing for 4¹⁰ crystals */
const levels = 10
/** the steepest a crystal’s facet tilts, in meters per meter, about 15°: settled plates lie fairly flat on the snow, so their flashes gather round a lamp’s mirror direction, and no facet turns far enough from the light to shade its own plate dark against the snow round it */
const steepest = 0.26
/** how rough a single crystal’s facet is, and how much rougher a square standing for four times as many crystals gets, so from afar more of them flash, each fainter */
const facetRoughness = 0.22
const roughening = 0.045
/** the index of refraction of ice, whose facets mirror only about 2% of the light head-on, so a crystal’s flash is its tilt catching a lamp rather than a diamond’s fire */
const iceIor = 1.31
/** the share of the full crystal fall that settles even where the picture holds no snow, as stray frost settles on cold branches and stone left out in a storm, though never on warm skin or lamplight */
const strayShare = 0.08
/** how high the powder’s clumped grains stand, in meters, and how far apart their height is sampled to slope them, as a share of their pitch */
const powderHeight = 0.00034
const powderStep = powderPitch * 0.18
/** how high the glaze’s frozen ripples stand, in meters, how far apart they run and how far apart their height is sampled to slope them: a whisper of unevenness, so a lamp’s reflection in the ice is no one smooth blob, as it would be over varnish, without the sheet reading as orange peel */
const rippleHeight = 0.00009
const ripplePitch = 0.012
const rippleStep = 0.0012

/**
 * Firn, the granular snow that is halfway to glacier ice, settled over the print where the picture itself already holds snow.
 *
 * Where the ink over a patch of a few millimeters is bright, pale and colder than it is warm, the picture is taken to depict snow – sunlit snow, blue snow in its own shade and the hoarfrost baked into a work’s edges all read so, while warm lights, skin and saturated colors do not. There the print turns powdery, rough and sheened like fresh snow, and hexagonal ice crystals lie thick, each a little facet at a tilt of its own that flashes wherever it mirrors a lamp into the eye, white-blue like the glints off a snowfield rather than split into diamond fire. Stray crystals settle on the cold ink elsewhere too, but only a scattering, and none on warm ink like skin or lamplight, where frost would melt; over the blue ink they leave bare, night sky and the snow’s own shade, a clear glaze of ice froze in patches instead, so it shines as if frozen over while its snowfields glitter.
 *
 * The crystals lie one at most in each square of a lattice whose squares double in size until they span a couple of pixels, as the diamond dust’s grains do: from afar each flash is one crystal standing for all it covers, a little rougher, so the snow keeps its mean glitter instead of aliasing, and between two sizes each coarser square picks one at random rather than blending facets. The powder’s slope is the difference of its clumped height a step along, so it needs no neighboring pixels and fades out before its grains could shimmer.
 */
export default function paintFirn(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, knobs: FirnKnobs) {
  const {fine, footprint, image, position} = surface
  // Where the picture itself is snowy, read over a patch and judged by eye rather than by raw light: bright, pale – blue pallor counts for more than the rest, as snow in shade is blue – and no warmer than it is cold.
  const tone = imagePatch(surface, patchSpan)(uv()).sqrt().toVar('firnTone')
  const chroma = tone.r.max(tone.g).max(tone.b).sub(tone.r.min(tone.g).min(tone.b))
  const coolness = tone.b.sub(tone.r)
  const pallor = chroma.sub(coolness.max(0).mul(0.55)).smoothstep(0.5, 0.16)
  const snowy = luminance(tone).smoothstep(0.2, 0.6).mul(pallor).mul(coolness.smoothstep(-0.1, 0.06)).clamp().toVar('firnSnowy')
  const powdery = snowy.mul(amountNode(knobs.powder)).toVar('firnPowdery')
  // The powder’s clumped height and its slope from the heights a step along, lying only where the picture is snowy and fading out before the grains could shimmer.
  const powderAt = (at: Vec2) => mx_noise_float(at.div(powderPitch)).mul(0.7).add(mx_noise_float(at.div(powderPitch * 0.37).add(4.7)).mul(0.3))
  const grain = fine(powderPitch).toVar('firnGrain')
  const powderHere = powderAt(position).toVar('firnPowderHere')
  const powderSlope = vec2(powderAt(position.add(vec2(powderStep, 0))).sub(powderHere), powderAt(position.add(vec2(0, powderStep))).sub(powderHere)).mul(powderHeight / powderStep).mul(powdery).mul(grain)
  // The crystals’ lattice, its squares doubling until a couple of pixels span one, each square between two sizes picking either at random.
  const pixel = footprint.div(knobs.scale).toVar('firnPixel')
  const detail = pixel.mul(pixelsPerSquare / crystalPitch).max(1).log2().min(levels).toVar('firnDetail')
  const finest = detail.floor()
  const coarser = position.div(finest.add(1).exp2().mul(crystalPitch)).floor()
  const level = finest.add(step(mx_cell_noise_float(vec3(coarser, finest.add(1).mul(7))), detail.fract())).toVar('firnLevel')
  const size = level.exp2().mul(crystalPitch)
  const square = position.div(size)
  const cell = square.floor()
  const local = square.fract().sub(0.5)
  const random = (stream: number) => mx_cell_noise_vec3(vec3(cell, level.mul(11).add(stream)))
  const placing = random(1)
  const shaping = random(4)
  const facing = random(7)
  // A hexagonal plate, as ice grows: the farthest of its three axes, turned its own way and kept inside its square.
  const toCenter = local.sub(placing.xy.sub(0.5).mul(0.3))
  const bearing = shaping.x.mul(tau)
  const axis = (index: number) => toCenter.dot(vec2(cos(bearing.add(index * tau / 3)), sin(bearing.add(index * tau / 3)))).abs()
  const plate = axis(0).max(axis(1)).max(axis(2)).sub(placing.z.mul(0.09).add(0.21))
  // Thick where the picture is snowy, and a stray scattering on the cold ink elsewhere, but none on warm ink, where frost would melt: skin, lamplight and a red coat stay clean.
  const stray = float(strayShare).mul(coolness.smoothstep(-0.04, 0.08))
  const settled = amountNode(knobs.glitter).mul(snowy.max(stray))
  const crystal = insideBy(plate.mul(size), pixel).mul(step(shaping.y, settled)).toVar('firnCrystal')
  // Tilted evenly over a disc of slopes.
  const tilt = vec2(cos(facing.x.mul(tau)), sin(facing.x.mul(tau))).mul(facing.y.sqrt().mul(steepest))
  // The ice glaze froze in patches over the blue ink the snow left bare, the night sky and the snow’s own shade – never over warm skin or lamplight, nor over neutral darks like hair and eyes, which its clear sheet would veil milky at a slant – its surface rippled where it froze, sloped by the heights a step along, like the powder.
  const frozen = mx_noise_float(position.mul(2.4)).mul(0.5).add(0.5).smoothstep(0.25, 0.75).toVar('firnFrozen')
  const glazed = amountNode(knobs.glaze).mul(snowy.mul(-0.85).add(1)).mul(frozen.mul(0.45).add(0.55)).mul(coolness.smoothstep(0.02, 0.18))
  const rippleAt = (at: Vec2) => mx_noise_float(at.div(ripplePitch).add(8.1))
  const rippleHere = rippleAt(position)
  const rippleSlope = vec2(rippleAt(position.add(vec2(rippleStep, 0))).sub(rippleHere), rippleAt(position.add(vec2(0, rippleStep))).sub(rippleHere)).mul(rippleHeight / rippleStep).mul(fine(ripplePitch))
  // The ink cools where the snow and the glaze lie, its tones untouched but for the powder’s own grain shading its clumps, and turns a little milky under a crystal, whose plate is otherwise the ink’s own color until its facet flashes.
  const cooled = image.mul(mix(vec3(1), vec3(0.93, 0.97, 1.05), snowy.mul(0.35).add(glazed.mul(0.12)).clamp())).mul(powderHere.mul(powdery).mul(grain).mul(0.13).add(1))
  material.colorNode = mix(cooled, cooled.mul(0.88).add(0.03), crystal.mul(0.3))
  material.normalNode = slopeNormal(mix(powderSlope, tilt, crystal))
  material.roughnessNode = mix(mix(float(0.6), float(0.94), powdery), level.mul(roughening).add(facetRoughness).min(0.55), crystal)
  material.iorNode = mix(float(1.5), float(iceIor), crystal.max(glazed.mul(0.6)))
  // An ice facet mirrors little head-on, so its flash is strengthened until it stands out against the bright snow round it, as a glint off a snowfield outshines the snow, in the Frost Orb’s own glint, a breath of its aurora on some.
  material.specularIntensityNode = mix(float(1), float(5), crystal)
  material.specularColorNode = mix(mix(color(frostColors.glint), color(frostColors.ice), 0.4), color(frostColors.aurora), facing.z.mul(0.14))
  // The sheen follows the square of the snow it lies on, so it veils only true snowfields at a slant, never the eyes or the hair a patch of picture only half mistook for snow.
  material.sheenNode = color(frostColors.snow).mul(powdery.mul(snowy).mul(0.75))
  material.sheenRoughness = 0.55
  material.clearcoatNode = glazed
  material.clearcoatNormalNode = slopeNormal(rippleSlope)
  material.clearcoatRoughnessNode = mix(float(0.45), float(0.28), frozen)
}
