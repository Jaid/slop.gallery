import {loadingItems} from '#src/lib/loadingItems.ts'

export type LoadingWaitInput = {
  /** seconds to wait at most */
  timeout: number
}
/** how a wait for nothing to be loading went */
export type LoadingWait = {
  /** milliseconds it waited, 0 if nothing was loading */
  ms: number
  /** what was loading as it started waiting */
  waitedFor: Array<string>
}

/** milliseconds between two looks at what is loading, so it ends within a frame of the last item */
export const loadingPollInterval = 10

/** Waits until nothing is loading, see `loadingItems`, at once if nothing is, and fails once `timeout` seconds passed, telling what is still loading, or as `signal` aborts. */
export default async function waitForLoading({timeout}: LoadingWaitInput, signal?: AbortSignal): Promise<LoadingWait> {
  const started = performance.now()
  const waitedFor = loadingItems()
  let left = waitedFor
  while (left.length) {
    signal?.throwIfAborted()
    if (performance.now() - started >= timeout * 1000) {
      throw new Error(`Still loading after ${timeout} s: ${left.join(', ')}.`)
    }
    await new Promise(resolve => setTimeout(resolve, loadingPollInterval))
    left = loadingItems()
  }
  return {
    ms: Math.round(performance.now() - started),
    waitedFor,
  }
}
