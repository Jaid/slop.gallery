import type {SoundTransformer} from '#src/lib/audio/transformers/TransformerChain.ts'
import type MoodScreen from './MoodScreen.ts'
import type {AmbienceLoop} from 'ambience-emitter'

/** what a kind of light is multiplied by while a mood holds: a color, whose channels pass that share of the light, and a gain on top */
export type MoodLight = {
  color: number
  gain: number
}

/** a gradient map in display space: the frame’s luminance picks a color from `shadow` over `midtone` to `highlight`, which replaces `strength` of the frame’s own color */
export type MoodGrade = {
  highlight: number
  midtone: number
  shadow: number
  strength: number
}

/** seconds a mood takes to come over the world and to leave it again */
export type MoodFade = {
  in: number
  out: number
}

/** how a mood’s loop comes and goes when it keeps a pace of its own, apart from the rest of the mood, like a room’s music: seconds in and out, and how loud it sounds along the way */
export type AmbienceFade = MoodFade & {
  /** how loud the loop sounds, 0–1, at a share (0–1) of its way in, which it retraces on its way out */
  level: (progress: number) => number
}

/** a loop a mood sounds, which takes no options */
export type MoodAmbience = new () => AmbienceLoop

/**
 * A spell over the whole world while something casts it, like a held prop that carries it, a fusion in progress or the room the listener is in, made of whatever it contributes, all fading in and out together, unless its ambience keeps a pace of its own: color filters (a gradient map over the finished frame and tints of the lights), a screen shader (drawn over the finished frame, like a vignette), an ambience (a loop sounding centered) and a sound transformer (which every sound of the world passes through).
 * Moods stack: several may show at once, like a room’s and that of the orb held in it, the filters of each over those of the moods beneath, their screens over all filters in the same order, the transformers one after the other.
 * Colors are packed sRGB.
 */
export default abstract class Mood {
  /** the loop that sounds while the mood holds, made anew each time it begins */
  readonly ambience?: MoodAmbience
  /** how the loop comes and goes, if at a pace of its own instead of along with the rest of the mood; the mood holds on until its loop is gone, too */
  readonly ambienceFade?: AmbienceFade
  /** how fast the mood comes and goes, if not at the mixer’s usual pace */
  readonly fade?: MoodFade
  /** ambient, hemisphere and directional lights: the fill and the sun */
  readonly fill?: MoodLight
  readonly grade?: MoodGrade
  abstract readonly id: string
  /** point and spot lights: the rooms’ lamps */
  readonly lamps?: MoodLight
  /**
   * the moment the mood shows at its strongest, in ms since it arrived in full, for moods whose screen varies in strength over time, like the Blizzard’s breathing frost: an artwork the mood is rendered into without AI shows it as it stands then, its screen drawn at this time, both its stay and the shaders’ time (see `heldScreenState` and `src/lib/rendering/moodArtwork.ts`); 0, the moment it has just arrived, without one
   */
  readonly peakTime?: number
  /** the screen shader drawn over the finished frame while the mood shows, one instance of its own, which the render pipeline builds in up front; see `MoodScreen` */
  readonly screen?: MoodScreen
  abstract readonly title: string
  /** what every sound of the world passes through while the mood holds, like the ringing of a room’s walls, taking as much of it as the mood shows */
  readonly transformer?: SoundTransformer

  /** whether the mood changes anything in an artwork it is rendered into, by a gradient map or a screen; the tints of the lights alone have nothing to light there (see `src/lib/rendering/moodArtwork.ts`) */
  get drawsIntoArtwork() {
    return Boolean(this.grade || this.screen)
  }
}
