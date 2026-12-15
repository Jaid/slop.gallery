import type {Amount, CanvasSurface} from './canvasSurface.ts'
import type {GhostTexture} from './ghostTexture.ts'
import type {Node, NodeMaterial} from 'three/webgpu'

import {color, float, floor, fract, int, log2, luminance, mix, mx_cell_noise_float, mx_fractal_noise_float, mx_noise_float, output, sin, sRGBTransferEOTF, sRGBTransferOETF, step, texture, time, uv, vec2, vec3, vec4} from 'three/tsl'

import {amountNode} from './canvasSurface.ts'
import {ghostFloor} from './ghostMap.ts'

/** a color a material paints with: one of its fields, packed sRGB, or an editor’s uniform of it, in linear light */
export type Tone = Node<'color'> | Vec3 | number
/** a color correction as an image editor makes one, see {@link correct}, and where on the picture it applies */
export type ApparitionCorrection = {
  /** the level that turns black, the levels over it stretching up to white, 0 for none */
  blackPoint: Amount
  /** how many times as bright, 1 for as bright */
  brightness: Amount
  /** how many times as contrasty round the middle gray, 1 for as contrasty, 0 for flat gray */
  contrast: Amount
  /** how much of it applies only round the ghosts, 0 for the whole picture alike, 1 for nowhere else */
  focus: Amount
  /** the gamma the midtones are bent by: over 1 lighter, under 1 darker */
  gamma: Amount
  /** how much of it the ghosts’ own light takes on, 0 for none, so they glow over the corrected picture as they are, 1 for all of it, ghosts and all */
  ghosts: Amount
  /** how many times as saturated, 1 for as saturated, 0 for gray */
  saturation: Amount
  /** how far past the ghosts the area round them reaches, in meters, which the correction’s `focus` keeps to */
  spread: Amount
}
/** how a work’s ghosts show: the haunted material’s fields, or an editor’s sliders */
export type ApparitionKnobs = {
  /** the stronger color of the glow round each ghost, which its own glow turns toward over a bright picture */
  auraColor: Tone
  /** how the ghosts breathe while they show: their glow by `depth`, a share of it, and to and fro by `waver` meters, as if seen through rising air */
  breath: {
    depth: Amount
    waver: Amount
  }
  /** how the ghosts gather out of a cloud as they appear: while unformed, they are blurred over `blur`, swirl as far as `reach` at `swirl` times its pace and hang `rise` below where they form, in meters */
  condense: {
    blur: Amount
    reach: Amount
    rise: Amount
    swirl: Amount
  }
  /** the color correction the whole picture takes on as the ghosts show, or only the area round them as far as its `focus` keeps to it, and their own light as far as its `ghosts` has it */
  correction: ApparitionCorrection
  /** how brightly the ghosts glow past their outlines, in multiples of the aura color */
  ghostAura: Amount
  /** the color the ghosts glow in */
  ghostColor: Tone
  /** how far a bright picture deepens the veil behind a ghost toward 85%, turns its glow toward the aura color and darkens a thin rim round it, so pale ghosts stand out on it as on a dark one, 0 for not at all */
  ghostContrast: Amount
  /** how brightly the ghosts glow where the ghost map is white, in multiples of their color */
  ghostGlow: Amount
  /** how much brighter the brightest parts of a ghost glow, mostly its face and hands: up to 1 + 3 times this */
  ghostRadiance: Amount
  /** how much of what lies behind a ghost it hides where it shows the most, 0 for nothing */
  ghostVeil: Amount
  /** how the ghosts’ signal breaks up now and then: once at a random moment of most periods of `every` seconds, bands of them tear sideways by up to `tear` meters, and the picture right round them by `spill` of that */
  glitch: {
    every: Amount
    spill: Amount
    tear: Amount
  }
  /** the slant, the sine of the angle between the line of sight and the print’s normal, at which the ghosts begin to show */
  revealFrom: Amount
  /** the slant at which they show fully */
  revealTo: Amount
  /** how the ghosts smoke: their faint parts flow by up to `flow` meters along noise rising at `speed` meters a second, their faces and hands holding still, and plumes `plume` times their color rise off them, still bright `rise` meters above what they rise off */
  smoke: {
    flow: Amount
    plume: Amount
    rise: Amount
    speed: Amount
  }
}

type Float = Node<'float'>
type Vec2 = Node<'vec2'>
type Vec3 = Node<'vec3'>

/** A color in linear light as a node in display space, as an image editor corrects it, and back. */
const toDisplay = (linearColor: Vec3) => sRGBTransferOETF(linearColor) as Vec3
const toLinear = (displayed: Vec3) => sRGBTransferEOTF(displayed) as Vec3
/**
 * Corrects `displayed`, a color in display space, as an image editor does, in this order: its levels from `blackPoint` up, `brightness` times as bright, its midtones bent by `gamma`, which picks the level that lands on the middle gray, `contrast` times as contrasty round it and `saturation` times as saturated.
 * The contrast follows an S-curve, which keeps black and white where they are, so a bright picture doesn’t clip; whatever glows brighter than white keeps its excess.
 */
function correct(displayed: Vec3, {blackPoint, brightness, contrast, gamma, saturation}: ApparitionCorrection): Vec3 {
  const black = amountNode(blackPoint)
  const leveled = displayed.sub(black).div(black.oneMinus().max(0.01)).max(0).mul(amountNode(brightness))
  const bent = leveled.pow(vec3(amountNode(gamma).max(0.01).reciprocal()))
  // x^k / (x^k + (1 − x)^k): its slope k at the middle gray, black and white fixed
  const within = bent.clamp(0.0001, 0.9999)
  const steepness = vec3(amountNode(contrast))
  const raised = within.pow(steepness)
  const curved = raised.div(raised.add(within.oneMinus().pow(steepness))).add(bent.sub(1).max(0))
  return mix(luminance(curved), curved, amountNode(saturation)).max(0)
}
/** A tone as a node in linear light. */
const linear = (tone: Tone): Vec3 => (typeof tone === 'number' ? color(tone) : tone).rgb

/**
 * Lets the ghosts of a ghost map (`node` of `ghosts`, its levels in red) appear over the picture `map`, which it shows in `material` as a flat work does, once the print is seen at a slant: from none head-on, they rise as the line of sight leaves the print’s normal, from `revealFrom` to `revealTo`, gathering out of a swirling cloud of smoke as they do and loosening into it again as the viewer steps back in front. Each veils what lies behind it and glows, both as strongly as the map draws it, so its face, its sheet and its wisps show as the map’s grays do, and over a bright picture as clearly as over a dark one. They are light the work emits, which the room’s light doesn’t dim. As they show, the picture takes on a `correction` of its colors if the work has any (`present` of `ghosts`), which its `focus` may keep to the area round them and the ghosts’ own light takes on as far as its `ghosts` has it.
 * They waver and their glow breathes, each ghost at its own pace, which it takes from where on the print it is; their wisps flow upward like smoke with plumes rising off them, and now and then their signal breaks up for a moment, bands of them and of the picture right round them tearing sideways under scanlines.
 * Lengths are in meters on the print, so every effect is as large on every work; whatever moves follows `clock`, TSL’s `time` unless an editor runs one of its own.
 * Returns `coverage`, how much of the ghosts shows at each point, 0 to 1, their plumes and aura included, as they waver, smoke, gather and reveal, for an editor to show them alone.
 */
export default function paintApparitions(material: NodeMaterial, {map, position: p, uvPerMeter, view}: CanvasSurface, {node: ghosts, present}: Pick<GhostTexture, 'node' | 'present'>, knobs: ApparitionKnobs, clock: Float = time) {
  const {breath, condense, correction, glitch, smoke} = knobs
  const t = clock
  const toUv = (meters: Vec2) => meters.mul(uvPerMeter)
  // the ghost map’s texels per meter on the print, so a blur of a length is as wide on every work, whatever the size of its map
  const texelsPerMeter = float((ghosts.size(int(0)) as Node<'uvec2'>).x).mul(uvPerMeter.x)
  /** the ghost map’s level at `at` over its faintest mist, blurred over about `blur` meters if given, by the level of its mipmaps whose texels are that wide */
  const levelAt = (at: Vec2, blur?: Amount): Float => {
    const sampled = blur === undefined ? ghosts.sample(at) : ghosts.sample(at).bias(log2(amountNode(blur).mul(texelsPerMeter).max(1)))
    return sampled.r.sub(ghostFloor).div(1 - ghostFloor).clamp()
  }
  const base = uv()
  const reveal = view.xy.length().smoothstep(amountNode(knobs.revealFrom), amountNode(knobs.revealTo)).toVar('reveal')
  const unformed = reveal.oneMinus()
  // Breath: a waver of a few millimeters, as if seen through rising air, and the glow breathing, each ghost at its own pace.
  const air = vec3(p.div(0.12), t.mul(0.15))
  const waver = vec2(mx_noise_float(air), mx_noise_float(air.add(vec3(7.3, 3.1, 0)))).mul(amountNode(breath.waver))
  const depth = amountNode(breath.depth)
  const breathing = sin(t.mul(1.4).add(mx_noise_float(p.mul(1.3)).mul(6))).mul(depth.div(2)).add(depth.div(2).oneMinus())
  // Glitch: a burst of 0.12–0.47 s at a random moment of most periods, in which bands 0.8–3.8 cm high tear sideways, rolled anew 18 times a second.
  const period = amountNode(glitch.every)
  const cycle = floor(t.div(period))
  const into = t.sub(cycle.mul(period))
  const roll = (seed: Float, salt: number) => mx_cell_noise_float(vec3(seed, salt, 17))
  const start = roll(cycle, 1).mul(period.sub(0.6).max(0))
  const burst = step(start, into).mul(step(into, start.add(roll(cycle, 2).mul(0.35).add(0.12)))).mul(step(0.15, roll(cycle, 3))).toVar('glitchBurst')
  const tick = floor(t.mul(18))
  const band = floor(p.y.div(roll(tick, 4).mul(0.03).add(0.008)))
  const torn = step(0.55, mx_cell_noise_float(vec3(band, tick, 5)))
  const tear = vec2(mx_cell_noise_float(vec3(band, tick, 6)).sub(0.5).mul(2).mul(amountNode(glitch.tear)).mul(torn).mul(burst), 0)
  // Smoke: the faint parts of a ghost flow along noise rising at `speed`, its faces and hands, where the blurred map is bright, holding still.
  const rising = p.sub(vec2(0, t.mul(amountNode(smoke.speed))))
  const presence = levelAt(base.add(toUv(waver)), 0.02)
  const flowAt = vec3(rising.div(0.07), t.mul(0.2))
  const flow = vec2(mx_fractal_noise_float(flowAt, 3), mx_fractal_noise_float(flowAt.add(vec3(5.2, 1.3, 0)), 3)).mul(amountNode(smoke.flow)).mul(presence.oneMinus())
  const ghostUv = base.add(toUv(waver.add(flow).add(tear))).toVar('ghostUv')
  const level = levelAt(ghostUv).toVar('ghostLevel')
  // Condensing: while the ghosts are unformed they are a cloud, the map blurred over `blur`, swirled by `reach` and hanging `rise` below them, thick and thin like smoke, which gathers into them as they reveal.
  const swirlPace = amountNode(condense.swirl)
  const swirlAt = vec3(p.div(0.09), t.mul(swirlPace))
  const swirl = vec2(mx_fractal_noise_float(swirlAt, 2), mx_fractal_noise_float(swirlAt.add(vec3(4.4, 2.7, 0)), 2)).mul(amountNode(condense.reach))
  const gathering = ghostUv.add(toUv(swirl.sub(vec2(0, amountNode(condense.rise))).mul(unformed)))
  const smokiness = mx_fractal_noise_float(vec3(p.div(0.05), t.mul(swirlPace).add(11)), 3).smoothstep(-0.35, 0.45).mul(1.6)
  const cloud = mix(1, smokiness, unformed.smoothstep(0, 0.6)).toVar('cloud')
  const seen = levelAt(gathering, amountNode(condense.blur).mul(unformed)).mul(cloud).mul(reveal.smoothstep(0, 0.45)).mul(mix(0.55, 1, reveal)).toVar('apparition')
  // Smoke’s plumes: what a ghost holds `rise` to three times as far below rises to here, ever blurrier, broken up by rising noise.
  const rise = amountNode(smoke.rise)
  let plumes: Float = float(0)
  for (const index of [1, 2, 3]) {
    const sway = vec2(mx_noise_float(vec3(p.div(0.1), t.mul(0.3).add(index))).mul(0.01 * index), 0)
    const below = levelAt(ghostUv.add(toUv(sway.sub(vec2(0, rise.mul(index))))), rise.mul(0.3 * index))
    const broken = mx_fractal_noise_float(vec3(rising.div(0.05).add(index * 3.1), t.mul(0.25)), 3).smoothstep(-0.05, 0.45)
    plumes = plumes.add(below.mul(broken).mul(0.55 ** index))
  }
  const plume = plumes.mul(amountNode(smoke.plume)).mul(level.oneMinus())
  const aura = levelAt(ghostUv, 0.035).mul(amountNode(knobs.ghostAura)).mul(level.oneMinus())
  const scanlines = step(0.5, fract(p.y.div(0.004).add(t.mul(3)))).mul(burst).mul(0.45).oneMinus()
  const pulse = breathing.mul(scanlines).toVar('pulse')
  const glowing = seen.mul(pulse)
  // The picture, which tears along with a ghost right round it while the signal breaks up.
  const nearGhost = levelAt(ghostUv, 0.05).smoothstep(0, 0.2)
  material.colorNode = texture(map, base.add(toUv(tear.mul(amountNode(glitch.spill)).mul(nearGhost).mul(reveal))))
  const shown = (material.outputNode ?? output) as Node<'vec4'>
  const picture = shown.rgb.toVar('picture')
  // Over a bright picture, contrast deepens the veil, tints the glow toward the aura’s stronger color rather than white and darkens a thin rim round each ghost, so pale ghosts still stand out.
  const ghostColor = linear(knobs.ghostColor)
  const auraColor = linear(knobs.auraColor)
  const brightness = luminance(picture).smoothstep(0.12, 0.55).mul(amountNode(knobs.ghostContrast)).toVar('brightness')
  const tint = mix(ghostColor, auraColor, brightness.mul(0.7))
  const rim = levelAt(ghostUv, 0.015).sub(level).max(0).mul(brightness).mul(reveal).mul(1.5).clamp(0, 0.8)
  // The map’s grays are drawn in sRGB, so the glow rises with them as their light does; the brightest parts may glow brighter still.
  const radiance = seen.smoothstep(0.6, 1).mul(amountNode(knobs.ghostRadiance)).mul(3).add(1)
  const light = tint.mul(amountNode(knobs.ghostGlow)).mul(glowing.max(0).pow(2.2)).mul(radiance)
  const wisps = ghostColor.mul(plume.mul(0.8)).add(auraColor.mul(aura)).mul(reveal).mul(pulse)
  const coverage = glowing.add(plume.mul(0.5).add(aura.mul(0.3)).mul(reveal)).clamp()
  const veil = mix(amountNode(knobs.ghostVeil), 0.85, brightness)
  const behind = picture.mul(coverage.mul(veil).oneMinus()).mul(rim.oneMinus())
  const glow = light.add(wisps)
  // The color correction as the ghosts show: `focus` of it only over the area round them, the map blurred over `spread`, wherever it draws more than its faintest mist, which gathers along with them, and the rest over the whole picture alike. The ghosts glow over the corrected picture as they are, or take on `ghosts` of it themselves, corrected along with it.
  const area = levelAt(gathering, amountNode(correction.spread).add(amountNode(condense.blur).mul(unformed))).mul(cloud).smoothstep(0, 0.15)
  const amount = reveal.mul(present).mul(mix(1, area, amountNode(correction.focus))).toVar('correction')
  const corrected = (displayed: Vec3) => toLinear(mix(displayed, correct(displayed, correction), amount))
  const over = corrected(toDisplay(behind)).add(glow)
  const along = corrected(toDisplay(behind.add(glow)))
  material.outputNode = vec4(mix(over, along, amountNode(correction.ghosts)), shown.a)
  return {coverage}
}
