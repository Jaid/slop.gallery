import type {EyeArrivalId} from '../choice.ts'
import type ArrivalStage from './ArrivalStage.ts'

import {Quaternion} from 'three/webgpu'

/** looking straight out of the work */
export const outward = new Quaternion

/**
 * A way the curator’s eye comes out of the work it interprets and a way it goes back into it, each rolled on its own, so an eye may come by one and leave by another: it moves the eye and the painting as the eye pops in and as it vanishes, by nothing but how many seconds it is into either, so any moment of it can be shown on its own. The eye is as the gaze has it at rest by the end of the pop-in and at the start of the vanishing, and the painting lies still at both ends.
 */
export default abstract class EyeArrival {
  /** seconds the eye takes to pop in; its beam lights over the last third */
  abstract readonly appear: number
  /** seconds into the pop-in at which the eye breaks out of the painting, which its sound breaks out at too */
  abstract readonly breach: number
  abstract readonly id: EyeArrivalId
  /** seconds into the vanishing at which the painting has swallowed the eye, which its sound goes under at too */
  abstract readonly plunge: number
  /** seconds the eye takes to vanish once it looked at whoever watches a last time */
  abstract readonly vanish: number

  /** Pops the eye in, `seconds` into it. */
  protected abstract appearing(stage: ArrivalStage, seconds: number): void
  /** Moves the eye, `ball` meters in radius, and the painting on from where the gaze has the eye at rest this frame, `appeared` 0–1 through its pop-in; once it popped in, it leaves the eye as it is and the painting still. */
  comeOut(stage: ArrivalStage, ball: number, appeared: number) {
    stage.visuals.settle()
    if (appeared < 1) {
      stage.set(ball)
      this.appearing(stage, appeared * this.appear)
    }
  }

  /** Moves the eye, `ball` meters in radius, and the painting on from where the gaze has the eye at rest this frame, `vanished` 0–1 through its vanishing; once it vanished, nothing of it shows and the painting is still. */
  goBack(stage: ArrivalStage, ball: number, vanished: number) {
    stage.visuals.settle()
    if (vanished < 1) {
      stage.set(ball)
      this.vanishing(stage, vanished * this.vanish)
    } else {
      stage.hide()
    }
  }

  /** Has the eye vanish, `seconds` into it. */
  protected abstract vanishing(stage: ArrivalStage, seconds: number): void
}
