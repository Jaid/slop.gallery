import type {MapColors} from './browser/entry.ts'

import {expect, test} from 'bun:test'

import puppeteer from 'puppeteer-core'

type Rgb = [number, number, number]

/** linear sRGB colors and what Polyphony Digital’s C++ sample makes of them in SDR, with 1 as the 250 cd/m² of its paper white */
const reference: ReadonlyArray<[color: Rgb, mapped: Rgb]> = [
  [[0, 0, 0], [0, 0, 0]],
  [[0.01, 0.01, 0.01], [0.0043, 0.0043, 0.0043]],
  [[0.1, 0.1, 0.1], [0.0893, 0.0893, 0.0893]],
  [[0.18, 0.18, 0.18], [0.1794, 0.1794, 0.1794]],
  [[0.5, 0.5, 0.5], [0.4981, 0.4978, 0.4979]],
  [[1, 1, 1], [0.8352, 0.8351, 0.8351]],
  [[2, 2, 2], [1, 1, 0.9999]],
  [[16, 16, 16], [1, 1, 0.9999]],
  [[0.4, 0.2, 0.1], [0.3995, 0.1996, 0.096]],
  [[0.02, 0.05, 1], [0.0148, 0.0377, 0.8589]],
  [[0.08, 0.2, 4], [0.1896, 0.1622, 1]],
  [[1, 0.02, 0.02], [0.9504, 0.014, 0.0135]],
  [[4, 1.4, 0.2], [1, 1, 0.5573]],
  [[0.03, 1, 0.08], [0.0556, 0.8759, 0.0771]],
  [[1.4, 0.12, 4], [1, 0.1135, 1]],
]
// The shader needs a GPU: BROWSER names a Chromium executable with WebGPU.
test.skipIf(!Bun.env.BROWSER)('the shader maps colors like the C++ sample, at any exposure', async () => {
  const build = await Bun.build({
    entrypoints: [`${import.meta.dir}/browser/entry.ts`],
    target: 'browser',
    format: 'esm',
  })
  const script = await build.outputs[0].text()
  await using server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch: request => (new URL(request.url).pathname === '/entry.js' ? new Response(script, {headers: {'content-type': 'text/javascript'}}) : new Response('<!doctype html><script type="module" src="/entry.js"></script>', {headers: {'content-type': 'text/html'}})),
  })
  await using browser = await puppeteer.launch({
    executablePath: Bun.env.BROWSER,
    args: ['--enable-unsafe-webgpu'],
  })
  const page = await browser.newPage()
  await page.goto(server.url.href)
  await page.waitForFunction('globalThis.mapColors !== undefined')
  for (const exposure of [1, 2]) {
    const result = await page.evaluate((colors, by) => (globalThis as unknown as {mapColors: MapColors}).mapColors(colors, by), reference.map(([color]) => color.map(channel => channel / exposure) as Rgb), exposure)
    expect(result.webGPU).toBeTrue()
    for (const [index, [, mapped]] of reference.entries()) {
      for (const [channel, value] of mapped.entries()) {
        expect(Math.abs(result.colors[index][channel] - value)).toBeLessThan(0.0005)
      }
    }
  }
}, 60_000)
