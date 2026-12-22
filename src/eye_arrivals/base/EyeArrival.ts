import type {EyeArrivalId} from '../choice.ts'
import type ArrivalStage from './ArrivalStage.ts'

import {Quaternion} from 'three/webgpu'

/** looking straight out of the work */
export const outward = new Quaternion

/**
 * A way the curator’s eye comes out of the work it interprets and goes back into it: it moves the eye and the painting as the eye pops in and as it vanishes, by nothing but how many seconds it is into either, so any moment of it can be shown on its own. The eye is as the gaze has it at rest by the end of the pop-in and at the start of the vanishing, and the painting lies still at both ends.
 */
export default abstract class EyeArrival {
  /** seconds the eye takes to pop in; its beam lights over the last third */
  abstract readonly appear: number
  /** seconds into the pop-in at which the eye breaks out of the painting, which its sound breaks out at too */
  abstract readonly breach: number
  abstract readonly id: EyeArrivalId
  /** whether the painting opens like a pair of lids, which the eye is cut to */
  readonly lidded: boolean = false
  /** seconds into the vanishing at which the painting has swallowed the eye, which its sound goes under at too */
  abstract readonly plunge: number
  /** whether it flings up droplets of paint */
  readonly splashes: boolean = false
  /** seconds the eye takes to vanish once it looked at whoever watches a last time */
  abstract readonly vanish: number

  /** Pops the eye in, `seconds` into it. */
  protected abstract appearing(stage: ArrivalStage, seconds: number): void
  /** Moves the eye, `ball` meters in radius, and the painting on from where the gaze has the eye at rest this frame, `appeared` 0–1 through its pop-in and `vanished` 0–1 through its vanishing; in between, it leaves the eye as it is and the painting still. */
  move(stage: ArrivalStage, ball: number, appeared: number, vanished: number) {
    stage.visuals.settle()
    if (appeared >= 1 && !(vanished > 0)) {
      return
    }
    stage.set(ball)
    if (appeared < 1) {
      this.appearing(stage, appeared * this.appear)
    } else {
      this.vanishing(stage, Math.min(1, vanished) * this.vanish)
    }
  }

  /** Has the eye vanish, `seconds` into it. */
  protected abstract vanishing(stage: ArrivalStage, seconds: number): void
}
