import type {Browser, Page} from 'puppeteer-core'

import {afterAll, beforeAll, expect, test} from 'bun:test'

import hsl from 'okhsl'
import puppeteer from 'puppeteer-core'

type Scenarios = typeof import('./browser/scenarios.ts')

// Workers, `createImageBitmap()` and `OffscreenCanvas` only exist in a real browser: BROWSER_URL attaches to a running one’s DevTools, BROWSER launches an executable.
// A browser on another machine reaches this server through ABSENT_HUE_TEST_HOST.
const browserUrl = Bun.env.BROWSER_URL
const executable = Bun.env.BROWSER
const inBrowser = test.skipIf(!browserUrl && !executable)
/** How many degrees apart the hues are round the circle, the shorter way. */
const apart = (a: number, b: number) => Math.abs(((a - b) % 360 + 540) % 360 - 180)
/** A response with the script. */
const script = (text: string) => new Response(text, {
  headers: {
    'cache-control': 'no-store',
    'content-type': 'text/javascript',
  },
})
let browser: Browser | undefined
let page: Page | undefined
let server: ReturnType<typeof Bun.serve> | undefined
beforeAll(async () => {
  if (!browserUrl && !executable) {
    return
  }
  // The counter starts its worker from `hues.worker.ts` beside its own module, which a bundler emits; here the server serves it beside the page’s script.
  const [entry, worker] = await Promise.all([`${import.meta.dir}/browser/entry.ts`, `${import.meta.dir}/../src/hues.worker.ts`].map(async file => {
    const build = await Bun.build({
      entrypoints: [file],
      target: 'browser',
      format: 'esm',
    })
    return build.outputs[0].text()
  }))
  server = Bun.serve({
    port: 0,
    hostname: '0.0.0.0',
    fetch(request) {
      const {pathname} = new URL(request.url)
      if (pathname === '/') {
        return new Response('<!doctype html><meta charset="utf-8"><body><script type="module" src="/entry.js"></script>', {
          headers: {
            'cache-control': 'no-store',
            'content-type': 'text/html',
          },
        })
      }
      if (pathname === '/entry.js') {
        return script(entry)
      }
      if (pathname === '/hues.worker.ts') {
        return script(worker)
      }
      return new Response('not found', {status: 404})
    },
  })
  browser = browserUrl ? await puppeteer.connect({
    browserURL: browserUrl,
    defaultViewport: null,
  }) : await puppeteer.launch({
    executablePath: executable,
    defaultViewport: null,
  })
  page = await browser.newPage()
})
afterAll(async () => {
  await page?.close()
  await (browserUrl ? browser?.disconnect() : browser?.close())
  await server?.stop(true)
})
/** Runs a scenario on a fresh page. */
const run = async <Name extends keyof Scenarios>(name: Name) => {
  await page!.goto(`http://${Bun.env.ABSENT_HUE_TEST_HOST ?? 'localhost'}:${server!.port}/`)
  await page!.waitForFunction('globalThis.scenarios !== undefined')
  return await page!.evaluate(scenario => (globalThis as unknown as {scenarios: Record<string, () => Promise<unknown>>}).scenarios[scenario](), name) as Awaited<ReturnType<Scenarios[Name]>>
}
inBrowser('the worker counts what the page would, from a canvas, a scaled one, a decoded PNG, a bitmap and pixels', async () => {
  const result = await run('pictures')
  const blue = hsl.fromRgb(30, 80, 255)[0]
  // Counted as it is, the small canvas gives just the hues its pixels give on the page.
  expect(result.small).toEqual(result.smallOnPage)
  expect(result.bitmap).toEqual(result.smallOnPage)
  expect(result.imageData).toEqual(result.smallOnPage)
  expect(apart(result.small!.dominant, blue)).toBeLessThan(1.5)
  // Scaled down, by the browser or in the worker, the large one and its PNG give about the same.
  for (const scaled of [result.large!, result.png!]) {
    expect(apart(scaled.dominant, blue)).toBeLessThan(3)
    expect(apart(scaled.absent, result.smallOnPage!.absent)).toBeLessThan(10)
  }
  expect(result.gray).toBeNull()
  expect(result.options).not.toBeNull()
})
inBrowser('counting broken off rejects, the rest counts on, and nothing counts once the counter is disposed', async () => {
  const result = await run('aborted')
  expect(result.before).toEqual({error: 'AbortError'})
  expect(result.during).toEqual({error: 'AbortError'})
  expect('value' in result.counted && result.counted.value?.dominant).toBeNumber()
  expect(result.disposed).toEqual({error: 'Error'})
})
