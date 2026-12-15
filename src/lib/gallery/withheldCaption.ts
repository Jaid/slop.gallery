import type {Portrait} from './types.ts'

import {omit, pick} from 'es-toolkit'

import {useGallery} from './store.ts'

/** what of a work’s caption its name plate shows, which it withholds while the curator’s eye holds the plate, see `Portrait.withheld` */
const lettering = ['creator', 'title', 'year'] as const satisfies ReadonlyArray<keyof Portrait>

/** The work as its name plate is to show it: with the title, creator and year it withholds, if it withholds any, see `Portrait.withheld`. */
export function withCaption<Work extends Pick<Portrait, 'withheld'>>(work: Work): Work {
  return work.withheld ? {
    ...work,
    ...work.withheld,
  } : work
}

/** Has the work withhold the title, creator and year the curator writes for it from now on, see `Portrait.withheld`, unless it does already, until {@link revealCaption}. */
export function withholdCaption(id: string) {
  const {portraits, update} = useGallery.getState()
  if (portraits.some(work => work.id === id && !work.withheld)) {
    update(id, {withheld: {}})
  }
}

/** Writes what the curator wrote of the work: its title, creator and year into what it withholds, while it does, see {@link withholdCaption}, and the rest, like its description, at once. */
export function writeCaption(id: string, patch: Partial<Portrait>) {
  const {portraits, update} = useGallery.getState()
  const withheld = portraits.find(work => work.id === id)?.withheld
  if (!withheld) {
    update(id, patch)
    return
  }
  update(id, {
    ...omit(patch, lettering),
    withheld: {
      ...withheld,
      ...pick(patch, lettering),
    },
  })
}

/** Has the work take on the title, creator and year it withholds, if it withholds any, and withhold no more. */
export function revealCaption(id: string) {
  const {portraits, update} = useGallery.getState()
  const withheld = portraits.find(work => work.id === id)?.withheld
  if (withheld) {
    update(id, {
      ...withheld,
      withheld: undefined,
    })
  }
}
