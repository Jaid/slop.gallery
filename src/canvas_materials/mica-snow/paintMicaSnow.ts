import type {Amount, CanvasSurface} from '../lib/canvasSurface.ts'
import type {MeshPhysicalNodeMaterial, Node} from 'three/webgpu'

import {color, cos, float, luminance as luminanceOf, mix, mx_cell_noise_vec3, sin, step, uv, vec2, vec3} from 'three/tsl'

import {insideBy, slopeNormal} from '#src/lib/materials/filters.ts'
import {frostColors} from '#src/lib/materials/frostColors.ts'

import {amountNode} from '../lib/canvasSurface.ts'
import foilAngles from '../lib/foilAngles.ts'
import glitterLattice from '../lib/glitterLattice.ts'
import imagePatch from '../lib/imagePatch.ts'

/** how the print was frosted: the material’s fields */
export type MicaSnowKnobs = {
  /** how thick the sugary crust stands on the picture’s snow, from none at 0 to fully raised at 1 */
  crust: Amount
  /** how many of the places a flake could lie hold one on the picture’s snow, from none at 0 to all at 1 */
  drift: Amount
  /** how many of the places a flake could lie hold one where the picture shows no snow, from none at 0 to all at 1 */
  dusting: Amount
  /** how much each flake splits the light into a cold color of its own, from white flashes at 0 to fully ice-blue, cyan or violet at 1 */
  fire: Amount
  /** how glossy the clear ice glaze over the rest of the picture is, from matte ink at 0 to a full glaze at 1 */
  glaze: Amount
  /** how large the flakes and the crust are against the size they were made at, which the position is divided by already */
  scale: Amount
}
type Float = Node<'float'>
type Vec2 = Node<'vec2'>

const tau = 2 * Math.PI
const cos30 = Math.cos(Math.PI / 6)
const sin30 = Math.sin(Math.PI / 6)
/** how far apart the mica flakes lie at scale 1, in meters, one at most in each square this wide */
export const flakePitch = 0.0012
/** the flakes’ lattice: a square spans at least 6 pixels, so a flake, about a third of it across, spans two, as a glint only one pixel wide rings dark under temporal antialiasing; the squares double at most 10 times, the coarsest standing for 4¹⁰ flakes */
const spacing = {
  pitch: flakePitch,
  pixelsPerSquare: 6,
  levels: 10,
}
/**
 * How far a flake reaches from the middle of its square, in squares, to the corners of its hexagon, at least and at most, and how far its middle strays from the square’s middle either way.
 * Stretched by up to 1/0.8 across, the largest reaches 0.24 / 0.8 + 0.19 = 0.49 squares out, so no flake is cut at its square’s edge, while they stray far enough that they never line up in rows.
 */
const flakeRadius = [0.14, 0.24] as const
const flakeStray = 0.19
const flakeSquash = 0.2
/** the steepest a flake tilts on the glaze and on the crust’s lumps, in meters per meter, about 17° and 50°: flakes sifted onto snow settle every which way, so they catch lamps from far more directions there, even one high over a viewer who stands square to the work */
export const steepest = [0.3, 1.2] as const
/**
 * How far a single flake’s face may turn from the half vector between the key lamp and the eye and still glint, in radians, about 9°, and how brightly it glints then, against the light a white face square to the lamp gives back diffusely: a square standing for more flakes glints over a cone that much wider, each the fainter, so the glitter keeps its mean brightness from afar.
 * Its glint never shines brighter than `glintPeak`, in linear light, well above white snow but low enough for the temporal antialiasing to settle it without a dark ring round it, which brighter, narrower glints get.
 */
export const glintCone = 0.15
const glintGain = 16
const glintPeak = 2.5
/** how far the picture is blurred to tell where it shows snow, in meters, so the crust follows the snowfields rather than every speck */
export const snowBlur = 0.003
/** how far apart the crust’s lumps lie and how high they stand, in meters, and the same for the sugary grit on them */
export const lumpPitch = 0.0045
const lumpHeight = 0.0005
export const gritPitch = 0.0007
const gritHeight = 0.00016
/** The color of a phase in turns, with smooth peaks between spectral bands: 0.45–0.85 runs from cyan over ice blue to violet. */
const spectrum = (phase: Float) => vec3(0, -0.34, -0.66).add(phase).mul(tau).cos().mul(0.5).add(0.5)
/** The inside of a hexagon of circumradius `radius` with a corner toward +x, negative within it, about its distance from the outline. */
const hexagon = (point: Vec2, radius: Float) => {
  const folded = point.abs()
  return folded.dot(vec2(cos30, sin30)).max(folded.y).sub(radius.mul(cos30))
}
/**
 * The slope of a crust of lumps at `at`, one in each square `pitch` meters wide, `height` meters high at most: each a smooth dome round a point anywhere in its square, at most a square wide in radius, so the squares round the one the point lies in hold every dome that reaches it. Their exact slopes add up where they overlap, and they never line up in rows the way the lattice of a gradient noise shows through its slopes.
 */
const lumpSlope = (at: Vec2, pitch: number, height: number, salt: number) => {
  const square = at.div(pitch)
  const cell = square.floor()
  let slope: Vec2 = vec2(0)
  for (const x of [-1, 0, 1]) {
    for (const y of [-1, 0, 1]) {
      const place = cell.add(vec2(x, y))
      const random = mx_cell_noise_vec3(vec3(place, salt))
      const radius = random.z.mul(0.55).add(0.45)
      const offset = square.sub(place.add(random.xy))
      const inside = offset.dot(offset).div(radius.mul(radius)).oneMinus().max(0)
      // The height (1 − d²/r²)², sloped by −4 (1 − d²/r²) d / r², per square.
      slope = slope.add(offset.mul(inside.mul(-4).div(radius.mul(radius))))
    }
  }
  return slope.mul(height / pitch)
}

/**
 * A winter print frosted like a Victorian Christmas card: wherever the picture shows snow or frost, a sugary crust stands on it, and flakes of mica are sifted thickly onto it, each a little hexagonal plate at a tilt of its own that glints ice-white or cold blue wherever it mirrors the key lamp into the eye. Elsewhere the print lies under a thin, glossy glaze of clear ice, tinted a little cold and dusted with only a few stray flakes.
 *
 * The snow is wherever the softened picture is pale and nearly gray, or pale blue, as snow lies in light and shade. The flakes lie in the lattice the diamond dust’s grains lie in (`lib/glitterLattice.ts`), so from afar each glint is one flake standing for all it covers. Unlike the diamond dust’s grains, a flake doesn’t tilt the shading normal: a facet turned away from the lamps would shade darker than the white snow round it and read as grit. Its tilt only aims its glint, which follows the strongest lamp at the work like the foils do (`lib/foilAngles.ts`) and adds light on top of the physical shading, so it outshines even white snow. The crust’s lumps and grit tilt the normal by exact slopes and fade out before they could shimmer; under a cold sheen, the crust glows faintly at grazing angles like snow does.
 */
export default function paintMicaSnow(material: MeshPhysicalNodeMaterial, surface: CanvasSurface, knobs: MicaSnowKnobs) {
  const {fine, footprint, image, luminance, position} = surface
  const pixel = footprint.div(knobs.scale).toVar('micaSnowPixel')
  // Snow and frost: pale and nearly gray, or pale and bluer, as snow is in the shade, but neither pale skin nor a blue sky. Judged about as the eye sees it, the root of linear light.
  const softened = imagePatch(surface, snowBlur)(uv()).sqrt()
  const brightest = softened.x.max(softened.y).max(softened.z).max(1e-4)
  const chroma = brightest.sub(softened.x.min(softened.y).min(softened.z)).div(brightest)
  const cold = softened.z.sub(softened.x).div(brightest).clamp(0, 0.4)
  const snow = luminanceOf(softened).smoothstep(cold.mul(-0.3).add(0.55), cold.mul(-0.3).add(0.78)).mul(chroma.smoothstep(cold.mul(0.75).add(0.24), cold.mul(0.75).add(0.1))).toVar('micaSnowSnow')
  const crusted = snow.mul(amountNode(knobs.crust)).toVar('micaSnowCrust')
  // The crust’s lumps and the sugary grit on them.
  const crustSlope = lumpSlope(position, lumpPitch, lumpHeight, 0.37).mul(fine(lumpPitch)).add(lumpSlope(position, gritPitch, gritHeight, 5.3).mul(fine(gritPitch))).mul(crusted)
  // A flake: a hexagonal plate, squashed a little as if it lay at a slant, turned its own way.
  const {level, local, random, size} = glitterLattice(position, pixel, spacing, 'micaSnow')
  const placing = random(1)
  const shaping = random(4)
  const lying = random(7)
  const toCenter = local.sub(placing.xy.sub(0.5).mul(flakeStray * 2))
  const turn = shaping.x.mul(tau / 6)
  const turned = vec2(toCenter.x.mul(cos(turn)).add(toCenter.y.mul(sin(turn))), toCenter.y.mul(cos(turn)).sub(toCenter.x.mul(sin(turn))))
  const plate = hexagon(vec2(turned.x.div(shaping.z.mul(-flakeSquash).add(1)), turned.y), placing.z.mul(flakeRadius[1] - flakeRadius[0]).add(flakeRadius[0]))
  const sifted = mix(amountNode(knobs.dusting), amountNode(knobs.drift), snow)
  const flake = insideBy(plate.mul(size), pixel).mul(step(shaping.y, sifted)).toVar('micaSnowFlake')
  // Tilted evenly over a disc of slopes, steeper on the crust’s lumps, and of a cold color of its own.
  const tilt = vec2(cos(lying.x.mul(tau)), sin(lying.x.mul(tau))).mul(lying.y.sqrt().mul(mix(float(steepest[0]), float(steepest[1]), crusted)))
  const tint = spectrum(lying.z.mul(0.4).add(0.45))
  // The glaze tints the picture a little cold; the crust whitens it toward fresh snow.
  const glazed = amountNode(knobs.glaze).mul(crusted.oneMinus()).toVar('micaSnowGlaze')
  const tinted = mix(image, image.mul(color(frostColors.ice)), glazed.mul(0.12))
  const frosted = mix(tinted, color(frostColors.snow).mul(luminance.mul(0.25).add(0.75)), crusted.mul(0.3))
  // A flake glints where its face turns halfway between the key lamp and the eye; its tilted face’s normal leans against the slope.
  const {facing, half, level: keyLevel} = foilAngles(surface.view)
  const spread = level.mul(0.5).add(1).pow2()
  const aligned = vec3(tilt.negate(), 1).normalize().dot(half).oneMinus().div(spread.mul(1 - Math.cos(glintCone))).oneMinus().clamp()
  const glint = aligned.mul(aligned).div(spread).mul(flake).mul(facing).mul(keyLevel).mul(glintGain / Math.PI).min(glintPeak)
  material.colorNode = mix(frosted, frosted.mul(0.9).add(0.1), flake)
  material.emissiveNode = mix(vec3(1), tint, amountNode(knobs.fire)).mul(glint)
  material.normalNode = slopeNormal(crustSlope)
  // The flakes are as rough as what they lie on under the room’s light, which would otherwise draw their lattice as rows of glossy dots across every highlight.
  material.roughnessNode = mix(float(0.5), float(0.9), crusted)
  material.specularColorNode = mix(vec3(1), tint.mul(1.6).min(1), flake.mul(knobs.fire))
  material.sheenNode = crusted.mul(flake.oneMinus()).mul(0.3)
  material.sheenColor.set(frostColors.glow)
  material.sheenRoughness = 0.5
  // The glaze lies under the flakes, which were sifted on as it set.
  material.clearcoatNode = glazed.mul(flake.oneMinus())
  material.clearcoatRoughness = 0.06
}
