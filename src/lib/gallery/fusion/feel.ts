import type {RingDesign, RingWay} from '#src/portal_rings/index.ts'
import type {RingMoment} from '#src/portal_rings/moments.ts'
import type {ResultCurve} from './climax.ts'

/** the ways an ingredient’s image can mix with the vortex where it doesn’t fully cover it, as image editors blend a layer: over it as it is, darkening it, lightening it, deepening its contrast, or lending it the image’s light and shade */
export const avatarBlends = ['normal', 'multiply', 'screen', 'overlay', 'luminosity'] as const
export type AvatarBlend = typeof avatarBlends[number]
/** the parts of a fusion whose portal shows the ingredients’ images: each ingredient’s introduction on its beat, and the turns of the brewing */
export type AvatarPhase = 'brewing' | 'introduction'
/** How the portal frames an ingredient’s image, its avatar, through a part of the fusion; an orb’s contents and the result always fill the disc as they are. */
export type AvatarFraming = {
  /** how it mixes with the vortex below full opacity, see {@link avatarBlends} */
  blend: AvatarBlend
  /** how far it fades into the vortex toward its rim, as a share of its radius */
  feather: number
  /** how fully it covers the vortex, 0–1: below 1, the vortex shows through it, mixed in by its blend, which gives way to the image as it is toward 1 */
  opacity: number
  /** its radius as a share of the portal’s, leaving the vortex visible around it */
  reach: number
  /** how far it opens out from the portrait’s crop toward the largest inscribed circle, as a share */
  room: number
}

/**
 * How one of a fusion’s moments sends out its shockwave, and which portal ring draws it.
 * Its way runs from its start to its end along its tween. Both are multiples of the portal’s radius at emission, or of its current radius on every frame if `linked`; see `travel` of `PortalRing`.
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
  /** how the portal frames the ingredients’ images through their introduction and through the turns of the brewing */
  avatars: {
    introduction: {
      room: 0.3,
      reach: 1,
      feather: 0.2,
      opacity: 1,
      blend: 'normal',
    },
    brewing: {
      room: 0,
      reach: 0.9,
      feather: 0.5,
      opacity: 0.8,
      blend: 'overlay',
    },
  } as Record<AvatarPhase, AvatarFraming>,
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
      design: 'quasar',
      linked: true,
      start: 0.7,
      end: 1.5,
      duration: 0.67,
      curve: 'superellipse',
      superellipse: 0.5,
      elasticness: 0.1,
      strength: 3,
      life: 0.95,
    },
    inhalation: {
      design: 'crown',
      linked: true,
      start: 1,
      end: 5,
      duration: 1,
      curve: 'coast',
      superellipse: 1,
      elasticness: 0.1,
      strength: 1,
      life: 1,
    },
    introduction: {
      design: 'none',
      linked: true,
      start: 0.8,
      end: 2,
      duration: 0.5,
      curve: 'coast',
      superellipse: 1,
      elasticness: 0.3,
      strength: 1,
      life: 0.5,
    },
    catch: {
      design: 'pinwheel',
      linked: true,
      start: 1,
      end: 2,
      duration: 0.62,
      curve: 'coast',
      superellipse: 1,
      elasticness: 0.1,
      strength: 0.7,
      life: 1,
    },
    landing: {
      design: 'iris',
      linked: true,
      start: 0.1,
      end: 1.8,
      duration: 0.3,
      curve: 'smooth',
      superellipse: 1,
      elasticness: 0.2,
      strength: 3,
      life: 1,
    },
    brewing: {
      design: 'shockwave',
      linked: false,
      start: 0.7,
      end: 3,
      duration: 1,
      curve: 'superellipse',
      superellipse: 1.5,
      elasticness: 0.1,
      strength: 0.1,
      life: 1.8,
    },
    consumption: {
      design: 'gyroscope',
      linked: true,
      start: 1.1,
      end: 2,
      duration: 1.3,
      curve: 'superellipse',
      superellipse: 0.3,
      elasticness: 0.1,
      strength: 1,
      life: 1,
    },
    climax: {
      design: 'anvil',
      linked: false,
      start: 0.5,
      end: 1,
      duration: 0.8,
      curve: 'coast',
      superellipse: 0.5,
      elasticness: 0.1,
      strength: 1,
      life: 1,
    },
    vanish: {
      design: 'none',
      linked: false,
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
  /** seconds at least from the strike until the fusion’s first beat, a pulse, so both keep time with what follows: the paint of the hung work peels off it and circles where the portal will open, for as much longer as the portal still loads, see `Pigment.ts` */
  overture: 4 / 3,
  /** seconds the circling paint takes to contract into a small ball once the portal has loaded, right on the first beat, on which the singularity tears open in it */
  contraction: 0.3,
  /** the portal’s disc and its sparks, as a share of the size its frame gives them */
  size: 1,
  /** the farthest the portal floats out in front of its work, in meters: 45% of the way across the room where that is less, so the orbit passes clear of the walls, but never nearer than 95 cm, unless this is */
  portalDistance: 1.6,
  /** how fast the vortex and the rays around the rim turn from the landing beat on, as a share */
  spin: 1,
  /** how bright the portal’s light shines on the room, as a share */
  light: 1,
  /** how big the portal’s disc settles to through the delivery once the result flipped out of it, as a share of its full size, before Last Signal takes over */
  deliverySize: 0.8,
  /** seconds after the result flipped out of the portal, as its delivery begins, that the party effects the ingredients contributed burst out of its middle; a negative one bursts them out before, through the climax, though no sooner than the climax begins, the moment the portal knows the fusion succeeds */
  effectStart: 0.2,
  /** seconds into the fusion that the shadows of the portal’s light start to fade in, so the burst’s blaze, with the work and what was thrown into it dragged up to the portal, needn’t throw them dark and huge over the wall; before then it casts none and holds no slot of the shadow pool, which draws nothing for it */
  shadowStart: 1.34,
  /** seconds the shadows of the portal’s light take to fade in from their start; at 0 they fall fully at once */
  shadowFadeIn: 0.64,
  /** seconds into the climax by which the shadows of the portal’s light have faded out, as it draws the work and what was thrown into it into the light, where they would sweep ever larger over the room; from then on it casts none until the portal closes and gives up its slot of the shadow pool */
  shadowEnd: 0.66,
  /** seconds the shadows of the portal’s light take to fade out until their end, but from no sooner than the climax begins, which the portal can’t see coming; at 0 they drop at their end */
  shadowFadeOut: 1,
  /** strength of Vacuum’s pinch and release halfway through the inhalation */
  chargePower: 1.2,
  /** how far a tether bows ahead as it sets its satellite going, as a share of its length */
  firstBow: 0.42,
  /** how far a tether bows ahead at full speed, as a share of its length, until it snaps on the landing beat */
  lastBow: 0.5,
  /** seconds of the choreography after the ignition that the tethers hang straight again after their first bow, see `pull.ts` */
  straightAfter: 0.72,
  /** seconds after the landing beat that a satellite’s half of its snapped tether has dissolved */
  tailLinger: 2,
  /** how long the marks of a trail glow behind the satellites while the portal whirls those around, as a share of about half a lap at full speed */
  trailLife: 1,
  /** how long those glow that the satellites lay down once the landing beat has knocked them off their circle, like `trailLife` */
  flightLife: 2,
  /** seconds after the landing beat, or before it if negative, that the satellites lay down no more of their trails, no later than when they are back in their orbit */
  trailUntil: 0.97,
  /** meters ahead of there over which the satellites lay down ever fainter marks, so a trail runs out as softly where they leave it as at its old end, 0 for a clean cut */
  trailTaper: 6,
  /** seconds a trail takes to dissolve in place once the satellites lay down no more of it */
  trailDrying: 0.5,
  /** extra meters a satellite can swing out on the landing beat before easing back by the first turn */
  landingKick: 0.5,
  /** radians per second the satellites circle the portal at while it brews */
  orbitSpeed: 1.2,
  /** radians per second a prop tumbles around its axis while it orbits */
  tumbleSpeed: 2.85,
  /** meters per second the result flies straight up out of the portal’s middle with: at 7 it rises about 2.3 m over the portal; it goes with `launchFlip`, see there */
  launchUp: 7,
  /** meters per second the result flies out into the room with, straight out of the wall, on top of `launchUp`: at 2 it flies clear of the portal’s disc rather than turning back through it, and comes to rest 2–4 m in front of the portal on an open floor */
  launchOut: 2,
  /** radians per second the result flips around the wall’s horizontal with as it flies out, its top tipping toward the room, or toward the wall below 0. How far it has turned as it comes down decides which way its artwork lands, so it goes with `launchUp`: thrown up at 7 m/s, a flip from 9.9 to 10.5 turns it about one and a half times and lands every work face up on an open floor */
  launchFlip: 10.3,
  /** radians per second the result turns around the vertical with as it flips, which keeps the flip from looking mechanical; the more it turns, the more a work taller than wide, flipping about its middle axis, tumbles off it and lands face down */
  launchTwist: 0.4,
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
