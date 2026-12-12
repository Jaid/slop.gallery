import type {RingDesign, RingWay} from '#src/portal_rings/index.ts'
import type {RingMoment} from '#src/portal_rings/moments.ts'
import type {ResultCurve} from './climax.ts'

/**
 * How one of a fusion’s moments sends out its shockwave, and which portal ring draws it.
 * Its way runs from its start to its end, each a share of the radius of the disc it leaves, as the disc was the moment it left the rim, along its tween’s curve over its duration: its ring is drawn as much bigger or smaller about the portal’s middle as keeps its proportions to the circle its body lies on, and runs its own way in as long, so coasting from `s` to `s` times one plus the ring’s own reach draws it `s` times as big all along, as it is by itself. Held still, at a start as big as its end, it keeps to the disc as it is now instead, so at 1 and 1 it stays on the rim; see `travel` of `PortalRing`.
 */
export type RingEmission = RingWay & {
  /** which portal ring draws it, unless the query or the fusion editor’s scenario names another: one of them or none, by its id, or `rolled` for the one the environment seed rolls */
  design: RingDesign
  /** how long its ring lives by itself, unless the next shockwave takes over before, as a share of the ring’s own lifetime; the vanish’s, which outlives the portal, keeping it open until it has faded out, in seconds, whichever ring draws it (`ringLasting` of the envelope) */
  life: number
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
  /** how each of the fusion’s moments sends out its shockwave, which portal ring draws it, which way it runs and how, as bright as its own and as long as it lives, the beats’ ripple of bent space riding the brewing’s; the recoil of a fusion broken off and a fizzle’s pop are none of them */
  rings: {
    emergence: {
      design: 'comets',
      start: 1,
      end: 2.5,
      duration: 0.7,
      curve: 'superellipse',
      superellipse: 1,
      elasticness: 0.1,
      strength: 1,
      life: 0.9,
    },
    inhalation: {
      design: 'none',
      start: 1.5,
      end: 15,
      duration: 1,
      curve: 'linear',
      superellipse: 1,
      elasticness: 0.1,
      strength: 0.3,
      life: 1,
    },
    introduction: {
      design: 'shockwave',
      start: 0.8,
      end: 4,
      duration: 0.53,
      curve: 'coast',
      superellipse: 1,
      elasticness: 0.1,
      strength: 0.02,
      life: 1,
    },
    catch: {
      design: 'caustics',
      start: 1,
      end: 2.25,
      duration: 0.62,
      curve: 'coast',
      superellipse: 1,
      elasticness: 0.1,
      strength: 0.2,
      life: 1,
    },
    landing: {
      design: 'iris',
      start: 1,
      end: 2.1,
      duration: 0.62,
      curve: 'coast',
      superellipse: 1,
      elasticness: 0.1,
      strength: 2,
      life: 1,
    },
    brewing: {
      design: 'shockwave',
      start: 1,
      end: 3,
      duration: 1,
      curve: 'superellipse',
      superellipse: 1,
      elasticness: 0.1,
      strength: 0.1,
      life: 2,
    },
    consumption: {
      design: 'galaxy',
      start: 0.8,
      end: 2.54,
      duration: 0.33,
      curve: 'coast',
      superellipse: 1,
      elasticness: 0.1,
      strength: 0.6,
      life: 1,
    },
    climax: {
      design: 'shockwave',
      start: 0.8,
      end: 3,
      duration: 0.29,
      curve: 'linear',
      superellipse: 1,
      elasticness: 0.1,
      strength: 0.1,
      life: 1,
    },
    vanish: {
      design: 'none',
      start: 1.3,
      end: 0.2,
      duration: 1.33,
      curve: 'superellipse',
      superellipse: -0.25,
      elasticness: 0.1,
      strength: 0.2,
      life: 2,
    },
  } as Record<RingMoment, RingEmission>,
  /** the portal’s disc and its sparks, as a share of the size its frame gives them */
  size: 1,
  /** how fast the vortex and the rays around the rim turn from the ring of silk’s landing on, as a share */
  spin: 1,
  /** how bright the portal’s light shines on the room, as a share */
  light: 1,
  /** how big the portal’s disc settles to through the delivery once the result flipped out of it, as a share of its full size, before Last Signal takes over */
  deliverySize: 0.8,
  /** seconds after the result flipped out of the portal, as its delivery begins, that the party effects the ingredients contributed burst out of its middle; a negative one bursts them out before, through the climax, though no sooner than the climax begins, the moment the portal knows the fusion succeeds */
  effectStart: 0.5,
  /** seconds into the fusion that the shadows of the portal’s light start to fade in, so the burst’s blaze, with the work and what was thrown into it dragged up to the portal, needn’t throw them dark and huge over the wall; before then it casts none and holds no slot of the shadow pool, which draws nothing for it */
  shadowStart: 1.34,
  /** seconds the shadows of the portal’s light take to fade in from their start; at 0 they fall fully at once */
  shadowFadeIn: 0.64,
  /** seconds into the climax by which the shadows of the portal’s light have faded out, as it draws the work and what was thrown into it into the light, where they would sweep ever larger over the room; from then on it casts none until the portal closes and gives up its slot of the shadow pool */
  shadowEnd: 0.66,
  /** seconds the shadows of the portal’s light take to fade out until their end, but from no sooner than the climax begins, which the portal can’t see coming; at 0 they drop at their end */
  shadowFadeOut: 1,
  /** radians per second the satellites circle the portal at while it brews */
  orbitSpeed: 1.2,
  /** radians per second a prop tumbles around its axis while it orbits */
  tumbleSpeed: 2.85,
  /** how big the result is as it flips out of the portal, as a share of its size, which it grows to from there over `resultGrowth` */
  resultStartSize: 0,
  /** seconds the result takes to grow from `resultStartSize` to its size once it flipped out of the portal, which its portrait grows it on for once the portal has closed */
  resultGrowth: 1.4,
  /** how the result grows to its size, see `resultCurves` of `climax.ts` */
  resultCurve: 'smooth' as ResultCurve,
  /** how far the result swings past its size as it grows, or bounces back off it, as a share of how far it grows: at 0.1, one popping out of nothing peaks at 110% of its size; at 0 it eases into its size */
  resultElasticness: 0.2,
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
