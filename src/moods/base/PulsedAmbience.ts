import {AmbienceLoop} from 'ambience-emitter'

/**
 * An ambience loop that keeps time: it plays the steps of a steady pulse one after the other, like the beats of a tune or the ticks of a clock, each exactly one {@link stepLength} after the last however its scheduling windows fall.
 * A subclass that also scatters one-shots at random overrides {@link schedule} and calls this one’s first.
 */
export default abstract class PulsedAmbience extends AmbienceLoop {
  /** when the next step is due, in the audio context’s time */
  private nextStep = 0
  /** how many steps were played */
  private steps = 0

  /** seconds from one step to the next, read after each step, so a subclass may change its pace as it plays */
  protected abstract get stepLength(): number

  /** Plays the step that begins at `time`, the `index`th since the loop was made, counted from 0. */
  protected abstract pulse(time: number, index: number): void

  protected override schedule(from: number, until: number) {
    // A fresh start or timers held back skip the steps that were due meanwhile.
    if (this.nextStep < from) {
      this.nextStep = from
    }
    while (this.nextStep < until) {
      this.pulse(this.nextStep, this.steps++)
      this.nextStep += this.stepLength
    }
  }
}
