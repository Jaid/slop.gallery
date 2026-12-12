import type {Portrait} from './types.ts'
import type {Object3D} from 'three/webgpu'

import {hasPlacard} from './portraitFlavor.ts'

/** where a work’s placard takes up room on its wall: below its frame, above it for a low hang, or nowhere for a work that never gets one */
export type PlacardSide = 'above' | 'below' | 'none'

// Shared by the hung label, its placement preview and wall clearance checks.
const portraitLabel = {
  /** how high a card is with a line under its title, the most room it ever takes up */
  height: 0.2,
  /** how high a card is with its title alone, or blank */
  shortHeight: 0.14,
  depth: 0.02,
  /** how far the card’s edge nearest its frame stays off the frame’s outer edge */
  gap: 0.3,
  /** how far the card’s back rests off the face of its wall */
  wallGap: 0.01,
  clearance: 0.055,
  neighborClearance: 0.125,
  /** the narrowest a card gets, however little it says, unless its frame is narrower still */
  minimumWidth: 0.6,
  /** how far the longer of its lines stays off either end of the card */
  padding: 0.08,
}

/**
 * Where the placard of a work `height` meters high, in a frame reaching `reach` out past its edges, goes: below the frame or, for a low hang, above it, its edge nearest the frame {@link portraitLabel.gap} off the frame’s outer edge.
 * A low wall may set a shorter `gap`. `edge` is that edge’s height over the work’s middle and `side` the way the card extends from it, −1 down or 1 up; `y`, `bottom` and `top` are those of a card `cardHeight` high.
 */
export function portraitLabelLayout(height: number, reach: number, above = false, cardHeight = portraitLabel.height, gap = portraitLabel.gap) {
  const side = above ? 1 : -1
  const edge = side * (height / 2 + reach + gap)
  const y = edge + side * cardHeight / 2
  return {
    edge,
    side,
    y,
    bottom: y - cardHeight / 2,
    top: y + cardHeight / 2,
  }
}

/** How wide a placard is across a frame `frameWidth` meters wide for lettering whose longer line takes `contentWidth` meters: room for it and {@link portraitLabel.padding} at either end, but no narrower than {@link portraitLabel.minimumWidth} and never wider than the frame. */
export function placardWidth(contentWidth: number, frameWidth: number) {
  return Math.min(frameWidth, Math.max(portraitLabel.minimumWidth, contentWidth + 2 * portraitLabel.padding))
}

/** How high a placard is, by whether a line goes under its title. */
export function placardHeight(byline: boolean) {
  return byline ? portraitLabel.height : portraitLabel.shortHeight
}

/** Where the placard of a work takes up room on its wall: on its side as long as it has one or `placardsPossible` says it may still get one, and nowhere once neither holds, like for a work nobody told anything about on a page with `?ai=false`. */
export function placardSide(work: Pick<Portrait, 'creator' | 'labelAbove' | 'pending' | 'title'>, placardsPossible: boolean): PlacardSide {
  if (!placardsPossible && !hasPlacard(work)) {
    return 'none'
  }
  return work.labelAbove ? 'above' : 'below'
}

// Text and backing meshes share the label marker; the frame itself does not.
export function isPortraitLabelHit(object: Object3D, portrait: Object3D) {
  for (let current: Object3D | null = object; current && current !== portrait; current = current.parent) {
    if (current.userData.portraitLabel === true) {
      return true
    }
  }
  return false
}

export default portraitLabel
