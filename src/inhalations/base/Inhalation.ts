import type {PortalFrame} from '#src/lib/gallery/fusion/portalFrame.ts'
import type {FusionTiming} from '#src/lib/gallery/fusion/timing.ts'
import type {InhalationId} from '../choice.ts'
import type Aftermath from './Aftermath.ts'

import InhalationLayer from './InhalationLayer.ts'

/**
 * How a fusion draws energy into its ember.
 * Its light has to go in while the ember swells, or the ember would seem to grow by nothing. So it sets the scene through its `story`, falls in through the `swell` and leaves something behind to vanish in a way of its own through the `aftermath`: either some of what it draws anyway, or an {@link Aftermath} it {@link leave}s.
 */
export default abstract class Inhalation extends InhalationLayer {
  private remains?: Aftermath

  protected constructor(readonly design: InhalationId, count: number, steps = 1) {
    super(`fusion-portal-inhale-${design}`, count, steps)
  }

  override dispose() {
    super.dispose()
    this.remains?.dispose()
  }

  /** Leaves something behind that takes a draw of its own. It warms, moves, takes on its hue and goes along with the inhalation. */
  protected leave(remains: Aftermath) {
    this.remains = remains
    this.add(remains)
  }

  override paint(source: number) {
    super.paint(source)
    this.remains?.paint(source)
  }

  override place(frame: PortalFrame) {
    super.place(frame)
    this.remains?.place(frame)
  }

  override update(elapsed: number, timing: FusionTiming, radius: number, strength = 1, power = 0) {
    super.update(elapsed, timing, radius, strength, power)
    this.remains?.update(elapsed, timing, radius, strength, power)
  }
}
