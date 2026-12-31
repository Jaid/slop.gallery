import type {CanvasMaterialId} from '#src/canvas_materials/lib/canvasMaterialIds.ts'
import type {CanvasParameters} from '#src/canvas_materials/lib/shaderParameters.ts'
import type {PortraitFrameId} from '#src/frames/lib/frameParameter.ts'
import type {PartyEffect} from '#src/party_effects/index.ts'
import type {FrameReservation, FrameSize} from '../preparation/frameGeometry.ts'
import type {Portrait, Vec3} from '../types.ts'
import type {IngredientLatch, IngredientLook} from './FusionRecipe.ts'
import type {PortalFrame} from './portalFrame.ts'
import type {FusionTiming} from './timing.ts'

import {clamp} from 'math'

import worldClock from '../../worldClock.ts'
import {vanishRingOver} from './envelope.ts'
import feel from './feel.ts'
import {implosion, introSeconds} from './intro.ts'
import {canCoast, effectDelay, firstTurn, fusionTimingFor, nextTurn, vanished} from './timing.ts'

/** the ingredient thrown into the hung portrait */
export type FusionPartner = {
  /** for an item, whether a success uses it up, like an orb, instead of spitting it back out */
  consumed?: boolean
  id: string
  /** a loose portrait, which the result replaces along with the hung one; or an item, which the portal spits back out unless it is consumed */
  kind: 'item' | 'portrait'
  /** for an item, whether it is a glass orb, which is much smaller than a portrait */
  orb?: boolean
  /** for an item a success uses up, the prop id of what it leaves of the item (see `FusionRemains`), which the portal holds hidden in its middle and spits out after the result */
  remains?: string
}
/** where and how hard what was thrown struck the hung portrait, which opened the fusion */
export type FusionImpact = {
  /** where the middle of what was thrown was as they met, in the world */
  center: Vec3
  /** how fast the thrown one was moving, in m/s */
  speed: number
}
export type FusionSpec = {
  /** the swirl’s color, like an orb’s glow; the portal’s own otherwise */
  color?: number
  /** the party effects the portal shows besides its own choreography around the result flipping out, when the feel has them burst out (see {@link Fusion.effectsAt}), as the ingredients contributed them */
  effects: ReadonlyArray<PartyEffect>
  /** the strike that opened it, unless it was opened otherwise, like by a test */
  impact?: FusionImpact
  /** how the intro’s ember latches each ingredient on, the hung portrait first, one for each of the fusion’s 2–4 ingredients, which it yanks in on a beat of its own */
  latches: ReadonlyArray<IngredientLatch>
  /** what the portal shows of the ingredients in turn, the hung portrait’s image first: their images, of which more can surface later, like a prop’s photograph, or what fills its disc in an image’s stead, the contents of an orb; an ingredient with nothing to show, like the Transparent Orb, shows nothing */
  looks: Array<IngredientLook>
  partner: FusionPartner
  /** the hung portrait, the fusion’s first ingredient, which the portal opens in front of and the result replaces */
  work: Pick<Portrait, 'frame' | 'height' | 'id' | 'position' | 'rotation' | 'width'>
}
export type FusionOutcome = {
  /** seconds into the fusion that the climax or the fizzle starts, or that the fusion was aborted, negative before its first beat */
  at: number
  /** A failure learned only after release can’t undo the swing the player has already seen. */
  interruptedSwing?: boolean
  kind: 'abort' | 'failure' | 'success'
}
/** an image kept ready to show until released */
export type ImageHold = {
  ready: Promise<unknown>
  release: () => void
}
/** the result of a fusion as it came in: its image, the size of its frame in meters and the maps its image came with, if any */
export type FusionResult = FrameSize & Pick<Portrait, 'maps' | 'source'>
export type FusionOptions = {
  /** whether a portal showing the fusion tells once it has loaded, which the first beat waits for (see {@link Fusion.begin}), as long as {@link openingPatience} at most; without one, the first beat falls right with the strike */
  awaited?: boolean
  frame: PortalFrame
  /** Keeps the result ready to show from before the climax until the fusion closes, so the result flips out already decoded. */
  hold?: (image: Blob | string) => ImageHold
  /** Called once when the fusion is over and its portal closed. */
  onClose?: (fusion: Fusion) => void
  /** whether a portal showing the fusion draws its result ahead, which the result waits for before its climax (see {@link Fusion.rehearsed}), as long as {@link resultPatience} at most */
  rehearsed?: boolean
  /** Reserves the exact moulding as soon as the result comes in, which the portal draws ahead, nothing where the work keeps its own. Releases an untaken one when the portal closes. */
  reserveFrame?: (frame: PortraitFrameId | undefined, size: FrameSize) => FrameReservation | undefined
  timing?: FusionTiming
}

/** seconds into the fusion that a wait lasts until, or a function telling them anew every time it looks at the clock */
type Due = (() => number) | number

/** how long a wait sleeps at most before it looks at the clock again, in ms; a frozen or throttled clock must not oversleep the timeline */
const poll = 100
/** seconds after the strike that the first beat falls at the latest, however far its portal has loaded, so one that can’t draw, like one of a page in a background tab, doesn’t hold the fusion up forever */
export const openingPatience = 10
/** seconds by the fusion’s clock that a result which came in waits at most for its portal to have drawn it ahead, after which it shows however far that got, so a portal that can’t draw, like one of a page in a background tab, doesn’t brew forever */
export const resultPatience = 30
let opened = 0

/**
 * A fusion as the gallery shows it: paint peels off the hung portrait as it is struck and circles in front of it until the portal has loaded, which then opens in it on the fusion’s first beat with its intro, which brings the portrait and what was thrown into it into orbit around it, while the portal shows their images in turn.
 * The director tells it how the fusion went and waits for its timeline: a result never shows before {@link FusionTiming.minimum} and flips out after the climax, while a failure only waits for the intro and hands everything back after the fizzle.
 * Its own clock counts from that first beat, so it is negative before, and stands still at the moment the paint starts to contract while the portal still loads. It runs on the world’s (`worldClock`), which the renderer follows too, like both follow the virtual clock of the film script: it stands still while the world is frozen, so the fusion goes on right where it stood, while the image model keeps working.
 */
export default class Fusion {
  /** seconds into the fusion that the player broke it off, by jumping into its portal */
  canceledAt?: number
  /** whether the portal has closed and the fusion is over */
  closed = false
  /** seconds into the fusion that the result flipped out of the portal */
  emergedAt?: number
  readonly frame: PortalFrame
  /** unique among the fusions of the page */
  readonly id = ++opened
  outcome?: FusionOutcome
  /** images its ingredients still contribute, like a prop’s studio photograph in the making, which the first beat waits for too */
  pendingImages = 0
  /** the result once it is in: the fused image, or the hung portrait’s own where nothing was contributed to fuse it with, with its size and maps */
  result?: FusionResult
  /** seconds into the fusion that the result came in, after which it waits for its image to decode and its portal to draw it ahead before its climax */
  resultAt?: number
  /** the canvas material the result’s image will be on, or none for a flat image, which the director decides as the portal opens, so the portal has it compiled by the time the result flips out */
  resultCanvasMaterial?: CanvasMaterialId
  /** the values the result’s image sets for shader parameters of its canvas material, which the director decides along with it */
  resultCanvasParameters?: CanvasParameters
  /** the frame the result will wear, or the default frame for none, which the director rolls as the portal opens, so the portal has it ready by the time the result flips out */
  resultFrame?: PortraitFrameId
  /** the exact moulding kept for the result once it came in, which the portal draws ahead; none where the work keeps the one it has */
  resultMoulding?: FrameReservation['geometry']
  /** aborted once the player breaks the fusion off, which makes the image model give up */
  readonly signal: AbortSignal
  readonly spec: FusionSpec
  /** when it was opened by the strike, by the world’s clock */
  readonly struckAt = worldClock.now()
  readonly timing: FusionTiming
  /** when its first beat falls, by the world’s clock, once that is known */
  private beatAt?: number
  private readonly canceller = new AbortController
  private readonly hold?: FusionOptions['hold']
  private readonly holds: Array<ImageHold> = []
  private readonly onClose?: FusionOptions['onClose']
  /** resolves when the fusion closes, which wakes every wait */
  private readonly over = Promise.withResolvers<void>()
  /** resolves once its portal drew the result ahead, see {@link rehearsed}; none where no portal does */
  private readonly rehearsal?: PromiseWithResolvers<void>
  private releaseFrame?: () => void
  private readonly reserveFrame?: FusionOptions['reserveFrame']

  constructor(spec: FusionSpec, {awaited = false, frame, hold, onClose, rehearsed = false, reserveFrame, timing = fusionTimingFor(spec.latches.length)}: FusionOptions) {
    this.spec = spec
    this.signal = this.canceller.signal
    this.frame = frame
    this.timing = timing
    this.hold = hold
    this.onClose = onClose
    this.reserveFrame = reserveFrame
    if (rehearsed) {
      this.rehearsal = Promise.withResolvers()
    }
    if (!awaited) {
      this.beatAt = this.struckAt
    }
  }

  /** whether the moment of its first beat is known, as its portal has loaded or the fusion waited for that long enough */
  get begun() {
    return this.beatAt !== undefined || this.elapsed() > -feel.contraction
  }

  /** seconds after the result flipped out that the party effects burst out of the portal’s middle, as the feel has them, negative for before it, through the climax, though no sooner than the climax begins */
  get effectDelay() {
    return effectDelay(feel.effectStart, this.timing)
  }

  /** seconds the portal stays open after the result flipped out: until it has vanished after its delivery, or longer while the vanish’s shockwave, which outlives the disc, or an effect goes on, however late it burst out */
  get outro() {
    return Math.max(vanished(this.timing), vanishRingOver(this.timing), ...this.spec.effects.map(effect => this.effectDelay + effect.duration))
  }

  /** Ends the fusion right away, wherever it is: everything snaps back, and the portal closes. Does nothing once it is over. */
  abort() {
    if (this.closed) {
      return
    }
    this.outcome ??= {
      kind: 'abort',
      at: this.elapsed(),
    }
    this.close()
  }

  /** Adds an image the portal shows from its next turn on. */
  addImage(image: Blob | string) {
    if (!this.closed) {
      this.spec.looks.push({source: image})
    }
  }

  /** Tells the fusion that its portal has loaded all it shows until it brews, so the paint contracts and the first beat falls: as soon as that is done, but no sooner than {@link feel}’s `overture` after the strike. Does nothing the second time. */
  begin() {
    if (this.beatAt === undefined) {
      const now = worldClock.now()
      // The clock runs on from where it stands.
      this.beatAt = now - this.elapsed(now) * 1000
    }
  }

  /**
   * Breaks the fusion off while it still brews, as the player does by jumping into its portal: the portal recoils at once, {@link signal} tells the image model to give up, and the fusion fails like one that went wrong as the next turn of the images begins, no sooner than the end of its intro.
   * A result that came in early, like one made locally without AI, which is ready at once, only shows once its climax begins, so until then it still brews as far as the player can tell, and breaking it off drops the result.
   * Returns whether it broke off, which it doesn’t yet while the singularity it opens with sucks everything in, so a player who dunked what they threw in and is still in the air right in front of it doesn’t break it off as it opens, and no longer does once the climax or the fizzle has begun.
   */
  cancel() {
    if (!this.brewing() || this.elapsed() < introSeconds(implosion, this.timing)) {
      return false
    }
    const elapsed = this.elapsed()
    this.canceledAt = elapsed
    this.canceller.abort(new DOMException('The player broke the fusion off.', 'AbortError'))
    this.failAt(nextTurn(elapsed, this.timing)).catch(() => this.close())
    return true
  }

  /** Seconds into the fusion that the party effects burst out of the portal’s middle, once it succeeds: {@link effectDelay} after the result flips out, which the climax foresees until the director commits it; none for a fusion that fails or has no outcome yet. */
  effectsAt() {
    const {emergedAt, outcome, timing} = this
    if (outcome?.kind !== 'success') {
      return
    }
    return (emergedAt ?? outcome.at + timing.climax) + this.effectDelay
  }

  /** Seconds into the fusion, from its first beat on: negative before, counting down from {@link feel}’s `overture` and standing still where the paint starts to contract until {@link begin} or for as long as {@link openingPatience} lets it. */
  elapsed(now = worldClock.now()) {
    if (this.beatAt !== undefined) {
      return (now - this.beatAt) / 1000
    }
    const {contraction, overture} = feel
    const since = this.sinceStrike(now)
    return Math.max(Math.min(since - overture, -contraction), since - openingPatience)
  }

  /** Marks the result as committed: it flips out of the portal now, which closes once its {@link outro} is over, as the feel has it by then, which the fusion editor may change meanwhile. */
  emerge() {
    if (this.closed || this.outcome?.kind !== 'success' || this.emergedAt !== undefined) {
      return
    }
    const emergedAt = Math.max(this.elapsed(), this.outcome.at + this.timing.climax)
    this.emergedAt = emergedAt
    this.closeAt(() => emergedAt + this.outro).catch(() => this.close())
  }

  /** Has the first beat wait for an image still in the making, which the portal shows from its next turn on once it is there. */
  async expectImage(image: Promise<Blob | string>) {
    this.pendingImages++
    try {
      this.addImage(await image)
    } catch {
      // The ingredient then shows nothing.
    } finally {
      this.pendingImages--
    }
  }

  /** Shows the failure, no sooner than the end of the intro, as it need not wait for the minimum: the portal fizzles out, the hung portrait flies back to its wall and what was thrown into it is spat out. Resolves once all of it is back, also when the fusion was already failing, like one the player broke off. */
  async fail() {
    if (this.outcome?.kind === 'failure') {
      await this.over.promise
      return
    }
    if (this.settled()) {
      return
    }
    await this.failAt(Math.max(this.elapsed(), this.timing.intro))
  }

  /** Ends the fusion once its director is done with it. One whose result flipped out stays open until its outro is over; any other is aborted. */
  finish() {
    if (this.emergedAt === undefined) {
      this.abort()
    }
  }

  /** Where the result starts its flight: at the portal’s middle, facing the room like the hung portrait did, thrown up and out into the room with a forward flip, as the feel launches it. */
  launch(): Required<Pick<Portrait, 'position' | 'rotation' | 'spin' | 'velocity'>> {
    const {center, normal, tangent} = this.frame
    const {launchFlip, launchOut, launchTwist, launchUp} = feel
    return {
      position: [...center],
      rotation: this.spec.work.rotation,
      velocity: [normal[0] * launchOut, launchUp, normal[2] * launchOut],
      // Around the wall’s horizontal, the top tips toward the room; a little yaw keeps the flip from looking mechanical.
      spin: [tangent[0] * launchFlip, launchTwist, tangent[2] * launchFlip],
    }
  }

  /** Tells the fusion that its portal drew the result ahead, as the work flipping out will show it, so its climax can begin; see {@link FusionOptions.rehearsed}. */
  rehearsed() {
    this.rehearsal?.resolve()
  }

  /** seconds since the strike that opened it */
  sinceStrike(now = worldClock.now()) {
    return (now - this.struckAt) / 1000
  }

  /**
   * Shows the result `image`, whose frame is `look`’s size in meters and which came with `look`’s maps, no sooner than the minimum and once everything of it is ready to show, while the portal brews on: its image decoded, its exact moulding built and, where a portal draws it ahead, every pipeline of the work it flips out as compiled, as {@link rehearsed} tells, with whatever its canvas material makes of its image and its maps, though no longer than {@link resultPatience}. Then the satellites spiral into the portal, which shows the result.
   * Resolves when the result is due to flip out; the director then commits it and calls {@link emerge}.
   */
  async succeed(image: Blob | string, {height, maps, width}: FrameSize & Pick<Portrait, 'maps'> = this.spec.work) {
    if (this.settled()) {
      return
    }
    this.resultAt = this.elapsed()
    this.result = {
      source: image,
      width,
      height,
      ...maps ? {maps} : {},
    }
    const reservation = this.reserveFrame?.(this.resultFrame, {
      width,
      height,
    })
    this.releaseFrame = reservation?.release
    this.resultMoulding = reservation?.geometry
    const waits: Array<Promise<unknown>> = []
    if (this.hold) {
      const hold = this.hold(image)
      this.holds.push(hold)
      waits.push(hold.ready.catch(() => {}))
    }
    if (this.rehearsal) {
      waits.push(this.rehearsal.promise)
    }
    if (waits.length) {
      await this.reach(this.resultAt + resultPatience, Promise.all(waits))
      // It may have been aborted meanwhile.
      if (this.settled()) {
        return
      }
    }
    const at = Math.max(this.elapsed(), this.timing.minimum)
    this.outcome = {
      kind: 'success',
      at,
    }
    await this.reach(at + this.timing.climax)
  }

  /** whether the fusion still brews as the player sees it: open and without an outcome, or with a success whose climax is yet to begin */
  private brewing() {
    const {closed, outcome} = this
    return !closed && (outcome === undefined || outcome.kind === 'success' && this.elapsed() < outcome.at)
  }

  private close() {
    if (this.closed) {
      return
    }
    this.closed = true
    this.releaseFrame?.()
    this.releaseFrame = undefined
    this.resultMoulding = undefined
    for (const hold of this.holds.splice(0)) {
      hold.release()
    }
    this.over.resolve()
    this.onClose?.(this)
  }

  private async closeAt(seconds: Due) {
    await this.reach(seconds)
    this.close()
  }

  /** Fails `at` seconds into the fusion and closes once it fizzled out. */
  private async failAt(at: number) {
    const interrupted = canCoast(this.timing) && at < firstTurn(this.timing) && this.elapsed() > introSeconds(this.timing.rhythm.release, this.timing)
    this.outcome = {
      kind: 'failure',
      at,
      ...interrupted ? {interruptedSwing: true} : {},
    }
    await this.closeAt(at + this.timing.fizzle)
  }

  /** Resolves once the fusion is `seconds` old or over, telling them anew every time it looks at the clock where they are told by a function, or sooner once `until` settles, if given. */
  private async reach(seconds: Due, until?: Promise<unknown>) {
    const due = typeof seconds === 'number' ? () => seconds : seconds
    // Only it wakes the wait with true.
    const settled = until?.then(() => true, () => true)
    while (!this.closed && this.elapsed() < due()) {
      let timer: ReturnType<typeof setTimeout> | undefined
      const woken = await Promise.race([this.over.promise, ...settled ? [settled] : [], new Promise<void>(resolve => {
        timer = setTimeout(resolve, clamp((due() - this.elapsed()) * 1000, 1, poll))
      })])
      clearTimeout(timer)
      if (woken === true) {
        return
      }
    }
  }

  /** whether the fusion is over or its outcome is set */
  private settled() {
    return this.closed || this.outcome !== undefined
  }
}
