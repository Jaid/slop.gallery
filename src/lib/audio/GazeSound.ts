import type Gaze from '../gallery/interpretation/Gaze.ts'
import type {GazeMoment} from '../gallery/interpretation/Gaze.ts'
import type {Dart} from '../gallery/interpretation/ScanPath.ts'
import type {Vec3} from '../gallery/types.ts'
import type {GazeCue, GazeVoicing} from './gazeVoices.ts'
import type {AudioOutput, Hearing, HearingPath, Playback, Voice} from 'procedural-audio'

import {clamp} from 'math'
import playVoices, {absorptionCutoff, atContextTime, hearingPath, hearingShare, listenerPosition, shiftVoices} from 'procedural-audio'

import feel from '../gallery/interpretation/feel.ts'
import gazeVoices from './gazeVoices.ts'

/** what of a gaze its sound follows every frame */
export type HeardGaze = Pick<Gaze, 'moments' | 'power' | 'settled'>
/** the layers of a voicing held while the gaze plays */
type Layer = 'motion' | 'rest' | 'shine'
/** a layer held right now: the voices it holds, unless it is silent, and their playback */
type Held = {
  playback?: Playback
  voices: ReadonlyArray<Voice>
}

/** how far the gaze carries from its eye: at full level within 2 m, which a player watching a work stands within, and silent from 16 m on */
export const gazeHearing: Hearing = {
  near: 2,
  far: 16,
}
/** How fast a dart is, 0–1: its speed as a share of that of a dart across the whole work’s size, about the fastest the eye makes. */
export const paceOf = ({distance, duration}: Dart) => clamp(distance * (feel.saccade + feel.saccadeSpan) / Math.max(duration, 1e-3), 0, 1)
/**
 * What a recipe knows of the moment it sounds, see `GazeCue`, `variation` telling it apart from the same moment before: for a dart or the landing after one how far and how fast the eye moves, which the dart and the landing sound the higher and the louder for, by `feel.skimPitch` and `feel.skimLoudness`, a middling one as its recipe has it.
 */
export function gazeCue(moment: GazeMoment, variation: number): GazeCue {
  const dart = moment.kind === 'dart' || moment.kind === 'land' ? moment : undefined
  const pace = dart ? paceOf(dart) : 0.5
  return {
    distance: dart?.distance ?? 0,
    duration: dart?.duration ?? 0,
    pace,
    pitch: 2 ** (feel.skimPitch * (pace - 0.5)),
    loudness: 10 ** (feel.skimLoudness * (pace - 0.5) / 20),
    variation,
  }
}
/** seconds the held layers and the place the gaze is heard from take to follow the gaze, about two frames */
const following = 0.025
/** seconds a held layer swapped for another fades out over, as a review picks another */
const swap = 0.1
/** how many sounds every gaze played so far, which tells each from the next */
let played = 0
/** How many seconds after the moment its recipe begins, as the feel has the eye’s pop-in and vanishing sound later, and any other at once. */
const lateness = ({kind}: GazeMoment) => Math.max(0, kind === 'appear' ? feel.appearSound : kind === 'leave' ? feel.vanishSound : 0)
/** The seconds from a recipe’s start until it falls silent. */
const lengthOf = (voices: ReadonlyArray<Voice>) => Math.max(...voices.map(voice => (voice.delay ?? 0) + voice.duration))
/** Whether the context plays what it is given as it is given it: a live one once it runs, an offline one, like a render’s or a film’s, always, as it renders on as far as it is told. */
const sounding = (context: BaseAudioContext) => context.state === 'running' || typeof OfflineAudioContext !== 'undefined' && context instanceof OfflineAudioContext

/**
 * The sound of the curator’s gaze on a work, heard from its eye through an HRTF panner that follows it as it drifts, see {@link gazeHearing}: a recipe of {@link gazeVoices} for every moment of the gaze, like the eye popping in, darting on or vanishing, see {@link gazeCue}, the pop-in and the vanishing as late after their moment as the feel has them, and its layers held meanwhile, each as loud as the gaze has it.
 * It reads its voicing, `gazeVoices` unless it is given another, as it plays, so recipes and layers swapped there are heard at once. It owns every node it makes and lets go of them once it was stopped and the last of its sounds has rung out.
 */
export default class GazeSound {
  private readonly bus: GainNode
  private readonly context: BaseAudioContext
  /** when the last sound it played ends, in the context’s seconds */
  private end = 0
  private readonly held: Partial<Record<Layer, Held>> = {}
  /** how loud the eye’s last dart sounds by how fast it was, see {@link gazeCue}, which its motion is held as loud as */
  private moving = 1
  private readonly path: HearingPath
  private stopped = false

  /** A gaze’s sound on `output`, heard from its eye at `position`, sounding as `voices` has it, silent until it follows the gaze. */
  constructor({context, master}: AudioOutput, position: Vec3, private readonly voices: GazeVoicing = gazeVoices) {
    this.context = context
    this.path = hearingPath(context, position, gazeHearing)
    this.path.absorption.connect(master)
    this.bus = new GainNode(context)
    this.bus.connect(this.path.panner)
  }

  /**
   * Follows the gaze every frame, its eye at `position` now: it is heard from there, the air taking the more of its highs the farther the listener is, the layers swell and fade with its beam and with how much the eye rests on its spot, its motion as loud as its dart is fast, and every moment it told during its last update sounds.
   * A live context that doesn’t run yet, like before the player’s first click, hears none of it, as it would play everything it got meanwhile at once as it starts.
   */
  follow(position: Vec3, {moments, power, settled}: HeardGaze) {
    if (this.stopped || !sounding(this.context)) {
      return
    }
    const now = this.context.currentTime
    const {absorption, panner} = this.path
    for (const [axis, coordinate] of [panner.positionX, panner.positionY, panner.positionZ].entries()) {
      coordinate.setTargetAtTime(position[axis], now, following)
    }
    absorption.frequency.setTargetAtTime(absorptionCutoff(hearingShare(position, listenerPosition(this.context), gazeHearing)), now, 0.1)
    const dart = moments.findLast(moment => moment.kind === 'dart')
    if (dart) {
      this.moving = gazeCue(dart, 0).loudness
    }
    this.hold('shine', power, now)
    this.hold('rest', power * settled, now)
    this.hold('motion', power * (1 - settled) * this.moving, now)
    for (const moment of moments) {
      this.play(moment)
    }
  }

  /** Fades the layers out within `fade` seconds and lets go of every node once whatever it played last has rung out, wherever the eye was. */
  stop(fade = 0.15) {
    if (this.stopped) {
      return
    }
    this.stopped = true
    const now = this.context.currentTime
    for (const held of Object.values(this.held)) {
      held.playback?.stop(fade)
    }
    atContextTime(this.context, Math.max(this.end, now + fade) + 0.05, () => {
      this.bus.disconnect()
      this.path.panner.disconnect()
      this.path.absorption.disconnect()
    })
  }

  /** Holds the layer at `level`, starting it anew while its voicing has another than it holds. */
  private hold(layer: Layer, level: number, now: number) {
    const voices = this.voices[layer]
    let held = this.held[layer]
    if (held?.voices !== voices) {
      held?.playback?.stop(swap)
      held = {
        voices,
        playback: voices.length ? playVoices({
          context: this.context,
          master: this.bus,
        }, voices, {
          seed: `gaze:${layer}`,
          gain: 0,
          sustain: true,
        }) : undefined,
      }
      this.held[layer] = held
    }
    held.playback?.gain.setTargetAtTime(level, now, following)
  }

  /** Plays the recipe of its voicing for the moment, as late as the feel has it, unless it is silent. */
  private play(moment: GazeMoment) {
    const index = played++
    const recipe = this.voices[moment.kind](gazeCue(moment, Math.sin(index * 2.39996)))
    const late = lateness(moment)
    const voices = late > 0 ? shiftVoices(recipe, late) : recipe
    if (!voices.length) {
      return
    }
    playVoices({
      context: this.context,
      master: this.bus,
    }, voices, {seed: `gaze:${moment.kind}:${index}`})
    this.end = Math.max(this.end, this.context.currentTime + lengthOf(voices))
  }
}
