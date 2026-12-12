import type {RingDesign} from '#src/portal_rings/index.ts'
import type {RingMoment} from '#src/portal_rings/moments.ts'

/** how one of a fusion’s moments sends out its shockwave, and which portal ring draws it */
export type RingEmission = {
  /** which portal ring draws it, unless the query or the fusion editor’s scenario names another: one of them or none, by its id, or `rolled` for the one the environment seed rolls */
  design: RingDesign
  /** how long its ring lives by itself, unless the next shockwave takes over before, as a share of the ring’s own lifetime */
  life: number
  /** how big it is as a whole, as a share of the disc it leaves, as the disc was the moment it left the rim: it leaves a circle that much the disc’s size and runs out from it as far, as thick and as wide in that circle’s radii */
  scale: number
  /** how fast it leaves the rim, as a share of the feel’s `shockwaveSpeed` */
  speed: number
  /** how bright it is, as the shockwaves’ strength; at 0 it sends out none, like a moment that draws none, which leaves the shockwave before it running */
  strength: number
}

/**
 * How a fusion looks and moves, apart from its timing: every knob of its choreography that is a matter of taste, in one place, each in the units it has or as a share of what the code draws by itself.
 * The game only reads it, wherever it draws the fusion; the fusion editor turns its knobs live.
 */
const feel = {
  /** how far each new image is magnified as it punches in on its beat, as a share of `zoomAt` */
  zoom: 5,
  /** radians each new image and the vortex whip around after a beat; the image surfaces turned back by all of it and lands upright */
  whip: Math.PI,
  /** how hard an ingredient’s image is stirred while it is half there, as a share of the portal’s own stirring */
  stir: 1,
  /** candela the portal’s light flares up to on each beat, which the portal triples */
  beatLight: 35,
  /** the share of its brewing light the portal’s light sags by toward the next beat, so that one flares out of the dark */
  beatSag: 0.5,
  /** how thick and white-hot the rim flares up on a beat, as a share */
  flare: 1,
  /** how far the ring of bent space running out after each beat bends the room, as a share of `turnWarp` */
  beatWarp: 1,
  /** how far a beat splits the image and the view bent around the disc into their colors, as a share */
  split: 1,
  /** how fast a shockwave runs out from the rim of the portal’s disc, in radii of the disc it leaves per second, as the disc was the moment it left, the beats’ ripple of bent space riding it; each moment’s runs out as much faster or slower as its `rings` has it */
  shockwaveSpeed: 6,
  /** how each of the fusion’s moments sends out its shockwave, which portal ring draws it, as fast, as big and as bright as its own and as long as it lives; the recoil of a fusion broken off and a fizzle’s pop are none of them */
  rings: {
    emergence: {
      design: 'comets',
      speed: 1,
      scale: 1,
      strength: 1.4,
      life: 1,
    },
    inhalation: {
      design: 'comets',
      speed: 1.5,
      scale: 4.15,
      strength: 1.4,
      life: 1,
    },
    introduction: {
      design: 'none',
      speed: 1,
      scale: 1,
      strength: 0.75,
      life: 1,
    },
    catch: {
      design: 'none',
      speed: 1,
      scale: 1,
      strength: 0.5,
      life: 1,
    },
    landing: {
      design: 'speckle',
      speed: 1,
      scale: 1,
      strength: 2,
      life: 1.05,
    },
    brewing: {
      design: 'shockwave',
      speed: 1,
      scale: 0.5,
      strength: 1,
      life: 1.2,
    },
    consumption: {
      design: 'eclipse',
      speed: 1,
      scale: 1,
      strength: 0.35,
      life: 1,
    },
    climax: {
      design: 'shockwave',
      speed: 1,
      scale: 0.8,
      strength: 0.1,
      life: 0.5,
    },
    vanish: {
      design: 'none',
      speed: 0.15,
      scale: 1,
      strength: 1.4,
      life: 4,
    },
  } as Record<RingMoment, RingEmission>,
  /** the portal’s disc and its sparks, as a share of the size its frame gives them */
  size: 1,
  /** how fast the vortex and the rays around the rim turn from the ring of silk’s landing on, as a share */
  spin: 1,
  /** how bright the portal’s light shines on the room, as a share */
  light: 1,
  /** seconds the shadows of the portal’s light take to fade out from the climax on, as it draws the work and what was thrown into it into the light, where they would sweep ever larger over the room; they stay gone until the portal closes */
  shadowFade: 0.27,
  /** radians per second the satellites circle the portal at while it brews */
  orbitSpeed: 1.2,
  /** radians per second a prop tumbles around its axis while it orbits */
  tumbleSpeed: 2.85,
  /** how many sparks stream into the portal and burst out of it, as a share of 160 streaming in and 220 in a burst, at most `sparkLayers` */
  sparks: 2,
  /** how brightly the sparks glow, as a share */
  sparkGlow: 3,
  /** how big the sparks are, those streaming in and those of the bursts, as a share */
  sparkSize: 0.7,
  /** how fast the sparks stream in and fly out of a burst, as a share */
  sparkSpeed: 1,
}

export type FusionFeel = typeof feel

export default feel
