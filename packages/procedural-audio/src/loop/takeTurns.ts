/** milliseconds of work before the page gets a turn */
const turn = 4
/** Lets the page go first. Chromium puts frames off by up to 100 ms for any task but those in the background. */
const yieldTurn = () => ('scheduler' in globalThis ? scheduler.postTask(() => {}, {priority: 'background'}) : new Promise<void>(resolve => {
  setTimeout(resolve)
}))

/** Splits long work up, so nothing stutters: await what it returns between any two pieces, which gives the page a turn whenever a few milliseconds have gone by. It throws once `signal` is aborted. */
export default function takeTurns(signal?: AbortSignal) {
  signal?.throwIfAborted()
  let since = performance.now()
  return async () => {
    if (performance.now() - since > turn) {
      await yieldTurn()
      signal?.throwIfAborted()
      since = performance.now()
    }
  }
}
