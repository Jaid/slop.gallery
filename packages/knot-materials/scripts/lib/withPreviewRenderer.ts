import type KnotPreviewRenderer from './KnotPreviewRenderer.ts'
import type {JSHandle} from 'puppeteer-core'

import {resolve} from 'node:path'

import puppeteer from 'puppeteer-core'
import {createServer} from 'vite'

const repositoryRoot = resolve(import.meta.dir, '../../../..')
const renderPath = '/packages/knot-materials/scripts/render.html'
const rendererPath = '/packages/knot-materials/scripts/lib/KnotPreviewRenderer.ts'
const protocolTimeout = 300_000

/** Run a detached WebGPU renderer in a private Vite page and private Chrome instance. */
export default async function withPreviewRenderer<Result>(run: (renderer: JSHandle<KnotPreviewRenderer>) => Promise<Result>) {
  const server = await createServer({
    cacheDir: 'node_modules/.vite-knot-preview',
    configFile: false,
    logLevel: 'error',
    // render.html loads the renderer dynamically. Scan it before the first frame, without scanning the gallery and its virtual voice imports.
    optimizeDeps: {
      entries: [rendererPath.slice(1)],
      include: ['okhsl', 'three', 'three/tsl', 'three/webgpu'],
    },
    root: repositoryRoot,
    server: {
      // Reloading would invalidate the renderer handle mid-capture. Each session reads fresh sources on startup.
      hmr: false,
      watch: null,
      host: '127.0.0.1',
      port: 0,
      strictPort: true,
    },
  })
  try {
    await server.listen()
    const address = server.httpServer?.address()
    if (!address || typeof address === 'string') {
      throw new Error('Vite did not expose a local TCP port.')
    }
    const origin = `http://127.0.0.1:${address.port}`
    await using browser = await puppeteer.launch({
      executablePath: Bun.env.BROWSER,
      headless: true,
      protocolTimeout,
    })
    const page = await browser.newPage()
    await page.goto(`${origin}${renderPath}`, {
      waitUntil: 'networkidle0',
      timeout: 30_000,
    })
    await using handle = await page.evaluateHandle(async url => {
      const {default: Renderer} = await import(/* @vite-ignore */ url) as typeof import('./KnotPreviewRenderer.ts')
      return new Renderer
    }, `${origin}${rendererPath}`)
    try {
      await handle.evaluate(renderer => renderer.init())
      return await run(handle)
    } finally {
      await handle.evaluate(renderer => renderer.dispose())
    }
  } finally {
    await server.close()
  }
}
