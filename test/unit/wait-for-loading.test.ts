import {beforeAll, expect, spyOn, test} from 'bun:test'

import {loadingItems, startLoading} from '#src/lib/loadingItems.ts'
import waitForLoading from '#src/lib/webmcp/waitForLoading.ts'

// Another file in the same process may have left something loading, like the impasto’s knife strokes.
beforeAll(() => waitForLoading({timeout: 4}))
test('waiting for loading resolves at once while nothing loads, without waiting for a timer', async () => {
  const timer = spyOn(globalThis, 'setTimeout')
  try {
    expect(await waitForLoading({timeout: 1})).toEqual({
      ms: 0,
      waitedFor: [],
    })
    expect(timer).not.toHaveBeenCalled()
  } finally {
    timer.mockRestore()
  }
})
test('waiting for loading resolves once the last item ended, telling what was loading', async () => {
  const image = startLoading('artwork:a')
  const pipeline = startLoading('pipeline:b')
  setTimeout(image, 20)
  setTimeout(pipeline, 60)
  const started = performance.now()
  const wait = await waitForLoading({timeout: 5})
  expect(performance.now() - started).toBeGreaterThanOrEqual(55)
  expect(wait.waitedFor).toEqual(['artwork:a', 'pipeline:b'])
  expect(wait.ms).toBeGreaterThanOrEqual(55)
  expect(wait.ms).toBeLessThan(1000)
  expect(loadingItems()).toEqual([])
})
test('waiting for loading fails past its timeout, telling what is still loading, and as its signal aborts', async () => {
  const loaded = startLoading('room:salon')
  try {
    await expect(waitForLoading({timeout: 0.03})).rejects.toThrow('Still loading after 0.03 s: room:salon.')
    const controller = new AbortController
    const wait = waitForLoading({timeout: 5}, controller.signal)
    setTimeout(() => controller.abort(new Error('gone')), 20)
    await expect(wait).rejects.toThrow('gone')
  } finally {
    loaded()
  }
})
