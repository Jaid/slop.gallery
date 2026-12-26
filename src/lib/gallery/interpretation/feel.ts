import type {WireframeOptions} from 'wireframe-mask'

import hsl from 'okhsl'

/**
 * How the curator’s gaze looks, moves and sounds while it interprets a work: every knob of it that is a matter of taste, in one place, but for how its eye comes out of the work and goes back into it, which its arrival has (`src/eye_arrivals`), each in the units it has or as a share of the work it looks at, whose size is the square root of its area.
 * The game only reads it, every frame, so the parts that read a knob into a uniform follow it live.
 */
const feel = {
  /** the eyeball’s radius, as a share of the work’s size, though never under 3.5 cm or over `eyeMax` */
  eyeSize: 0.1,
  /** the eyeball’s radius on a large work at most, in meters */
  eyeMax: 0.075,
  /** how far past the work’s edges the eye may float, as a share of its width and its height: anywhere from that far left of its left edge to that far right of its right one, and as far below and above it, as each work rolls */
  beyond: 0.1,
  /** how far inside the work’s edges the eye floats where it had no room so, as a share of its width and its height, rolled again; where it has none there either, it floats in front of the work’s middle */
  within: 0.1,
  /** how far in front of the frame the eye floats, as a share of the work’s size */
  out: 0.4,
  /** how much nearer or farther than `out` the eye may float, as a share of it, as each work rolls */
  outSpread: 0.2,
  /** how far the eye drifts about where it floats, as a share of the work’s size */
  wander: 0.05,
  /** how far the eye leans after what it looks at, as a share of the way there */
  lean: 0.12,
  /** how often the eye glances at whoever watches it, on average every that many seconds, or never at 0 */
  glanceEvery: 6,
  /** how many seconds a glance at whoever watches lasts */
  glanceFor: 1,
  /** how far from the work’s middle the eye perceives whoever watches, in meters of a rough walk, as `perceptualDistance` has it, which counts climbing threefold: within that, in front of the work, with nothing between them and the eye and its middle in their view, it glances at them and looks at them before it vanishes; otherwise it keeps to the work, looking at its middle instead */
  perception: 12,
  /** how brightly the iris glows from within */
  irisGlow: 1.4,
  /** how brightly the pupil shines while it casts its beam */
  pupilGlow: 1,
  /** how bloodshot the white of the eye is, from 0 for none to 1 */
  bloodshot: 0.5,
  /** how far the iris’ hue follows the light’s, from 0 for its own green to 1 for the light’s */
  irisHue: 0.5,
  /** the light of the gaze, which the beam, the X-ray in the spot and the pupil glow in, in OkHSL */
  light: {
    /** its hue on a work without color to speak of, like a gray one: a vivid azure; on any other, it takes the hue farthest from all the work shows much of, so it stands apart from the work */
    hue: 220,
    saturation: 100,
    lightness: 70,
  },
  /** how bright the beam is */
  beam: 0.04,
  /** how wide the beam’s glow is where it meets the work, as a share of the spot’s radius */
  beamWidth: 0.4,
  /** how much dust drifts in the beam, from 0 for a clean beam */
  haze: 0.3,
  /** the radius of the spot the eye looks at, which shows the work’s X-ray, as a share of the work’s shorter side */
  spot: 0.5,
  /** how much of the spot’s radius its edge fades out over */
  feather: 0.5,
  /** how brightly the wireframe’s lines glow in the spot */
  lines: 4,
  /** how brightly a radiograph an AI painted of the work glows in the spot instead of a wireframe (`?xray_engine=ai`), which glows all over rather than along lines */
  radiograph: 1.2,
  /** how brightly the ring round the spot glows */
  rim: 0.2,
  /** how many seconds a spot the eye moved on from takes to fade to a third */
  afterglow: 0.5,
  /** the options of `wireframe-mask` the wireframe in the spot is drawn with (`?xray_engine=local`), any left out at the package’s defaults: a sparse mesh, dim but along the work’s edges, which it traces far apart, with hairlines and small dots; a new object draws it anew, as the review sets it */
  wireframe: {
    spacing: 20,
    relax: 4,
    trace: 20,
    width: 0.5,
    vertices: 1,
    mesh: 0.1,
  } as WireframeOptions,
  /** how deep the scanlines across the spot are */
  scanlines: 1,
  /** how far the X-ray in the spot sways as if seen through water, in its pixels, 1024 along the work’s longer side, about as far as it wavers finer on top and its lines shimmer; 0 holds it still */
  sway: 3,
  /** about how many times a second the X-ray’s sway undulates, which wavers finer on top nearly thrice as often */
  swayRate: 0.9,
  /** how many seconds the eye rests on a spot, the middle of how long, give or take */
  dwell: 0.8,
  /** how many seconds a glance from one spot to the next takes at least */
  saccade: 0.1,
  /** how many seconds longer a glance takes across the whole work’s size */
  saccadeSpan: 0.2,
  /** how far the eye likes to look on from where it looks, as a share of the work’s size */
  reach: 0.3,
  /** how much the eye prefers the busy parts of a work, the ones its X-ray shows bright, like where its wireframe draws dense, to its plain ones */
  focus: 4,
  /** how far the eye drifts about the spot it rests on, as a share of the spot’s radius */
  drift: 0.2,
  /** how many octaves higher the eye’s fastest darts sound than its slowest, and their landings, around a middling one, as `GazeSound` has them follow how fast the eye moves */
  skimPitch: 1,
  /** how many decibels louder the eye’s fastest darts sound than its slowest, and their landings, around a middling one */
  skimLoudness: 10,
  /** how many seconds a work hangs before the eye pops in, so it doesn’t startle whoever just hung it, also where the caption is written meanwhile; on a work hanging that long already, like one the curator is asked to interpret where it hangs, it pops in at once */
  delay: 2,
  /** how many seconds the eye skims the work at least, from when it popped in or, where the work’s X-ray comes only later, from when its beam lights to show it, also where the caption is written sooner, as a fusion shows its result no sooner than its own minimum; only then does it vanish, after which the work’s name plate rolls to the caption */
  minimum: 8,
  /** how many seconds after it popped in the eye waits at most for the work’s X-ray where the caption is written by then, looking about with its beam out, before it vanishes without having shown any: a radiograph an AI paints (`?xray_engine=ai`) takes about ten seconds, twelve and a half at the most so far, a wireframe a tenth of a second; it doesn’t wait for one that failed */
  xrayPatience: 15,
  /** how many seconds the eye looks at whoever watches it a last time before it vanishes */
  farewell: 0.3,
  /** how many seconds after the eye has vanished the work’s name plate rolls to the caption */
  plateDelay: 0.4,
}

export type GazeFeel = typeof feel

/** the eye’s colors */
export const gazePalette = {
  sclera: hsl.integer(84, 34, 90),
  vein: hsl.integer(27, 97.5, 38),
  blush: hsl.integer(22, 70, 72),
  nerve: hsl.integer(18, 62, 58),
}
/** the iris’ colors in OkHSL, green round the hue of `irisHome`, which `irisHue` turns toward the light’s */
export const irisPalette = {
  inner: [96, 92, 74],
  outer: [142, 96, 48],
  limbus: [150, 60, 9],
} as const satisfies Record<string, readonly [number, number, number]>
/** the hue the iris’ colors are green round */
export const irisHome = 145

export default feel
