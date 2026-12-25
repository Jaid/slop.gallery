import type {CanvasSize} from '../lib/canvasSurface.ts'
import type {ImageMaps} from '../lib/imageMaps.ts'
import type {Influence} from '../lib/influence.ts'
import type {ApparitionKnobs} from '../lib/paintApparitions.ts'
import type {CanvasParameters} from '../lib/shaderParameters.ts'
import type {Texture} from 'three/webgpu'

import {radiansToDegrees} from 'math'
import hsl from 'okhsl'
import {MeshBasicNodeMaterial} from 'three/webgpu'

import CanvasMaterial from '../base/CanvasMaterial.ts'
import {canvasSurface} from '../lib/canvasSurface.ts'
import ghostTexture from '../lib/ghostTexture.ts'
import {millimeters} from '../lib/influence.ts'
import paintApparitions from '../lib/paintApparitions.ts'

/** The angle off head-on, in whole degrees, at which the line of sight has the slant, the sine of that angle. */
const degrees = (slant: number) => Math.round(radiansToDegrees(Math.asin(slant)))

/**
 * The Spook Orb’s: the work’s image as a flat work shows it, unlit, with nothing to it but the ghosts the image model drew along with it, which a ghost map holds (`ghost` of the work’s maps, see `lib/ghostMap.ts`) and which gather out of a swirling cloud once the print is seen at a slant, glowing pale over a color correction of the picture round them, and loosen into smoke again as the viewer steps in front of it (`lib/paintApparitions.ts`).
 * A work without a ghost map shows flat from every side, with the same pipeline.
 */
export default class HauntedCanvasMaterial extends CanvasMaterial implements ApparitionKnobs {
  /** the stronger color of the glow round its ghosts, which their own glow turns toward over a bright picture: their hue, 30 points more saturated and no lighter than 85, packed sRGB */
  readonly auraColor = hsl.integer(160, 100, 85)
  /** how its ghosts breathe while they show: their glow by `depth`, a share of it, and to and fro by `waver` meters, as if seen through rising air */
  readonly breath = {
    depth: 0.3,
    waver: 0.002,
  }
  /** how its ghosts gather out of a cloud as they appear: while unformed, they are blurred over `blur`, swirl as far as `reach` at `swirl` times its pace and hang `rise` below where they form, in meters */
  readonly condense = {
    blur: 0.06,
    reach: 0.04,
    rise: 0.03,
    swirl: 0.5,
  }
  /** the color correction the picture takes on as its ghosts show, from none head-on to all of it where they show fully, `focus` of it only round them, as far as `spread` meters past them, and their own light `ghosts` of it: the area round them with deeper shadows, a little dimmer, more contrasty and a little paler, so even their faint parts stand out on a bright picture, while they glow over it untouched */
  readonly correction = {
    blackPoint: 0.2,
    brightness: 0.9,
    contrast: 1.3,
    focus: 1,
    gamma: 1,
    ghosts: 0,
    saturation: 0.9,
    spread: 0.04,
  }
  override readonly description = 'The picture as a flat work shows it, until you step to one side: then the ghosts haunting it gather out of smoke, pale and glowing as the picture dims round them.'
  /** how brightly its ghosts glow past their outlines, in multiples of the aura color */
  readonly ghostAura = 0.2
  /** the color its ghosts glow in, packed sRGB */
  readonly ghostColor = hsl.integer(160, 100, 97)
  /** how far a bright picture deepens the veil behind a ghost toward 85%, turns its glow toward the aura color and darkens a thin rim round it, so pale ghosts stand out on it as on a dark one */
  readonly ghostContrast = 1
  /** how brightly its ghosts glow where the ghost map is white, in multiples of their color */
  readonly ghostGlow = 2
  /** how much brighter the brightest parts of a ghost glow, mostly its face and hands: up to 1 + 3 times this */
  readonly ghostRadiance = 1.5
  /** how much of what lies behind a ghost it hides where it shows the most, 0 for nothing */
  readonly ghostVeil = 0.4
  /** how its ghosts’ signal breaks up now and then: once at a random moment of most periods of `every` seconds, bands of them tear sideways by up to `tear` meters, and the picture right round them by `spill` of that */
  readonly glitch = {
    every: 12,
    spill: 0.3,
    tear: 0.025,
  }
  /** the slant, the sine of the angle between the line of sight and the print’s normal, at which its ghosts begin to show */
  readonly revealFrom = 0.26
  /** the slant at which its ghosts show fully */
  readonly revealTo = 0.87
  /** how its ghosts smoke: their faint parts flow by up to `flow` meters along noise rising at `speed` meters a second, their faces and hands holding still, and plumes `plume` times their color rise off them, still bright `rise` meters above what they rise off */
  readonly smoke = {
    flow: 0.005,
    plume: 0.5,
    rise: 0.02,
    speed: 0.02,
  }
  override readonly title = 'Haunted'

  /** where on the picture its color correction applies, as the influences tell it */
  private get correctionArea() {
    const {focus, spread} = this.correction
    if (!focus) {
      return 'over the whole picture'
    }
    return `${focus < 1 ? 'mostly ' : ''}within ${Number((spread * 100).toPrecision(2))}\u{202F}cm of the ghosts`
  }

  override get influences(): ReadonlyArray<Influence> {
    return [
      {
        base: 'angle',
        description: `ghosts the image model drew along with the image gather out of a swirling cloud from ${degrees(this.revealFrom)}° off head-on and show fully from ${degrees(this.revealTo)}°, while the picture takes on a color correction`,
      },
      {
        base: 'time',
        description: `the ghosts waver by up to ${millimeters(this.breath.waver)} and their glow breathes by ${Math.round(this.breath.depth * 100)}%, each at its own pace; their wisps flow upward at ${Number((this.smoke.speed * 100).toPrecision(2))}\u{202F}cm a second with plumes rising off them; every ${this.glitch.every}\u{202F}s, mostly, their signal tears into bands for a moment`,
      },
      {
        base: 'texture',
        description: `the image as a flat work shows it, with a color correction ${this.correctionArea} while they show; the ghost map’s levels: each ghost hides up to ${Math.round(this.ghostVeil * 100)}% of what lies behind it, more over a bright picture, and glows ${this.ghostGlow}× its color where the map is white, its brightest parts up to ${1 + 3 * this.ghostRadiance}×`,
      },
    ]
  }

  createMaterial(map: Texture, size: CanvasSize, _parameters: CanvasParameters = {}, {ghost}: ImageMaps = {}) {
    // as a flat work shows its image
    const material = new MeshBasicNodeMaterial({map})
    const ghosts = ghostTexture(ghost)
    material.addEventListener('dispose', () => ghosts.dispose())
    this.awaiting(material, ghosts.ready)
    paintApparitions(material, canvasSurface(map, size, this.scale), ghosts, this)
    return material
  }
}
