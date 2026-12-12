import type Preparation from './base/Preparation.ts'

import {create} from 'zustand'

/** how a call to prepare something went */
export type Prepared<P extends Preparation = Preparation> = {
  preparation: P
  /** whether it queued the preparation now, rather than finding one of the same still of use from earlier */
  queued: boolean
}

/** how many preparations of each key there were on this page, which numbers their ids */
const counts = new Map<string, number>

/** the preparations still needed, in the order they were queued, which `Preparations` draws */
export const usePreparations = create<{preparations: ReadonlyArray<Preparation>}>(() => ({preparations: []}))

/**
 * Queues a preparation of `key`, which `make` makes under its id, unless the last one of `key` is still of use: on its way or done, with a spare of every kind it makes still waiting for its user.
 * The first stays for the page’s life. A repeat only replaces consumed spares, or adds one this request needs beyond the first, like glass for a ball not yet in the world.
 */
export function prepare<P extends Preparation>(key: string, make: (key: string, id: string, again: boolean) => P, needsExtra = false): Prepared<P> {
  const last = usePreparations.getState().preparations.findLast(preparation => preparation.key === key)
  if (last && !last.spent && !needsExtra) {
    return {
      preparation: last as P,
      queued: false,
    }
  }
  const count = (counts.get(key) ?? 0) + 1
  counts.set(key, count)
  const preparation = make(key, `${key}-${count}`, last !== undefined)
  preparation.queue()
  usePreparations.setState(({preparations}) => ({preparations: [...preparations.filter(previous => !previous.empty), preparation]}))
  return {
    preparation,
    queued: true,
  }
}

export {default as Preparation} from './base/Preparation.ts'
export {preparationItem} from './base/Preparation.ts'
