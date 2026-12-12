import type {Portrait} from '#src/lib/gallery.ts'
import type {HintContent, HintKey} from '#src/lib/interactionHint.ts'

import {interactiveObjects} from '#src/lib/gallery/interactiveObjects.ts'
import {orbitables} from '#src/lib/gallery/orbitables.ts'
import {portraitAction} from '#src/lib/gallery/portraitFlavor.ts'
import {targetPortrait} from '#src/lib/gallery/portraitObjects.ts'

import {propObjects} from '../GrabbableProp.tsx'

const inspect: HintKey = {
  controls: ['KeyV'],
  action: 'Inspect',
}
const grab: HintKey = {
  controls: ['MouseLeft'],
  action: 'Grab',
}
const blockedGrab: HintKey = {
  ...grab,
  blocked: true,
}
/** The aimed object’s name and the controls that act on it, mirroring the input handlers. */
export function describeTarget(id: string | null, portraits: ReadonlyArray<Portrait>, ai: boolean): HintContent | null {
  if (!id) {
    return null
  }
  const portrait = targetPortrait(id, portraits)
  const interactive = interactiveObjects.get(id)
  const prop = propObjects.get(id)
  const title = titleOf(id, portrait)
  // A work goes by its title once it has one; anything else without a name has no hint.
  if (!title && !portrait) {
    return null
  }
  const keys: Array<HintKey> = []
  const action = interactive ? interactive.action ?? 'Use' : portrait && portraitAction(portrait, ai)
  if (action) {
    keys.push({
      controls: ['KeyE'],
      action,
    })
  }
  // Holding V inspects hung portraits and orbits around exhibits.
  if (portrait?.hung || interactive?.inspectable || orbitables.has(id)) {
    keys.push(inspect)
  }
  if (prop) {
    keys.push(prop.canGrab() ? grab : blockedGrab)
  } else if (portrait) {
    keys.push(portrait.fusing ? blockedGrab : grab)
  }
  if (!keys.length) {
    return null
  }
  return {
    id,
    ...title ? {title} : {},
    keys,
  }
}

function titleOf(id: string, portrait: Portrait | undefined) {
  return interactiveObjects.get(id)?.title ?? portrait?.title ?? propObjects.get(id)?.title ?? orbitables.get(id)?.title
}
