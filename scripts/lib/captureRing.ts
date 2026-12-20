import type {PortalRingId} from '#src/portal_rings/index.ts'
import type {PortalOptions} from './capturePortal.ts'

import {ringChoices} from '#src/portal_rings/index.ts'

import {portalAppearance} from './capturePortal.ts'

export const ringIds = ringChoices.map(ring => ring.id).join(', ')
export type RingOptions = PortalOptions & {ring: PortalRingId}

export function ringSetup(options: PortalOptions & {ring: string}) {
  const {ring} = options
  const design = ringChoices.find(choice => choice.id === ring)
  if (!design) {
    throw new Error(`Unknown ring “${ring}”. Rings: ${ringIds}.`)
  }
  return {
    design,
    appearance: {
      ...portalAppearance(options),
      ring: design.id,
    } as const,
  }
}
