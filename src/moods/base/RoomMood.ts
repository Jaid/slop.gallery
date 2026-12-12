import type {AmbienceFade, MoodFade} from './Mood.ts'

import {easing} from 'math/time'

import Mood from './Mood.ts'

/** seconds a room’s mood takes to come and to go as the listener walks in and out: quickly, so its acoustics follow them through the doorway, and alike both ways, so the moods of two rooms cross over evenly */
export const roomMoodFade: MoodFade = {
  in: 0.5,
  out: 0.5,
}

/**
 * How a room’s music comes and goes, apart from its acoustics: barely audible for its first 3 s (−78, −48 and −30 dB after each second), so passing through the room on the way elsewhere hardly brings it up, then up to full over the next 3 s (−18, −8 and 0 dB).
 * It goes the same way back, falling to −30 dB within 3 s of leaving, while the next room’s music only rises after its first 3 s, and stepping back in picks it up where it was.
 */
export const roomMusicFade: AmbienceFade = {
  in: 6,
  out: 6,
  level: easing.quintIn,
}

/** A mood that holds while the listener is in a room that names it, beneath whatever is cast over the world, made of what the room contributes, like its acoustics, a `reverberation` of what it is built of. */
export default abstract class RoomMood extends Mood {
  override readonly fade = roomMoodFade
}
