import type OrbContents from '#src/orbs/base/OrbContents.ts'
import type {RingMatter} from '#src/portal_rings/index.ts'
import type {ColorSide} from '../../rendering/screenWarp.ts'
import type {ArtworkCrop} from '../artworkCrop.ts'
import type {AvatarBlend} from './feel.ts'
import type {LastSignal} from './lastSignal.ts'
import type {MomentRings} from './portalRings.ts'
import type {BufferGeometry, Node, Texture, TextureNode} from 'three/webgpu'

import {lerp} from 'math'
import {asin, atan, cameraFar, cameraNear, cameraPosition, cameraProjectionMatrix, cameraProjectionMatrixInverse, cameraViewMatrix, cameraWorldMatrix, cos, cross, dot, exp, float, Fn, fwidth, log, max, min, mix, modelWorldMatrix, mx_fractal_noise_float, mx_noise_float, perspectiveDepthToViewZ, positionGeometry, positionView, rotate, screenSize, screenUV, select, sin, smoothstep, step, texture, uniform, uv, vec2, vec3, vec4, viewportSharedTexture} from 'three/tsl'
import {CircleGeometry, Color, ConstNode, CustomBlending, DataTexture, DepthTexture, Group, Matrix4, Mesh, MeshBasicNodeMaterial, NodeUpdateType, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, SRGBColorSpace, Vector2, Vector3, Vector4, ViewportDepthTextureNode, ZeroFactor} from 'three/webgpu'

import {bell, glowReach, handover, plainShockwaveSpeed, shockwaveLifetime} from '#src/portal_rings/lib/ringNodes.ts'
import {ringMoments} from '#src/portal_rings/moments.ts'

import {warpedScreenUV} from '../../rendering/screenWarp.ts'
import SharedViewportDepthNode from '../../rendering/SharedViewportDepthNode.ts'
import TransparentSpriteOutputsNode from '../../rendering/TransparentSpriteOutputsNode.ts'
import {cropSquare} from '../artworkCrop.ts'
import {backdrop} from './Backdrop.ts'
import {coolingLength, dissolveGrowth, dissolveStart} from './beat.ts'
import {drawOrder} from './drawOrder.ts'
import {avatarBlends} from './feel.ts'
import {signalLight, signalScreen} from './lastSignalNodes.ts'
import {momentRings} from './portalRings.ts'
import RingGrains from './RingGrains.ts'

/** how far the quad reaches from the portal’s middle, in radii of its disc, for the halo, the lens and the shockwaves */
const reach = glowReach
/** how far the filling paints the disc from the portal’s middle, in radii of the disc: past where the disc itself fades out, so beyond it, the disc only shows the lens, which the filling and the disc paint alike */
const fillingReach = 1.05
/** how far the ball of an orb’s contents reaches in the disc’s picture, as a share of the disc, so all of it shows within the disc’s fading rim, the vortex round it */
const ballReach = 0.85
/** how many straight edges the filling’s patch has round its middle */
const fillingSegments = 64
/** how far in front of the portal something has to stand to hide it entirely, in meters, so whatever passes through its plane fades in front of it instead of cutting a hard line */
const hiddenOver = 0.04
/** how far behind the portal its lens bends the view fully, in meters: the nearer to it, the less, as light has less of a way to stray on, so the floor under it doesn’t fold where it passes below */
const bentFrom = 0.8
/** how clear a stirred image used to be by the time its first drops came through the vortex enough to see, where its clarity starts now */
const firstDrops = 0.28
/** how clear a stirred image is by the time its first drops have faded in, so none of it shows at a clarity of 0 */
const dropsFade = 0.06
/** what the portal shows before any ingredient’s image is ready, in the same color space as the artworks, which share its shader */
const blank = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
blank.colorSpace = SRGBColorSpace
blank.needsUpdate = true
/** The luma of a color, weighing its channels as image editors blend by luminosity. */
const luma = (color: Node<'vec3'>) => dot(color, vec3(0.3, 0.59, 0.11))
/**
 * The image `layer` over the vortex `base` in the blend of {@link avatarBlends} at the index `mode`, as image editors blend a layer: normal shows the image as it is, multiply darkens the vortex by it, screen lightens it by it, overlay deepens the vortex’s contrast in the image’s colors and luminosity keeps the vortex’s hue and chroma at the image’s luma, clipped back into gamut as the W3C’s compositing spec has it.
 */
function blended(base: Node<'vec3'>, layer: Node<'vec3'>, mode: Node<'float'>) {
  const multiply = base.mul(layer)
  const screen = base.add(layer).sub(multiply)
  const overlay = mix(multiply.mul(2), screen.mul(2).sub(1), step(0.5, base))
  const target = luma(layer).clamp(0, 1)
  const shifted = base.add(target.sub(luma(base))).toVar('portalAvatarShifted')
  const lowest = min(shifted.x, min(shifted.y, shifted.z))
  const highest = max(shifted.x, max(shifted.y, shifted.z))
  const lifted = select(lowest.lessThan(0), shifted.sub(target).mul(target).div(max(target.sub(lowest), 1e-4)).add(target), shifted)
  const luminosity = select(highest.greaterThan(1), lifted.sub(target).mul(float(1).sub(target)).div(max(highest.sub(target), 1e-4)).add(target), lifted)
  const blends: Record<AvatarBlend, Node<'vec3'>> = {
    normal: layer,
    multiply,
    screen,
    overlay,
    luminosity,
  }
  let chosen = blends.normal
  for (const [index, blend] of avatarBlends.entries()) {
    if (blend !== 'normal') {
      chosen = select(mode.equal(index), blends[blend], chosen)
    }
  }
  return chosen
}
/** The box of something the lens leaves where it is, see `held` of {@link PortalCore}. */
const spared = () => ({
  extent: uniform(new Vector3),
  toLocal: uniform(new Matrix4),
})

/** Each image has its own square, even while several marble together. Only the portal’s UVs change, never the texture the work shares with it. */
export class PortalImage {
  readonly image: TextureNode = texture(blank)
  /** center and size in UVs, whose Y runs up unlike the crop’s */
  readonly region = uniform(new Vector4(0.5, 0.5, 1, 1))
  private crop?: ArtworkCrop
  private room = 0

  /** Shows the image `source` in the square about its `crop`, opened out by the share `room` of the way toward the largest inscribed circle, or in its middle square without a crop. */
  show(source?: Texture<{
    height: number
    width: number
  }>, crop?: ArtworkCrop, room = 0) {
    const shown = source ?? blank
    if (this.image.value === shown && this.crop === crop && this.room === room) {
      return
    }
    this.image.value = shown
    this.crop = crop
    this.room = room
    // Leave room for the distorted rim before fitting the square against the image’s edges. The collection keeps the literal crop.
    const avatar = crop && {
      ...crop,
      radius: lerp(crop.radius, 1, room),
    }
    const {width, height} = shown.image
    const {left, top, side} = cropSquare(shown.image, avatar)
    this.region.value.set((left + side / 2) / width, 1 - (top + side / 2) / height, side / width, side / height)
  }
}

/** A round patch of the portal’s quad about its middle, whose straight edges reach `share` of the way to the quad’s edges at their nearest, laid out like the quad, so the same nodes place and paint both. */
const roundPatch = (share: number) => {
  const patch = new CircleGeometry(share / Math.cos(Math.PI / fillingSegments), fillingSegments)
  const position = patch.getAttribute('position')
  const layout = patch.getAttribute('uv')
  for (let index = 0; index < position.count; index++) {
    layout.setXY(index, position.getX(index) / 2 + 0.5, position.getY(index) / 2 + 0.5)
  }
  return patch
}
/** the colors a portal glows in */
export type PortalPalette = {
  /** the deep middle of the disc */
  core: Color
  /** the hot ring around the disc and the brightest sparks */
  rim: Color
  /** the vortex and the halo */
  swirl: Color
}

/**
 * The glowing heart of a fusion: a disc of swirling energy that always faces the camera, so it reads as a ball from every side, with a hot, wobbling rim, a corona of rays, the shockwaves it sends out and the view around it bent toward it like light around a star.
 * Filling it, the image of an ingredient is stirred out of the vortex like paint and stirred back into it, bulging like the inside of a ball, shimmering, wavy and split into its colors while it is half there. The result instead swells out of the middle spherized, as if wrapped round a ball, which unrolls flat as it comes clear, and shrinks back into it the same way.
 * An orb among the ingredients shows no image: its contents fill the disc in its stead, the ball they are, nearly as big as the disc and seen from wherever the camera stands, the vortex showing through where they are thin, stirred out of it and back into it like an image, and marbled with the images through the confluence.
 *
 * It is two quads at the group’s origin: the disc and the lens blend over the scene, the glow adds onto it. The same two quads play Last Signal as a successful portal vanishes, the disc drawing the collapsing screen and the glow the beam and the last white dot.
 * A portal showing the contents of an orb has a third part between them, the filling: a round patch of the disc’s quad that paints the disc with the contents in its picture, march and all, while the disc leaves out the pixels it paints ({@link filled}), so every pixel is painted once; beyond the disc’s own fade, both paint the same lens, so no seam shows. It is a material of its own, so the disc of every portal stays the same pipeline and only the filling compiles for its orb’s contents, and it covers no pixel while they don’t show, so no other frame pays for their march.
 * The shockwaves of the fusion’s moments, like the one greeting the landing beat, are portal rings of their own, those the game has every portal draw unless told others, the only ones its glow compiles, each running the way the feel has its moment’s run and as long-lived. A linked ring scales with the disc. Other rings run out from its radius at emission, so the glow can reach beyond the shrinking disc and outlive it. It draws one at a time: one the next takes over before it has died away by itself dies away its own way over a last moment before, instead of popping away.
 */
export default class PortalCore extends Group {
  /** the contents of an orb that fill the disc in the stead of that ingredient’s image, if it shows any */
  readonly contents?: OrbContents
  /** the boxes around the solid things in orbit, which the lens spares, showing the {@link backdrop} where it would show them a second time: from the world into the space whose middle is that of the box, and how far it reaches from there, 0 for none */
  readonly held = [spared(), spared()]
  /** the image the disc shows, swapped for each of the images */
  readonly image = new PortalImage
  /** the images of up to four ingredients, which the confluence marbles together */
  readonly ingredients: ReadonlyArray<PortalImage>
  readonly uniforms = {
    /** how the avatar mixes with the vortex below full opacity, by its index in `avatarBlends`, 0 for the result or an orb’s contents */
    avatarBlend: uniform(0),
    /** how far the avatar fades inward from its rim, as a share of its own radius */
    avatarFeather: uniform(0.2),
    /** how fully the avatar covers the vortex, 0–1, 1 for the result or an orb’s contents */
    avatarOpacity: uniform(1),
    /** how far the current avatar reaches in radii of the disc, 1 for the result or an orb’s contents */
    avatarReach: uniform(1),
    /** how clearly the image shows, from 0, lost in the vortex, to 1 */
    clarity: uniform(0),
    /** seconds the portal is open, which drives its turbulence */
    clock: uniform(0),
    /** which of the ingredients the confluence marbles pours the contents of an orb into its arms instead of an image, by its place among them counting from 0; −1 for none */
    contentsArm: uniform(-1),
    /** the horizontal direction the contents of an orb face, in the world: out of the wall the portal opened in front of */
    contentsFront: uniform(new Vector3(0, 0, 1)),
    core: uniform(new Color),
    /** how far out the image has crystallized out of the confluence, in radii of the disc */
    crystal: uniform(0),
    /** how many of the ingredients’ images the confluence marbles */
    ingredientCount: uniform(2),
    /** how strongly the confluence shows, 0–1 */
    marble: uniform(0),
    /** how strongly the whole portal glows, about 1 while it brews */
    energy: uniform(0),
    /** 1 while the filling paints the middle of the disc, with the contents of an orb in its picture, where the disc leaves its pixels out; 0 while the disc paints all of itself, see {@link filled} */
    filled: uniform(0),
    /** a white blaze over the middle, for the moment the result flips out */
    flash: uniform(0),
    /** how far the rim flares up thick and white-hot, 0–1 */
    flare: uniform(0),
    /** how strongly it bends the view around it, 0–1 */
    lens: uniform(1),
    /** how far the vortex has turned, in radians */
    phase: uniform(0),
    /** seconds since the last shockwave left the rim */
    pulse: uniform(10),
    /** seconds that shockwave lives by itself: its portal ring’s lifetime, as much longer or shorter as its moment’s life has it */
    pulseLife: uniform(shockwaveLifetime),
    /** seconds after that shockwave left the rim that the next one takes over from it, over the last {@link handover} of which it dies away its own way, or far more than it lives if the portal foresees none to */
    pulseUntil: uniform(1e4),
    /** how bright that shockwave is */
    pulseStrength: uniform(0),
    /** whether that shockwave is a beat’s, which leaves the rim thinner and cools from white light to the swirl’s color as it widens and dissolves in the air, 0–1 */
    pulseBeat: uniform(0),
    /** which of the fusion’s moments that shockwave belongs to, by its place in `ringMoments` counting from 1, whose portal ring draws it its own way; 0 for one like any other */
    pulseMoment: uniform(0),
    /** the radius in meters of the disc that shockwave leaves, as the disc was the moment it left the rim, however it swelled, shrank or vanished since */
    waveRadius: uniform(0),
    /** how much bigger or smaller than by itself that shockwave is drawn about the portal’s middle, as it runs its moment’s way from its start radius to its end radius, so it keeps its proportions to the circle its body lies on (see `travel` of `PortalRing`): the glow reaches out for its circle while it shows if that is bigger than the disc is now, and its portal ring’s parts that are a size in meters scale along */
    waveZoom: uniform(1),
    /** how fast that shockwave runs out by itself, in radii of its own circle per second, to run its own way in as long as its moment’s way takes (see `travel` of `PortalRing`) */
    shockwaveSpeed: uniform(plainShockwaveSpeed),
    /** the disc’s radius in meters, the delivered disc’s during Last Signal, 0 once it has gone */
    radius: uniform(0),
    rim: uniform(new Color),
    /** Last Signal’s progress through the vanish, horizontal and vertical deflection and the charge of the last dot */
    signal: uniform(new Vector4(0, 1, 1, 0)),
    /** shares of the quads still in use as the beam narrows */
    crop: uniform(new Vector2(1, 1)),
    /** 1 while the image surfaces, 0 while it sinks back, which sets the way it is stirred */
    surfacing: uniform(1),
    /** how hard an ingredient’s image is stirred while it is half there, as a share of the usual: wound up about 105° at the rim, 220° halfway in and 475° near the middle as its first drops come through the vortex, and unwound as it surfaces */
    stirStrength: uniform(1),
    /** 1 while the disc shows the result, which comes and goes spherized instead of stirred */
    spherical: uniform(0),
    /** how far the image and the view bent around the disc split into their colors, 1 for a beat’s */
    split: uniform(0),
    swirl: uniform(new Color),
    /** radians the image is turned back from upright as it whips around along with the vortex, which the phase carries, see `twistAt` */
    twist: uniform(0),
    /** how far the image is magnified, as a share */
    zoom: uniform(0),
  }

  private readonly depth: ViewportDepthTextureNode
  private readonly disc: Mesh<PlaneGeometry, MeshBasicNodeMaterial>
  /** what paints the disc’s picture with the orb’s contents in it, over the disc, while they show */
  private readonly filling?: Mesh<BufferGeometry, MeshBasicNodeMaterial>
  /** whether the filling has drawn, which it does at a scale of 0 from the portal’s first frame on, once its pipeline compiled */
  private fillingDrawn = false
  private readonly glow: Mesh<PlaneGeometry, MeshBasicNodeMaterial>
  /** the swarms of the portal rings that have any, each with the moments its ring draws, by their places in `ringMoments` counting from 1 */
  private readonly swarms: Array<readonly [RingGrains, ReadonlyArray<number>]> = []

  /** A portal drawing the portal rings of `rings` at their moments, which shows the `contents` of an orb in the stead of that ingredient’s image, if given any. */
  constructor(rings: Readonly<MomentRings> = momentRings, contents?: OrbContents) {
    super()
    this.name = 'fusion-portal'
    this.contents = contents
    const {clarity, clock, core, energy, flare, flash, lens, phase, pulse, pulseBeat, pulseLife, pulseMoment, pulseStrength, pulseUntil, radius, rim, shockwaveSpeed, spherical, split: splitting, stirStrength, surfacing, swirl, twist, waveRadius, waveZoom, zoom} = this.uniforms
    this.ingredients = Array.from({length: 4}, () => new PortalImage)
    const {contentsArm, filled} = this.uniforms
    const geometry = new PlaneGeometry(2, 2)
    // Facing the camera: the corners lie along its right and up in the world, which the group is only shifted from.
    const right = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz
    const upward = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz
    const {crop, signal} = this.uniforms
    const closing = signal.x.greaterThan(0)
    const corner = right.mul(positionGeometry.x.mul(crop.x)).add(upward.mul(positionGeometry.y.mul(crop.y)))
    // in radii of the disc, from its middle
    const p = uv().sub(0.5).mul(2 * reach).mul(crop).toVar('portalPoint')
    // The picture zooms back a little behind the scanlines. The screen and beam themselves stay in the delivered disc’s coordinates.
    const distance = p.length()
    const rho = distance.div(float(1).sub(signal.x.pow2()).max(0.001)).toVar('portalDistance')
    const angle = atan(p.y, p.x).toVar('portalAngle')
    // The vortex winds tighter toward the middle.
    const swirled = angle.add(float(2.4).div(rho.add(0.3))).sub(phase).toVar('portalSwirl')
    const swirlPoint = vec2(cos(swirled), sin(swirled)).mul(rho)
    const turbulence = mx_fractal_noise_float(vec3(swirlPoint.mul(2.3), clock.mul(0.4)), 3).mul(0.5).add(0.5)
    const arms = sin(swirled.mul(3).add(log(rho.add(0.05)).mul(4.5)).sub(clock.mul(2.2))).mul(0.5).add(0.5)
    const vortex = turbulence.mul(0.65).add(arms.mul(0.45)).clamp(0, 1).toVar('portalVortex')
    // Dark and deep in the middle, where the images surface; the swirl burns brightest toward the rim.
    const bright = vortex.pow(1.6).mul(smoothstep(0, 1, rho).mul(0.75).add(0.25))
    const swirlColor = mix(core, swirl, bright).mul(energy.mul(0.9).add(0.25)).add(swirl.mul(bright.pow(3)).mul(energy).mul(1.2))
    // The image’s square covers the disc. It bulges like the inside of a ball, ever more squeezed, dragged along by the vortex, rippling and split into its colors toward the rim.
    const stirring = float(1).sub(spherical)
    // A stirred image’s first drops come through the vortex as soon as it is any clear, fading in, instead of lying too deep in it to show over the first quarter of its clarity; the result’s ball swells out its own way.
    const unclear = float(1).sub(clarity).mul(stirring.mul(-firstDrops).add(1))
    const emerging = mix(smoothstep(0, dropsFade, clarity), float(1), spherical)
    const outward = rho.min(1).toVar('portalOutward')
    const rimward = outward.pow(3)
    // The result is spherized while it is half there: wrapped round a ball, its middle blown up and its edges squeezed toward the rim, the more the less clear it is, until it unrolls flat.
    const spherize = unclear.pow(1.2).mul(spherical)
    const wrapped = mix(rho, asin(outward).mul(2 / Math.PI), spherize).pow(spherize.mul(3.5).add(1))
    // Magnified, an ingredient’s image punches in.
    const spherized = mix(p.div(zoom.add(1)), p.div(max(rho, 0.001)).mul(wrapped), spherical)
    const bulged = spherized.mul(rimward.mul(0.2).add(0.8))
    // While an ingredient’s image is half there, it is stirred like paint: the stirring winds it up around its middle, ever tighter, one way round as it sinks and the other as it surfaces, so its streaks gather into the picture.
    const stir = unclear.pow(1.3).mul(stirStrength.mul(2.6)).div(rho.mul(rho).add(0.08).pow(0.75)).mul(surfacing.mul(2).sub(1)).mul(stirring)
    const bend = stir.add(sin(clock.mul(1.7).add(rho.mul(5))).mul(0.06)).sub(rimward.mul(sin(clock.mul(1.3)).mul(0.08).add(0.3)))
    // Whipping ahead along with the vortex, it turns the same way.
    const turned = rotate(bulged, bend.sub(twist)) as unknown as Node<'vec2'>
    const ripple = vec2(sin(turned.y.mul(8).add(clock.mul(3.1))), sin(turned.x.mul(7).sub(clock.mul(2.7)))).mul(outward.mul(outward).mul(0.04).add(0.018))
    /** where the point lay before the stirring, which carries the image and what is poured into it along */
    const still = rotate(p, stir) as unknown as Node<'vec2'>
    // The stirring also draws it out along its turn: fine rings of it slip past one another, until the picture is streaks of its own colors.
    const heading = still.div(max(rho, 0.001)).mul(0.6)
    const slip = mx_noise_float(vec3(heading, rho.mul(26))).mul(0.6).add(mx_noise_float(vec3(heading, rho.mul(9).add(7.3))).mul(0.4)).mul(unclear.pow(1.2)).mul(2.4).mul(stirring)
    /** where the point looks the picture up, in radii of the disc from the picture’s middle */
    const lookup = (rotate(turned.add(ripple), slip) as unknown as Node<'vec2'>).toVar('portalLookup')
    // Scale only the picture and its soft edge. The vortex and its distortion stay in the disc’s coordinates.
    const {avatarFeather, avatarReach} = this.uniforms
    const within = lookup.div(avatarReach.mul(2 * 1.04))
    const coordinates = ({region}: PortalImage) => within.mul(region.zw).add(region.xy)
    const imageUV = coordinates(this.image).toVar('portalImageUV')
    const split = p.div(max(rho, 0.001)).mul(unclear.mul(0.02).add(0.007).add(splitting.mul(0.07))).mul(outward.mul(outward).mul(1.6).add(0.4))
    const sampled = (layer: PortalImage) => {
      const {image, region} = layer
      const point = layer === this.image ? imageUV : coordinates(layer)
      const apart = split.mul(region.zw)
      return vec3(image.sample(point.add(apart)).r, image.sample(point).g, image.sample(point.sub(apart)).b)
    }
    // The confluence: every ingredient’s image pours into arms of the vortex of its own and marbles into the others, until the image crystallizes out of the mix from the middle outward behind a glowing front.
    const {crystal, ingredientCount, marble} = this.uniforms
    const warp = mx_fractal_noise_float(vec3(swirlPoint.mul(1.4), clock.mul(0.9)), 3).mul(2.6)
    const stirred = swirled.add(warp).toVar('portalStirred')
    let total: Node<'float'> = float(0.0001)
    let strongest: Node<'float'> = float(0)
    const weights = this.ingredients.map((_, index) => {
      // Two arms each, so they alternate around the vortex.
      const arm = cos(stirred.mul(2).sub(float(Math.PI * 2 * index).div(ingredientCount)))
      const weight = exp(arm.sub(1).mul(5)).mul(step(index + 0.5, ingredientCount))
      total = total.add(weight)
      strongest = max(strongest, weight)
      return weight
    })
    // Where two arms meet, a vein of the swirl glows between them.
    const vein = smoothstep(0.8, 0.5, strongest.div(total)).mul(marble)
    const outsideCrystal = smoothstep(crystal.sub(0.07), crystal.add(0.07), rho)
    /** The disc’s picture: the image, or through the confluence the ingredients’ images marbled into it. `scene`, what the contents of an orb show at the point, stands in for the image of their ingredient: for an ingredient’s image, which comes stirred, never the result’s, and in their arm of the confluence. */
    const pictured = (scene?: Node<'vec3'>) => {
      let mixed: Node<'vec3'> = vec3(0)
      for (const [index, image] of this.ingredients.entries()) {
        mixed = mixed.add((scene ? select(contentsArm.equal(index), scene, sampled(image)) : sampled(image)).mul(weights[index]))
      }
      const imaged = scene ? select(spherical.greaterThan(0.5), sampled(this.image), scene) : sampled(this.image)
      return mix(imaged, mixed.div(total).add(swirl.mul(vein).mul(1.6)), marble.mul(outsideCrystal))
    }
    const crystalFront = exp(rho.sub(crystal).abs().mul(-28)).mul(marble).mul(smoothstep(1.15, 0.95, crystal))
    const shimmer = sin(p.x.mul(7.2).add(p.y.mul(5.4)).sub(clock.mul(5))).mul(0.2).add(sin(rho.mul(14).sub(clock.mul(7))).mul(0.08)).add(1.12)
    const framed = smoothstep(0, 0.02, imageUV.x).mul(smoothstep(1, 0.98, imageUV.x)).mul(smoothstep(0, 0.02, imageUV.y)).mul(smoothstep(1, 0.98, imageUV.y))
    // The vortex is poured into the image in drops, which the stirring winds up along with it into ever finer veins, until all of it is vortex.
    const pour = mx_noise_float(vec3(still.mul(2), clock.mul(0.12))).mul(0.34).add(mx_noise_float(vec3(still.mul(5), clock.mul(0.12).add(3.7))).mul(0.16)).add(0.5)
    const gap = unclear.mul(1.45).sub(0.2).sub(pour.mul(1.05))
    // Veins too fine to tell apart blend.
    const soft = fwidth(gap).add(0.07)
    // The result’s ball swells out of the middle as it comes clear, its rim soft.
    const ballRim = clarity.mul(1.35).sub(0.15)
    const swollen = smoothstep(ballRim.add(0.12), ballRim.sub(0.12), rho)
    const surfaced = mix(smoothstep(soft, soft.negate(), gap), swollen, spherical)
    // The drops have milky edges, which the image darkens toward, and its colors deepen while it is stirred.
    const milk = mix(swirl, vec3(1), 0.7).mul(bell(gap.sub(0.05), 0.08)).mul(0.35).mul(energy.min(1.4)).mul(framed).mul(stirring).mul(emerging)
    // At zero feather keep only a pixel of antialiasing. Never move the outer boundary of the circle.
    const feather = max(fwidth(rho), avatarReach.mul(avatarFeather))
    const inside = float(1).sub(smoothstep(avatarReach.sub(feather), avatarReach, rho))
    const shown = surfaced.mul(framed).mul(inside).mul(emerging).toVar('portalShown')
    // The ball darkens toward its rim, which glows, while it is round.
    const limb = rho.div(max(ballRim, 0.05)).min(1)
    const ballShade = float(1).sub(limb.mul(limb).mul(spherize).mul(0.6))
    const ballGlow = rim.mul(bell(rho.sub(ballRim), 0.04)).mul(spherize).mul(energy.min(1.5)).mul(framed)
    const {avatarBlend, avatarOpacity} = this.uniforms
    /** The disc’s color: its vortex with `picture` in it as far as that shows, with everything that glows along with it. */
    const painted = (picture: Node<'vec3'>) => {
      const vivid = mix(vec3(luma(picture)), picture, smoothstep(0, 0.3, unclear).mul(0.4).add(1)).max(0).mul(float(1).sub(bell(gap.add(0.1), 0.08).mul(0.3).mul(stirring)))
      const image = vivid.mul(ballShade).mul(shimmer).add(swirl.mul(0.06))
      // Below full opacity, the vortex shows through the image, mixed in by its blend, which gives way to the image as it is toward full opacity.
      const layer = mix(blended(swirlColor, image, avatarBlend), image, avatarOpacity)
      return mix(swirlColor, layer, shown.mul(avatarOpacity)).add(ballGlow).add(milk.mul(avatarOpacity)).add(rim.mul(crystalFront).mul(energy.min(1.5)).mul(2.2))
    }
    const discAlpha = smoothstep(1.04, 0.92, rho).mul(0.96)
    const screen = signalScreen(p, signal, swirlColor, discAlpha, swirl)
    const faceAlpha = select(closing, screen.a, discAlpha)
    // Around the disc, the view bends toward it like light around a star and twists along with the vortex.
    const middle = cameraProjectionMatrix.mul(cameraViewMatrix).mul(modelWorldMatrix.mul(vec4(0, 0, 0, 1)))
    const middleUV = middle.xy.div(middle.w).mul(vec2(0.5, -0.5)).add(0.5)
    /** how far the lens reaches here: it lets go toward the quad’s edge by bending the view less, as a bent view fading over the straight one would show everything twice */
    const grasp = smoothstep(reach, reach * 0.55, rho).mul(lens)
    const refraction = energy.mul(grasp)
    const bent = rotate(screenUV.sub(middleUV), float(0.8).div(rho.mul(rho).add(0.25)).mul(refraction)) as unknown as Node<'vec2'>
    const lensing = float(1).sub(float(0.55).mul(refraction.min(1.2)).div(rho.mul(rho).add(0.15)))
    const room = warpedScreenUV()
    // The disc and its filling share their nodes of the view and of the depth, which copy them once each render, as the first of them draws, so the filling sees what the disc saw.
    this.depth = contents ? new ViewportDepthTextureNode(room.uv, null, new DepthTexture) : new SharedViewportDepthNode(room.uv)
    const lensSource = middleUV.add(bent.mul(lensing)).clamp(0, 1).toVar('portalLensSource')
    /** whether the portal holds what the scene shows at a point, in UV */
    const holds = (point: Node<'vec2'>) => {
      const seen = cameraProjectionMatrixInverse.mul(vec4(point.x.mul(2).sub(1), point.y.mul(-2).add(1), this.depth.sample(point).x, 1))
      const place = cameraWorldMatrix.mul(vec4(seen.xyz.div(seen.w), 1))
      return this.held.reduce((any: Node<'float'>, {extent, toLocal}) => {
        const off = toLocal.mul(place).xyz.abs().sub(extent)
        return any.max(step(max(off.x, max(off.y, off.z)), 0))
      }, float(0))
    }
    // It bends what lies behind the portal, the farther the more, and leaves what the portal holds where it is, so it stays with its tether and trail. How far tells the room alone, or the wall would bend another way where something held is in front of it.
    const bendable = (point: Node<'vec2'>) => smoothstep(0, bentFrom, this.ahead(backdrop.depth.sample(room.at(point))))
    const kept = holds(room.uv).toVar('portalKept')
    const lensUV = mix(screenUV, lensSource, bendable(screenUV).min(bendable(lensSource)).mul(kept.oneMinus())).toVar('portalLensUV')
    const view = viewportSharedTexture(lensUV)
    // Only this node copies the view each render; the split colors read its copy instead of copying it again.
    const apart = screenUV.sub(middleUV).mul(splitting.mul(grasp).mul(0.16))
    /** The `seen` view at the point, in UV, in the color of the `side`, or the room behind it where that shows what the portal holds, which would show a second time beside itself: bent, split and darkened by the room’s warp as the view of it would be, for the very pixel the view shows there. */
    const unheld = (seen: Node<'vec4'>, point: Node<'vec2'>, side: ColorSide) => {
      const pixel = point.mul(screenSize).floor().add(0.5).div(screenSize)
      const from = room.at(pixel, side)
      return mix(seen, backdrop.view.sample(from).mul(room.shade(pixel)), holds(from).mul(kept.oneMinus()))
    }
    const [redward, blueward] = [lensUV.add(apart).clamp(0, 1), lensUV.sub(apart).clamp(0, 1)]
    const lensed = vec3(unheld(texture(view.value, redward), redward, 1).r, unheld(view, lensUV, 0).g, unheld(texture(view.value, blueward), blueward, -1).b)
    const lensAlpha = smoothstep(0, 0.02, refraction)
    const coverage = max(faceAlpha, lensAlpha)
    const overLens = (color: Node<'vec3'>) => mix(lensed, color, faceAlpha.div(coverage.max(0.001)))
    let discOpacity = coverage.mul(this.unhidden(this.depth))
    let glowOpacity: Node<'float'> = float(1)
    // The glow reaches as far as the disc, or as far as the latest shockwave runs out in a bigger circle for as long as it lives, like one the disc shrinks away under: its own parts keep to the disc’s radii and the shockwaves to the radii of the circle they are drawn in.
    const circle = waveRadius.mul(waveZoom)
    const living = pulse.lessThan(pulseLife)
    const span = select(living, max(radius, circle), radius)
    const discScale = select(span.greaterThan(radius), span.div(radius.max(1e-6)), float(1))
    const discRho = rho.mul(discScale).toVar('portalDiscDistance')
    const waveRho = distance.mul(span.div(circle.max(1e-6))).toVar('portalWaveDistance')
    // The rim ripples with noise; the corona’s rays turn with the vortex.
    const outside = discRho.sub(1).max(0)
    const edge = discRho.sub(float(1).add(mx_noise_float(vec3(cos(angle).mul(2.2), sin(angle).mul(2.2), clock.mul(1.1))).mul(0.045))).abs()
    // Flaring, it burns thick and white-hot; flaring harder than fully only burns hotter, or it would thicken into a glow over the whole quad.
    const thick = flare.min(1)
    const ring = exp(edge.mul(mix(-26, -13, thick))).add(exp(edge.mul(mix(-7, -5, thick))).mul(0.35)).mul(flare.mul(1.8).add(1))
    const rays = mx_noise_float(vec3(cos(swirled).mul(3), sin(swirled).mul(3), clock.mul(0.5))).mul(0.5).add(0.5)
    const halo = exp(outside.mul(-2.6)).mul(rays.mul(0.6).add(0.4)).mul(smoothstep(0.85, 1.05, discRho))
    // A beat’s shockwave leaves the rim thinner, widens as it runs out and fades all the more, by the square root of how much wider it has grown since, so its energy dissolves in the air, and it cools from white light, the rim’s, to the swirl’s color. Any dies away over its life, and one the next takes over before dissolves into the air at once, widening all the more.
    const ending = smoothstep(pulseUntil.sub(handover), pulseUntil, pulse)
    const front = float(1).add(pulse.mul(shockwaveSpeed))
    const start = mix(float(1), float(dissolveStart), pulseBeat)
    const widening = start.add(pulse.mul(dissolveGrowth).mul(pulseBeat)).add(ending.mul(4))
    const dying = float(1).sub(pulse.div(pulseLife)).clamp(0, 1).mul(float(1).sub(ending))
    const cooled = mix(rim, swirl, smoothstep(0.03, coolingLength, pulse).mul(pulseBeat))
    const wave = cooled.mul(exp(waveRho.sub(front).abs().mul(-9).div(widening))).mul(dying).div(widening.div(start).sqrt()).mul(pulseStrength)
    // Everything fades out well before the quad’s edge, or its square would show through the bloom.
    const bounds = smoothstep(reach, reach * 0.7, distance)
    // A shockwave like any other fades out at the edge of the glow of the circle it is drawn in, however small its way has that, as it passes its end radius. Each moment’s shockwave is drawn by its portal ring, unless that is a shockwave like any other: only while the latest shockwave is that moment’s, until the next one takes over or its life is over, so no other frame pays for it.
    // Its light, and how much it covers, together, so whatever both take is worked out once.
    let shockwave: Node<'vec4'> = vec4(wave.mul(3).mul(smoothstep(reach, reach * 0.7, waveRho)), 0)
    const inputs = {
      age: pulse,
      angle,
      clock,
      life: pulseLife,
      radius: waveRadius,
      rho: waveRho,
      rim,
      speed: shockwaveSpeed,
      strength: pulseStrength,
      swirl,
      until: pulseUntil,
    }
    for (const portalRing of new Set(Object.values(rings))) {
      const moments = ringMoments.keys().filter(index => rings[ringMoments[index]] === portalRing).map(index => index + 1).toArray()
      const active = moments.map((moment): Node<'bool'> => pulseMoment.equal(moment)).reduce((either, other) => either.or(other)).and(living)
      for (const grains of portalRing.grains) {
        this.swarms.push([new RingGrains(`fusion-portal-${portalRing.id}`, grains, inputs, {
          circle,
          disc: radius,
          shown: active,
        }), moments])
      }
      const drawn = portalRing.glow(inputs)
      if (drawn) {
        const {cover, light}: RingMatter = 'cover' in drawn ? drawn : {
          cover: float(0),
          light: drawn,
        }
        shockwave = select(active, vec4(light, cover.clamp(0, 1)).mul(bounds), shockwave)
      }
      if (!portalRing.mask) {
        continue
      }
      // The disc and the glow span different distances, but the same point on the ring must cover both.
      const masking = active.and(circle.greaterThan(0))
      const discMask = portalRing.mask({
        ...inputs,
        rho: distance.mul(radius.div(circle.max(1e-6))),
      })
      discOpacity = discOpacity.mul(select(masking, discMask, float(1)))
      glowOpacity = select(masking, portalRing.mask(inputs), glowOpacity)
    }
    // The disc and its filling use the same mask, position and snapshot. Only one paints each pixel.
    const discCorner = corner.mul(radius.mul(reach))
    const inFilling = step(rho, fillingReach)
    this.disc = new Mesh(geometry, this.material({
      color: overLens(select(closing, screen.rgb, painted(pictured()))),
      opacity: discOpacity.mul(float(1).sub(filled.mul(inFilling))),
      position: discCorner,
    }))
    this.disc.name = 'fusion-portal-disc'
    // After the windows at order 0, so none can overwrite the shared color between the disc and its filling, and after what is transparent about the things in orbit.
    this.disc.renderOrder = drawOrder.disc
    if (contents) {
      // The disc again, as far as the filling reaches, its picture painted with the contents in it: their march runs once for the point, ahead of everything it is mixed into.
      this.filling = new Mesh(roundPatch(fillingReach / reach), this.material({
        name: `fusion-portal-${contents.name}`,
        color: Fn(() => overLens(painted(pictured(this.scene(contents, lookup, swirlColor).toVar('portalScene')))))().add(new DrawnNode(() => {
          this.fillingDrawn = true
        })),
        opacity: discOpacity.mul(inFilling),
        position: discCorner,
      }))
      this.filling.name = 'fusion-portal-filling'
      this.filling.renderOrder = drawOrder.filling
      // It covers no pixel until the contents show, see `filled`, but draws from the first frame on, so its pipeline compiles while the portal opens, see `canFill`.
      this.filling.scale.setScalar(0)
    }
    const sent = shockwave.toVar('portalShockwave')
    const covered = sent.w
    const blaze = exp(discRho.mul(-2.4)).mul(flash).mul(3)
    const glowDepth = new SharedViewportDepthNode(warpedScreenUV().uv)
    const aura = rim.mul(ring.mul(energy).mul(2.4)).add(swirl.mul(halo).mul(energy).mul(0.9)).add(vec3(blaze)).mul(bounds)
    const light = select(closing, signalLight(p.mul(discScale), signal, aura, rim, swirl), aura)
    this.glow = new Mesh(geometry, this.material({
      // What a ring covers hides the disc’s own light too.
      color: light.mul(covered.oneMinus()).add(sent.xyz).mul(this.unhidden(glowDepth)).mul(glowOpacity),
      opacity: covered.mul(this.unhidden(glowDepth)).mul(glowOpacity),
      position: corner.mul(span.mul(reach)),
      additive: true,
    }))
    this.glow.name = 'fusion-portal-glow'
    // The glow adds onto the disc.
    this.glow.renderOrder = 1
    for (const mesh of [this.disc, this.filling, this.glow]) {
      if (!mesh) {
        continue
      }
      // The vertex shader places the quad, so its bounds say nothing.
      mesh.frustumCulled = false
      this.add(mesh)
    }
    for (const [grains] of this.swarms) {
      this.add(grains)
    }
  }

  /** whether the filling can paint the contents of the orb, as its pipeline compiled and it drew: until then, they can’t show, and the disc paints all of itself */
  get canFill() {
    return this.fillingDrawn
  }

  /** whether the filling paints the middle of the disc, as the contents of the orb show in it: as an ingredient’s image or poured into an arm of the confluence; never without contents or before it {@link canFill} */
  get filled() {
    return this.uniforms.filled.value > 0
  }

  set filled(filled: boolean) {
    this.uniforms.filled.value = Number(filled && this.canFill)
    this.filling?.scale.setScalar(this.uniforms.filled.value)
  }

  dispose() {
    this.depth.dispose()
    this.disc.geometry.dispose()
    this.disc.material.dispose()
    this.filling?.geometry.dispose()
    this.filling?.material.dispose()
    this.glow.material.dispose()
    for (const [grains] of this.swarms) {
      grains.dispose()
    }
  }

  /** Set the quads after the latest shockwave. Once the lens has let go, crop the empty space above and below the beam unless a ring still needs it. Only the glow draws the last line and dot. */
  setDisc(radius: number, closing?: LastSignal) {
    const {crop, pulse, pulseLife, signal} = this.uniforms
    this.uniforms.radius.value = closing?.progress === 1 ? 0 : radius
    this.disc.visible = !closing || closing.height > 0
    const ringing = pulse.value < pulseLife.value
    this.showGrains()
    this.glow.visible = !closing || closing.progress < 1 || ringing
    crop.value.set(1, 1)
    if (!closing || closing.progress === 1) {
      signal.value.set(0, 1, 1, 0)
      return
    }
    const {charge, height, progress, width} = closing
    signal.value.set(progress, width, height, charge)
    if (!ringing && closing.lens === 0) {
      // Allow for the spread of the phosphors and the long horizontal and shorter vertical diffraction spikes.
      crop.value.set(Math.min(1, Math.max(width, charge, 0.12)), Math.min(1, Math.max(height, charge * 0.6, 0.18)))
    }
  }

  /** Have the grains of the ring that draws the latest shockwave fly, and those of every other rest. */
  showGrains() {
    const {pulse, pulseLife, pulseMoment} = this.uniforms
    for (const [grains, moments] of this.swarms) {
      grains.show(pulse.value < pulseLife.value && moments.includes(pulseMoment.value))
    }
  }

  /** how far the quads stand in front of what is at the `depth`, in meters */
  private ahead(depth: ViewportDepthTextureNode) {
    return positionView.z.sub(perspectiveDepthToViewZ(depth, cameraNear, cameraFar))
  }

  private material({additive = false, color, name = additive ? 'fusion-portal-glow' : 'fusion-portal-disc', opacity, position}: {
    additive?: boolean
    color: Node<'vec3'>
    name?: string
    opacity: Node<'float'>
    position: Node<'vec3'>
  }) {
    const material = new MeshBasicNodeMaterial({
      transparent: true,
      // It hides behind what stands in front of it by itself, see `unhidden`.
      depthTest: false,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    })
    material.name = name
    if (additive) {
      material.blending = CustomBlending
      material.blendSrc = OneFactor
      material.blendDst = OneMinusSrcAlphaFactor
      material.blendSrcAlpha = ZeroFactor
      material.blendDstAlpha = OneFactor
    }
    material.positionNode = position
    material.colorNode = color
    material.opacityNode = opacity
    // Energy has no surface: the normal and motion of what is behind stay for the ambient occlusion and the temporal antialiasing.
    material.mrtNode = new TransparentSpriteOutputsNode
    return material
  }

  /**
   * What the contents show at the point `lookup` of the disc’s picture, in radii of the disc from the picture’s middle, over the `vortex`, which shows through them tinted by their liquid.
   * They fill a ball whose outline lies at {@link ballReach} of the disc from wherever the camera stands, seen along the line from the camera to the portal’s middle, so the ball stays round off the middle of the view too. They stand upright and face out of the wall, so walking round the portal shows them from their side.
   * It runs inside a shader function, as their march may loop.
   */
  private scene(contents: OrbContents, lookup: Node<'vec2'>, vortex: Node<'vec3'>) {
    const {contentsFront, radius} = this.uniforms
    const toEye = cameraPosition.sub(modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz).toVar('portalToEye')
    const distance = toEye.length().max(1e-4)
    // The view’s own axes about that line: toward the camera, to its right and up.
    const back = toEye.div(distance).toVar('portalBack')
    const right = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz
    const side = right.sub(back.mul(right.dot(back))).normalize().toVar('portalSide')
    const above = cross(back, side)
    /** how far the camera is from the portal’s middle, in radii of the disc */
    const away = distance.div(radius.max(1e-4)).toVar('portalAway')
    /** the same in radii of the ball, which is that much smaller than the disc that its outline, as the camera sees it, lies at {@link ballReach} of it */
    const far = away.mul(away).add(ballReach ** 2).sqrt().div(ballReach).toVar('portalFar')
    const heading = vec3(lookup, away.negate()).normalize().toVar('portalHeading')
    const approach = far.mul(heading.z.negate())
    /** the square of half the way the ray runs through the ball, in its radii, negative where it misses the ball */
    const chord = approach.mul(approach).sub(far.mul(far)).add(1).toVar('portalChord')
    const entry = vec3(0, 0, far).add(heading.mul(approach.sub(chord.max(0).sqrt())))
    // Into the contents’ own frame: x along the wall, y up and z out of the wall.
    const along = vec3(contentsFront.z, 0, contentsFront.x.negate())
    const own = (vector: Node<'vec3'>) => {
      const world = side.mul(vector.x).add(above.mul(vector.y)).add(back.mul(vector.z))
      return vec3(world.dot(along), world.y, world.dot(contentsFront))
    }
    const fill = contents.fill(contents.ray(own(vec3(0, 0, far)).toVar('orbEye'), own(entry).normalize().toVar('orbOrigin')))
    // A ray that misses the ball, round it or as the stirring draws the picture out past it, sees the vortex alone.
    const met = smoothstep(0, 0.02, chord)
    const tint = new Color(contents.tint)
    return fill.radiance.mul(met).add(vortex.mul(mix(vec3(1), vec3(tint.r, tint.g, tint.b).mul(fill.transmittance), met)))
  }

  /**
   * How much of a quad of it shows past what stands in front of it, 0–1: through a fusion’s warp, the room shows where the warp bent it, so it hides behind what stands in front of it where that shows rather than where it stands unbent, which would cut it in the shape of things that aren’t there.
   * Each quad reads the depth anew as it draws, so a quad drawn later is also hidden by what wrote depth in between, like a glass orb passing in front.
   */
  private unhidden(depth: ViewportDepthTextureNode) {
    return smoothstep(0, hiddenOver, this.ahead(depth))
  }
}

/** A zero in a material’s graph that calls `onDrawn` after every render the material drew in, which it doesn’t while its pipeline compiles: three only updates a material’s nodes after a render it drew in. */
class DrawnNode extends ConstNode<'float', number> {
  constructor(private readonly onDrawn: () => void) {
    super(0, 'float')
    this.updateAfterType = NodeUpdateType.RENDER
  }

  override updateAfter(): undefined {
    this.onDrawn()
  }
}
