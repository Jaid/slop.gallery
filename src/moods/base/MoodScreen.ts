import type {Node} from 'three/webgpu'

import {float, time, uniform} from 'three/tsl'

/** how far a mood with a screen has come, as `MoodMixer` tells it every frame it shows */
export type ScreenShowing = {
  /** the furthest its fade has come since it began showing this time, 0–1, linear in time */
  arrival: number
  /** how far its fade stands now, 0–1, linear in time */
  progress: number
  /** how strongly it shows now, 0–1, eased like its color filters */
  strength: number
}

/** what a screen draws by, as nodes: how far its mood has come and the shaders’ time, see {@link MoodScreen} */
export type ScreenState = {
  /** the furthest the mood’s fade has come since it began showing this time, 0–1 and linear in time */
  arrival: Node<'float'>
  /** how much of what came is still there, 0–1: 1 while the mood comes in or holds, falling as it leaves */
  presence: Node<'float'>
  /** seconds since the mood arrived in full, 0 until then */
  stay: Node<'float'>
  /** how strongly the mood shows, 0–1, eased in and out like its color filters */
  strength: Node<'float'>
  /** the seconds whatever moves regardless of the mood follows, like blowing snow */
  time: Node<'float'>
}

/** The state of a screen whose mood arrived in full `seconds` ago and holds, by constants, for drawing it into a still image like an artwork; at `seconds` 0, like under `?fade=false&frozen_time=0`, the mood has just arrived. */
export function heldScreenState(seconds = 0): ScreenState {
  return {
    arrival: float(1),
    presence: float(1),
    stay: float(seconds),
    strength: float(1),
    time: float(seconds),
  }
}

/**
 * A screen shader a mood draws over the finished frame while it shows, like the Atelier’s painted vignette, instead of or along with color filters.
 * The render pipeline builds every mood’s screen in once, after the moods’ gradient maps and before the dither, and runs each only while its mood shows, so a mood coming over the world compiles nothing. Those showing draw one over the other like their moods stack, the room’s beneath the one cast over the world (see `src/lib/rendering/moodScreens.ts`).
 * Its uniforms tell it how far its mood has come, which `MoodMixer` writes every frame: what it draws can play out as the mood comes in, along with {@link arrival}, go on from there for as long as the mood holds, along with {@link stay}, and leave in a way of its own as {@link presence} falls, or simply fade with {@link strength}. What moves regardless of the mood follows TSL’s `time`, which stands still with the frozen world and under `?frozen_time`, as {@link stay} does.
 * `draw` reads all of them from the state it is handed rather than from the uniforms themselves, so the same screen can also be drawn as it stands at one moment, like into an artwork made without AI (see {@link heldScreenState} and `src/lib/rendering/moodArtwork.ts`).
 * It works in display space, after tone mapping, and places what it draws by `screenUV` and `screenSize`, which also hold in captures of any size.
 */
export default abstract class MoodScreen {
  /** the furthest the mood’s fade has come since it began showing this time, 0–1 and linear in time: it rises along with the fade in and holds while the mood leaves, so whatever played out as the mood came stays as it was */
  readonly arrival = uniform(0)
  /** where in the stack of the screens showing this one draws, 0 at the bottom, or −1 while it doesn’t show */
  readonly layer = uniform(-1, 'int')
  /** how much of what came is still there: 1 while the mood comes in or holds, falling linearly to 0 as it leaves, and rising again if it is asked back before it is gone */
  readonly presence = uniform(0)
  /** seconds since the mood arrived in full, by the shaders’ `time`, and 0 until then: whatever played out along {@link arrival} can go on along it seamlessly, like strokes that were painted drying and being painted again. A mood shown in full at once, like under `?fade=false`, has just arrived. */
  readonly stay = uniform(0).onRenderUpdate(({time: now}) => this.staying(now))
  /** how strongly the mood shows now, 0–1, eased in and out like its color filters */
  readonly strength = uniform(0)
  /** the shaders’ `time` at which the mood arrived in full, once it has */
  private arrived?: number

  /** the state the render pipeline draws the screen by: its uniforms, which `MoodMixer` writes, and TSL’s `time` */
  get live(): ScreenState {
    return {
      arrival: this.arrival,
      presence: this.presence,
      stay: this.stay,
      strength: this.strength,
      time,
    }
  }

  /** whether the screen draws anything this frame */
  get showing() {
    return this.strength.value > 0
  }

  /** The frame’s color in display space with the screen drawn over it as far as `state` tells its mood has come; built once with the render pipeline, by {@link live}, and only run while {@link showing}. */
  abstract draw(frame: Node<'vec3'>, state: ScreenState): Node<'vec3'>

  /** Stops drawing, once the mood is gone. */
  hide() {
    this.arrived = undefined
    this.arrival.value = 0
    this.presence.value = 0
    this.strength.value = 0
  }

  /** Draws as far as the mood has come. */
  show({arrival, progress, strength}: ScreenShowing) {
    this.arrival.value = arrival
    this.presence.value = arrival > 0 ? Math.min(1, progress / arrival) : 0
    this.strength.value = strength
  }

  /** The seconds since the mood arrived in full at `now`, the shaders’ time in seconds, which every frame tells. */
  staying(now: number) {
    if (this.arrival.value < 1) {
      this.arrived = undefined
      return 0
    }
    this.arrived ??= now
    return now - this.arrived
  }
}
