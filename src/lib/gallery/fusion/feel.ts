/**
 * How a fusion looks and moves, apart from its timing: every knob of its choreography that is a matter of taste, in one place, each in the units it has or as a share of what the code draws by itself.
 * The game only reads it, wherever it draws the fusion; the fusion editor turns its knobs live.
 */
const feel = {
  /** how white-hot each new image of the brewing portal burns as it surfaces on its beat, as a share of `burnAt` */
  burn: 1,
  /** how far each new image is magnified as it punches in on its beat, as a share of `zoomAt` */
  zoom: 1,
  /** radians each new image and the vortex whip around after a beat; the image surfaces turned back by all of it and lands upright */
  whip: Math.PI * 2,
  /** how hard an ingredient’s image is stirred while it is half there, as a share of the portal’s own stirring */
  stir: 1,
  /** candela the portal’s light flares up to on each beat, which the portal triples */
  beatLight: 50,
  /** the share of its brewing light the portal’s light sags by toward the next beat, so that one flares out of the dark */
  beatSag: 0.3,
  /** how thick and white-hot the rim flares up on a beat, as a share */
  flare: 1,
  /** how bright the shockwave greeting each new image is, as the shockwaves’ strength */
  beatShockwave: 0.35,
  /** how far the ring of bent space running out after each beat bends the room, as a share of `turnWarp` */
  beatWarp: 1,
  /** how far a beat splits the image and the view bent around the disc into their colors, as a share */
  split: 1,
  /** how fast a shockwave runs out from the rim of the portal’s disc, in radii of the disc per second, the beats’ ripple of bent space riding it */
  shockwaveSpeed: 3.4,
  /** the portal’s disc and its sparks, as a share of the size its frame gives them */
  size: 1,
  /** how fast the vortex and the rays around the rim turn from the ring of silk’s landing on, as a share */
  spin: 1,
  /** how bright the portal’s light shines on the room, as a share */
  light: 1,
  /** radians per second the satellites circle the portal at while it brews */
  orbitSpeed: 1.45,
  /** radians per second a prop tumbles around its axis while it orbits */
  tumbleSpeed: 1.9,
  /** how many sparks stream into the portal and burst out of it, as a share of 160 streaming in and 220 in a burst, at most `sparkLayers` */
  sparks: 1,
  /** how brightly the sparks glow, as a share */
  sparkGlow: 1,
  /** how fast the sparks stream in and fly out of a burst, as a share */
  sparkSpeed: 1,
}

export type FusionFeel = typeof feel

export default feel
