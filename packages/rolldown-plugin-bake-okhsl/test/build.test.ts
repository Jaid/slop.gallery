import {expect, test} from 'bun:test'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

import fs from 'fs-extra'
import {build as rolldownBuild} from 'rolldown'
import {build as viteBuild} from 'vite'

import bakeOkhsl from '../src/main.ts'

const pink = 0xF2_6B_BC
for (const backend of ['Rolldown', 'Vite'] as const) {
  test(`${backend} bakes static okhsl colors and drops the imports only they used`, async () => {
    const root = await fs.mkdtemp(resolve(tmpdir(), 'bake-okhsl-'))
    try {
      const input = resolve(root, 'main.ts')
      await fs.writeFile(resolve(root, 'palette.js'), `
        import hsl from 'okhsl/integer'
        const base = {h: 346, s: 86}
        export const veil = hsl({...base, l: 67}, 50)
      `)
      await fs.writeFile(input, `
        import hsl from 'okhsl'
        export {veil} from './palette.js'
        const pink = [346, 86, 67] as const
        export const paint: number = hsl.integer(pink)
        export const object = hsl.integer({h: 346, s: 86, l: 67} satisfies {h: number, s: number, l: number})
      `)
      // Neither entry is available here, so a single call left over would fail the build.
      const external = ['okhsl', 'okhsl/integer']
      const plugins = [bakeOkhsl()]
      const result = backend === 'Rolldown' ? await rolldownBuild({
        input,
        plugins,
        external,
        output: {
          format: 'es',
          sourcemap: true,
        },
        write: false,
      }) : await viteBuild({
        root,
        configFile: false,
        logLevel: 'silent',
        plugins,
        build: {
          lib: {
            entry: input,
            formats: ['es'],
          },
          minify: false,
          sourcemap: true,
          write: false,
          rolldownOptions: {external},
        },
      })
      const output = Array.isArray(result) ? result[0] : result
      if ('close' in output) {
        throw new TypeError('Expected one completed build output.')
      }
      const chunk = output.output.find(artifact => artifact.type === 'chunk' && artifact.isEntry)
      if (chunk?.type !== 'chunk') {
        throw new TypeError('Expected an entry chunk.')
      }
      expect(chunk.imports).toEqual([])
      expect(chunk.code).not.toMatch(/["']okhsl|\bhsl\b/u)
      expect(chunk.map?.sources.some(source => source?.endsWith('main.ts'))).toBe(true)
      const outputFile = resolve(root, 'bundle.mjs')
      await fs.writeFile(outputFile, chunk.code)
      const module = await import(pathToFileURL(outputFile).href) as Record<string, number>
      expect(module).toEqual({
        object: pink,
        paint: pink,
        veil: pink * 256 + 128,
      })
    } finally {
      await fs.remove(root)
    }
  })
}
