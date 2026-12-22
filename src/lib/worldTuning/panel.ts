import {create} from 'zustand'

import {screenRatio} from '#src/lib/rendering/ratio.ts'

import {carriedTuning} from './carryOver.ts'
import {readWorldTuning} from './worldTuningParameter.ts'

/** key that shows or hides the world tuning panel with `?development` */
export const worldTuningKey = 'KeyG'

/** how wide the world tuning panel is, in CSS pixels */
export const worldTuningWidth = 340

/** how much of the canvas the panel covers from the left while it shows, in CSS pixels: nothing with `?ratio`, whose canvas stays beside it, so its whole frame shows */
export const coveredWidth = screenRatio === undefined ? worldTuningWidth : 0

/** Whether the world tuning panel shows, from the start with `?world_tuning` or after a reload it asked for while it showed, and whether the pointer is over it, which hides the pause menu so the scene shows every change. */
export const useWorldTuningPanel = create<{
  hovered: boolean
  open: boolean
}>(() => ({
  hovered: false,
  open: readWorldTuning() || (carriedTuning?.open ?? false),
}))

/** Shows the world tuning panel or hides it. */
export function toggleWorldTuning() {
  useWorldTuningPanel.setState(state => ({
    hovered: false,
    open: !state.open,
  }))
}
